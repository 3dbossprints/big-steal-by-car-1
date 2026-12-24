/* Part of the Game class (pass 6: map + GPS route, Sunset Motors vehicle shop,
 * rent properties, radio stations, new settings, local voice wiring).
 * Mixed into Game in game.ts. */
import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from './needle';
import { HALF, LANE, P, clamp, nodePos } from './constants';
import { RADIO_STATIONS } from './audio';
import { VoiceEngine, detectWebgpu, voiceFileList, VOICE_DOWNLOADED_KEY } from './voice';
import { AI_DOWNLOADED_KEY } from './aiNpc';
import {
  FALLBACK_MAP,
  PROPERTIES,
  RENT_INTERVAL,
  VEHICLE_SHOP,
  computeRoadRoute,
  routeLength,
  snapToRoad,
  type CityMapData,
} from './catalog';
import type { RadioInfo } from './types';

interface RoutePoint {
  x: number;
  z: number;
}

const _p6 = {
  lastMessages: null as unknown,
};

export const GameExtras5 = {
  /** Called from Game.init before the preload starts. */
  async pass6Init(this: any) {
    this.ownedVehicles = [] as string[];
    this.ownedProperties = [] as string[];
    this.routeTarget = null as RoutePoint | null;
    this.routePts = [] as RoutePoint[];
    this.routeMesh = null as Mesh | null;
    this.routeDist = 0;
    this.rentAcc = 0;
    this.rentPaid = 0;
    this.mapFromPause = false;
    this.voice = new VoiceEngine();
    this.voice.playback = (pcm: Float32Array, rate: number) => this.audio.playPcm(pcm, rate);
    this.voice.onStop = () => this.audio.stopPcm();
    this.voice.onChange = () => {
      this.hudDirty = true;
      if (this.ready) this.pushHud(true);
      else this.pushHud(false);
    };
    this.mapData = FALLBACK_MAP as CityMapData;
    this.radioName = RADIO_STATIONS[this.settings.radioStation ?? 1]?.name ?? 'Radio Off';
    // the preloaded map JSON also feeds the full map and the minimap landmarks
    try {
      const res = await fetch('/assets/map/sunset-city.json', { cache: 'default' });
      if (res.ok) {
        const data = (await res.json()) as CityMapData;
        if (data && Array.isArray(data.districts)) this.mapData = data;
      }
    } catch {
      /* fallback map stays */
    }
    this.audio.setRadio(this.settings.radioStation ?? 1, this.settings.radioOn !== false);
  },

  /** Apply radio and voice settings; called from applySettings. */
  pass6ApplySettings(this: any) {
    const st = clamp(Math.round(this.settings.radioStation ?? 1), 0, RADIO_STATIONS.length - 1);
    this.audio.setRadio(st, this.settings.radioOn !== false && this.settings.music !== false);
    this.radioName = RADIO_STATIONS[st]?.name ?? 'Radio Off';
    if (this.voice) {
      this.voice.speechOn = this.settings.audio !== false && this.settings.voiceOn !== false && !!this.settings.aiNpc;
    }
    if (this.aiNpc) {
      this.aiNpc.voice = this.voice ?? null;
      this.aiNpc.voiceOn = this.settings.voiceOn !== false;
    }
  },

  /** True when the local voice pack should be fetched during the loading screen. */
  voicePreloadWanted(this: any): boolean {
    if (!this.settings.aiNpc || this.settings.voiceOn === false) return false;
    try {
      return localStorage.getItem(AI_DOWNLOADED_KEY) === '1';
    } catch {
      return false;
    }
  },

  async voicePreloadList(this: any) {
    if (!this.voicePreloadWanted()) return [];
    const device = await detectWebgpu();
    this.voicePreloadDevice = device;
    return voiceFileList(device);
  },

  autoAssign(this: any) {
    if (this.aiNpc && this.voice) {
      this.aiNpc.voice = this.voice;
      this.aiNpc.voiceOn = this.settings.voiceOn !== false;
      this.voice.speechOn = this.settings.audio !== false && this.settings.voiceOn !== false && !!this.settings.aiNpc;
    }
  },

  /** Load the local voice engine (during loading or after the AI download finishes). */
  async voiceLoad(this: any): Promise<boolean> {
    if (!this.voice) return false;
    const ok = await this.voice.load(this.voicePreloadDevice);
    if (ok) {
      try {
        localStorage.setItem(VOICE_DOWNLOADED_KEY, '1');
      } catch {
        /* ignore */
      }
    }
    return ok;
  },

  /* ------------------------------------------------------------------ */
  /* Radio                                                               */
  /* ------------------------------------------------------------------ */

  radioInfo(this: any): RadioInfo {
    const st = clamp(Math.round(this.settings.radioStation ?? 1), 0, RADIO_STATIONS.length - 1);
    return { name: RADIO_STATIONS[st]?.name ?? 'Radio Off', station: st, on: this.settings.radioOn !== false && this.settings.music !== false };
  },

  cycleRadio(this: any) {
    const cur = Math.round(this.settings.radioStation ?? 1);
    const next = (cur + 1) % RADIO_STATIONS.length;
    this.setRadio(next);
  },

  setRadio(this: any, station: number) {
    const st = clamp(Math.round(station), 0, RADIO_STATIONS.length - 1);
    this.updateSettings({ radioStation: st, radioOn: st !== 0 });
    this.audio.click();
    if (this.audio.ctx) this.audio.resume();
    this.audio.setRadio(st, st !== 0 && this.settings.music !== false, true);
    const info = RADIO_STATIONS[st];
    this.audio.playSfx?.(info?.sfx ?? '', 0.9);
    if (st === 0) this.audio.playSfx?.('ui-click', 0.7);
    this.toast(st === 0 ? 'Radio off' : `Radio: ${info.name} · ${info.tagline}`, 'info');
    this.hudDirty = true;
  },

  /* ------------------------------------------------------------------ */
  /* Vehicles (Sunset Motors)                                           */
  /* ------------------------------------------------------------------ */

  vehicleOffer(this: any, kind: string) {
    return VEHICLE_SHOP.find((v) => v.kind === kind) ?? null;
  },

  ownsVehicle(this: any, kind: string): boolean {
    return (this.ownedVehicles as string[]).includes(kind);
  },

  /** Buy a car (first time) or call an owned car out from the garage for free. */
  buyVehicle(this: any, kind: string): boolean {
    const offer = VEHICLE_SHOP.find((v) => v.kind === kind);
    if (!offer) return false;
    const owned = this.ownsVehicle(kind);
    if (!owned) {
      if (this.money < offer.price) {
        this.toast(`Not enough cash for the ${offer.name} ($${offer.price.toLocaleString()})`, 'bad');
        this.audio.dry();
        return false;
      }
      this.money -= offer.price;
      this.ownedVehicles.push(kind);
      this.audio.cash();
      this.toast(`Bought the ${offer.name} for $${offer.price.toLocaleString()}`, 'cash');
    } else {
      this.toast(`${offer.name} delivered from your garage`, 'good');
    }
    this.spawnOwnedCar(kind);
    this.hudDirty = true;
    this.saveNow(true);
    this.pushHud(true);
    return true;
  },

  /** Place a newly bought/called car on the nearest road lane beside the player. */
  spawnOwnedCar(this: any, kind: string) {
    if (!this.carFactory || !this.player) return null;
    const px = this.px();
    const pz = this.pz();
    const nx = snapToRoad(px);
    const nz = snapToRoad(pz);
    const nearNode: [number, number] = [nx, nz];
    const onX = Math.abs(px - nx) <= Math.abs(pz - nz);
    let x: number;
    let z: number;
    let yaw: number;
    if (onX) {
      // vertical road at x = nx: put the car ahead of the player, right-hand lane
      x = nx + LANE;
      z = clamp(pz + 16, -HALF + 20, HALF - 20);
      yaw = 0;
    } else {
      z = nz - LANE;
      x = clamp(px + 16, -HALF + 20, HALF - 20);
      yaw = Math.PI / 2;
    }
    // if the player is right at an intersection, push the car one block off it
    if (Math.abs(x - nearNode[0]) < 6 && Math.abs(z - nearNode[1]) < 6) z = clamp(z + 18, -HALF + 20, HALF - 20);
    const car = this.carFactory.create(kind, undefined, 'parked');
    car.place(x, z, yaw);
    this.cars.push(car);
    void Vector3;
    return car;
  },

  /* ------------------------------------------------------------------ */
  /* Properties                                                         */
  /* ------------------------------------------------------------------ */

  propertyOffer(this: any, id: string) {
    return PROPERTIES.find((p) => p.id === id) ?? null;
  },

  ownsProperty(this: any, id: string): boolean {
    return (this.ownedProperties as string[]).includes(id);
  },

  buyProperty(this: any, id: string): boolean {
    const prop = PROPERTIES.find((p) => p.id === id);
    if (!prop) return false;
    if (this.ownsProperty(id)) {
      this.toast(`You already own the ${prop.name}`, 'info');
      return false;
    }
    if (this.money < prop.price) {
      this.toast(`Not enough cash for the ${prop.name} ($${prop.price.toLocaleString()})`, 'bad');
      this.audio.dry();
      return false;
    }
    this.money -= prop.price;
    this.ownedProperties.push(id);
    this.audio.cash();
    this.toast(`Bought the ${prop.name}. Rent +$${prop.rent} every ${RENT_INTERVAL}s.`, 'cash');
    this.hudDirty = true;
    this.saveNow(true);
    this.pushHud(true);
    return true;
  },

  rentTotalPerTick(this: any): number {
    let sum = 0;
    for (const id of this.ownedProperties as string[]) sum += PROPERTIES.find((p) => p.id === id)?.rent ?? 0;
    return sum;
  },

  /** Rent and route tick, called every simulated frame while playing. */
  pass6Tick(this: any, dt: number) {
    const owned = (this.ownedProperties as string[]).length;
    if (owned > 0) {
      this.rentAcc = (this.rentAcc || 0) + dt;
      if (this.rentAcc >= RENT_INTERVAL) {
        this.rentAcc -= RENT_INTERVAL;
        const sum = this.rentTotalPerTick();
        if (sum > 0) {
          this.money += sum;
          this.rentPaid = (this.rentPaid || 0) + sum;
          this.toast(`Rent +$${sum} from ${owned} propert${owned === 1 ? 'y' : 'ies'}`, 'cash');
          this.audio.cash();
          this.hudDirty = true;
          this.saveNow(true);
        }
      }
    }
    if (this.routeMesh) {
      // gently pulse the GPS chevrons so they read on bright tarmac
      this.routeMesh.position.y = 0.025 + Math.sin(this.time * 4.2) * 0.018;
    }
  },

  /* ------------------------------------------------------------------ */
  /* GPS route                                                          */
  /* ------------------------------------------------------------------ */

  plotRoute(this: any, x: number, z: number, silent = false): boolean {
    if (!this.player) return false;
    const tx = clamp(x, -(HALF + 55), HALF + 55);
    const tz = clamp(z, -(HALF + 55), HALF + 55);
    this.routeTarget = { x: tx, z: tz };
    this.routePts = computeRoadRoute(this.px(), this.pz(), tx, tz);
    this.rebuildGpsRoute();
    if (!silent) {
      this.audio.click();
      this.toast(`Route set · ${Math.round(routeLength(this.routePts, this.px(), this.pz()))} m`, 'info');
    }
    this.hudDirty = true;
    this.saveNow(true);
    this.pushHud(true);
    return true;
  },

  clearRoute(this: any) {
    this.routeTarget = null;
    this.routePts = [];
    this.routeDist = 0;
    this.rebuildGpsRoute();
    this.hudDirty = true;
    this.saveNow(true);
    this.pushHud(true);
  },

  rebuildGpsRoute(this: any) {
    if (this.routeMesh) {
      try {
        this.routeMesh.dispose();
      } catch {
        /* already gone */
      }
      this.routeMesh = null;
    }
    const pts: RoutePoint[] = this.routePts || [];
    if (!pts.length || !this.scene) return;
    if (!this.gpsMat) {
      const m = new StandardMaterial('gpsMat', this.scene);
      m.disableLighting = true;
      m.diffuseColor = new Color3(1.0, 0.42, 0.66);
      m.emissiveColor = new Color3(1.5, 0.32, 0.78);
      m.specularColor = new Color3(0, 0, 0);
      m.backFaceCulling = false;
      this.gpsMat = m;
    }
    const parts: Mesh[] = [];
    const STEP = 7.5;
    let carry = 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len;
      const uz = dz / len;
      const yaw = Math.atan2(ux, uz);
      for (let d = carry; d < len; d += STEP) {
        const cx = a.x + ux * d;
        const cz = a.z + uz * d;
        // a chevron: two short bars angled back from the point
        for (const side of [-1, 1]) {
          const bar = MeshBuilder.CreateBox('gpsBar', { width: 0.22, height: 0.03, depth: 0.95 }, this.scene);
          const off = side * 0.33;
          bar.position.set(cx + Math.cos(yaw) * off - ux * 0.28, 0.075, cz - Math.sin(yaw) * off - uz * 0.28);
          bar.rotation.y = yaw + side * 0.62;
          bar.material = this.gpsMat;
          bar.isPickable = false;
          bar.receiveShadows = false;
          parts.push(bar);
        }
        carry = d + STEP - len;
      }
      if (carry < 0) carry = 0;
      carry = carry || 2;
    }
    if (parts.length) {
      const merged = Mesh.MergeMeshes(parts, true, false, undefined, false, false);
      if (merged) {
        merged.name = 'gpsRoute';
        merged.isPickable = false;
        merged.receiveShadows = false;
        merged.freezeWorldMatrix();
        this.routeMesh = merged;
      }
    }
  },

  routeDistance(this: any): number {
    if (!this.routeTarget || !this.routePts?.length) return 0;
    if (this.routeMesh) this.routeMesh.position.y = 0.025;
    const from = { x: this.px(), z: this.pz() };
    return routeLength(this.routePts, from.x, from.z);
  },

  openMap(this: any, fromPause = false) {
    if (this.screen === 'playing') this.mapFromPause = fromPause;
    else if (this.screen === 'paused') this.mapFromPause = true;
    this.screen = 'map';
    this.input.exitLock();
    this.audio.suspend();
    this.hudDirty = true;
    this.pushHud(true);
  },

  closeMap(this: any) {
    if (this.mapFromPause) {
      this.screen = 'paused';
      this.pushHud(true);
      return;
    }
    this.screen = 'playing';
    this.input.requestLock();
    this.audio.resume();
    this.hudDirty = true;
    this.pushHud(true);
  },

  /** Snapshot for the full map screen. */
  mapSnapshot(this: any) {
    if (!this.ready) return null;
    return {
      city: this.mapData?.city ?? 'Sunset City',
      half: this.mapData?.half ?? HALF,
      block: this.mapData?.block ?? P,
      districts: this.mapData?.districts ?? [],
      landmarks: this.mapData?.landmarks ?? [],
      px: this.px(),
      pz: this.pz(),
      yaw: this.carObj ? this.carObj.yaw : this.player ? this.player.yaw : 0,
      inCar: !!this.carObj,
      cars: this.cars
        .filter((c: any) => !c.wrecked && c.role !== 'rival')
        .map((c: any) => ({ x: c.x, z: c.z, yaw: c.yaw, role: c.role, isPlayer: c.isPlayer })),
      markers: this.missions ? this.missions.getMarkers() : [],
      liveLandmarks: this.minimapLandmarks ? this.minimapLandmarks(this.missions ? this.missions.getMarkers() : []) : [],
      store: this.storePos,
      route: this.routeTarget ? { target: this.routeTarget, pts: this.routePts, dist: Math.round(this.routeDistance()) } : null,
      properties: this.ownedProperties as string[],
      vehicles: this.ownedVehicles as string[],
      wanted: this.wanted,
      clock: this.clock,
      district: this.world && this.player ? this.world.districtName(this.px(), this.pz()) : '',
      mapZoom: 1,
    };
  },

  /** Test hook for the pass 6 features. */
  pass6Debug(this: any) {
    return {
      route: this.routeTarget ? { target: this.routeTarget, pts: this.routePts.length, dist: Math.round(this.routeDistance()), mesh: !!this.routeMesh } : null,
      ownedVehicles: [...(this.ownedVehicles || [])],
      ownedProperties: [...(this.ownedProperties || [])],
      rent: this.rentTotalPerTick(),
      rentPaid: this.rentPaid || 0,
      radio: this.radioInfo ? this.radioInfo() : null,
      voice: this.voice ? this.voice.hud() : null,
      voiceStats: this.voice ? { ...this.voice.stats } : null,
      mapData: this.mapData ? { districts: this.mapData.districts.length, landmarks: this.mapData.landmarks.length } : null,
      screen: this.screen,
      node: nodePos(0),
      lastMessages: _p6.lastMessages,
    };
  },
};

export type GameExtras5Shape = typeof GameExtras5;
