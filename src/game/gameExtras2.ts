/* Part of the Game class (session flow (start, missions, car enter/exit, frame loop)). Mixed into Game in game.ts. */
import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  FreeCamera,
  GlowLayer,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from './needle';
import { BOUND, DAY_LENGTH, HALF, LANE, NODES, P, START_HOUR, angleLerp, clamp, nodePos, wrapAngle } from './constants';
import { CarFactory, NO_INPUT, type Car, type CarInput, type CarKind, type CarRole } from './car';
import { Player, PedSystem, HumanFactory, type Ped, type PedDirector } from './actors';
import { WEAPONS, WEAPON_ORDER, freshArsenal, type Arsenal, type WeaponId } from './weapons';
import { CombatFx } from './combat';
import { Hud2d, type Hud2dBar } from './hud2d';
import { createNeonTexture } from './textures';
import { Environment } from './env';
import { Input } from './input';
import { Minimap } from './minimap';
import { JOBS, MissionSystem, type MissionHost } from './missions';
import { Physics } from './physics';
import { GameAudio } from './audio';
import { makeRng, type Rng } from './rng';
import { DIRS, aiDriveTo, driveRing, driveRamp, driveTraffic, placeTrafficCar, type AiContext } from './traffic';
import { freshSave, loadSave, writeSave } from './save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type SaveData, type Screen, type Settings, type Stats, type Toast } from './types';
import { World } from './world';
import { stepCar, resolveCarWorld, stepPhysicsCar } from './carPhysics';
import { LOOKS } from './skins';
import { retintModelHuman } from './humanModels';
import { MAP_ZOOM_LEVELS } from './minimap';
export const GameExtras2 = {
  startMission(this: any, kind: MissionKind) {
    if (!this.ready) return;
    this.audio.init();
    this.audio.resume();
    if (this.screen !== 'playing') this.screen = 'playing';
    // put the right neighbour on the phone
    for (const c of [...this.cars]) if (c.role === 'rival') this.removeCar(c);
    this.missions.start(kind);
    this.result = null;
    this.input.requestLock();
    this.toast(`Job started: ${JOBS.find((j) => j.kind === kind)?.title}`, 'info');
    this.pushHud(true);
  },

  applySettings(this: any) {
    this.audio.soundOn = this.settings.audio;
    this.audio.musicOn = this.settings.music;
    this.audio.setMasterVolume(this.settings.volume ?? 0.7);
    if (this.pass6ApplySettings) this.pass6ApplySettings();
  },

  updateSettings(this: any, patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    this.applySettings();
    if (this.fx) this.fx.bloodEnabled = this.settings.blood;
    if (patch.quality && this.engine?.setPostQuality) this.engine.setPostQuality(patch.quality);
    if (this.syncAiSetting) this.syncAiSetting();
    if (this.pass6ApplySettings) this.pass6ApplySettings();
    this.saveNow(false);
    this.pushHud(true);
  },

  saveNow(this: any, silent = true) {
    const ammo: SaveData['ammo'] = {};
    for (const id of WEAPON_ORDER) {
      if (id === 'fists') continue;
      const st = this.arsenal[id];
      ammo[id] = { clip: st.clip, reserve: st.reserve, owned: st.owned };
    }
    const data: SaveData = {
      v: 1,
      money: this.money,
      stats: this.stats,
      settings: this.settings,
      clock: this.clock,
      armour: this.armour,
      ammo,
      ownedVehicles: [...(this.ownedVehicles ?? [])],
      properties: [...(this.ownedProperties ?? [])],
      upgrades: [...(this.ownedUpgrades ?? [])],
      home: this.homeId ?? null,
      route: this.routeTarget ? { x: this.routeTarget.x, z: this.routeTarget.z } : null,
    };
    if (writeSave(data)) {
      this.hasSave = true;
      this.savedMoney = this.money;
      const t = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      this.saveNote = `Saved at ${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
    }
    if (!silent) this.hudDirty = true;
  },

  wipeSave(this: any) {
    this.money = 500;
    this.stats = { ...DEFAULT_STATS };
    this.saveNow(false);
  },

  /** Test hook: used by headless checks. */
  debugState(this: any) {
    return {
      ready: this.ready,
      screen: this.screen,
      frame: this.frameCount,
      time: this.time,
      inCar: !!this.carObj,
      cars: this.cars.length,
      peds: this.peds?.peds.length ?? 0,
      physics: this.physics.ready,
      player: { x: this.player?.x, z: this.player?.z },
      money: this.money,
      wanted: this.wanted,
      heat: Math.round(this.heat * 100) / 100,
      mission: this.missions?.active?.kind ?? null,
      buildings: this.world?.buildings.length ?? 0,
      simMs: Math.round(this.perfSim * 10) / 10,
      envMs: Math.round(this.perfEnv * 10) / 10,
      worldMs: Math.round(this.perfWorld * 10) / 10,
      viewMs: Math.round(this.perfView * 10) / 10,
      renderMs: Math.round(this.perfRender * 10) / 10,
      wantedCops: this.cars.filter((c: Car) => c.role === 'police').length,
      footCops: this.footCops.filter((p: Ped) => p.active && !p.dead).length,
      weapon: this.weapon,
      clip: this.arsenal[this.weapon].clip,
      reserve: this.arsenal[this.weapon].reserve,
      owned: WEAPON_ORDER.filter((id) => this.arsenal[id].owned),
      reloading: this.reloadT > 0,
      armour: Math.round(this.armour),
      health: Math.round(this.health),
      kills: this.stats.kills,
      decals: this.fx?.counts.decals ?? 0,
      bloodParticles: this.fx?.counts.blood ?? 0,
      tracers: this.fx?.counts.tracers ?? 0,
      shells: this.fx?.counts.shells ?? 0,
      muzzleFlashes: this.fx?.counts.muzzle ?? 0,
      pedsDown: this.peds?.peds.filter((p: Ped) => p.state === 'down').length ?? 0,
      cashDrops: this.cashDrops.length,
      store: this.storePos,
      spikes: this.spikes?.length ?? 0,
      roadblocks: this.roadblocks?.length ?? 0,
      heli: !!(this.heli && this.heli.active),
      tyreFlats: this.tyreFlats ?? 0,
      pursuitCops: this.pursuitCops ?? 0,
      pass6: this.pass6Debug ? this.pass6Debug() : null,
      loadInfo: this.loadInfo ? { ...this.loadInfo, failed: [...(this.loadInfo.failed || [])] } : null,
      rain: Math.round((this.world?.weather?.rain ?? 0) * 100) / 100,
      gfx: this.engine?.stats ? this.engine.stats() : null,
      pass10: this.pass10
        ? {
            ecs: this.pass10.ecs.debug(),
            lod: { ...this.pass10.lod.stats },
            nav: { ...this.pass10.nav.stats },
            props: this.world?._propTotal ?? 0,
            detours: this.cars.filter((c: Car) => c.aiDetour && c.aiDetour.length).length,
          }
        : null,
      highFps: Math.round(1000 / Math.max(1, this.perfSim + this.perfRender + this.perfEnv + this.perfView + this.perfWorld)),
    };
  },

  /** Test hook: run the simulation for some seconds without waiting for slow frames. */
  debugStep(this: any, seconds: number, dt = 0.05) {
    let left = Math.max(0, Math.min(40, seconds));
    while (left > 0) {
      const step = Math.min(dt, left);
      left -= step;
      if (this.screen === 'playing') {
        this.time += step;
        this.sim(step);
      } else if (this.screen === 'busted' || this.screen === 'wasted') {
        this.time += step;
        this.simAmbient(step);
        this.downTimer -= step;
        if (this.downTimer <= 0) this.respawnAfterDown();
      }
      this.fx?.update(step);
    }
    this.input.endFrame();
    this.pushHud(true);
    if (this.screen === 'playing') this.drawHud2d();
  },

  dispose(this: any) {
    window.removeEventListener('beforeunload', this.beforeUnload);
    this.input.dispose();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  },

  /* ================================================================== */
  /* Car enter / exit                                                    */
  /* ================================================================== */

  findNearCar(this: any): Car | null {
    let best: Car | null = null;
    let bestD = 4.4;
    for (const c of this.cars) {
      if (c.wrecked || c === this.carObj || c.role === 'rival') continue;
      const d = Math.hypot(c.x - this.player.x, c.z - this.player.z);
      const reach = 2.6 + c.spec.length * 0.36;
      if (d < reach && d < bestD + c.spec.length * 0.3) {
        best = c;
        bestD = Math.min(bestD, d);
      }
    }
    return best;
  },

  enterCar(this: any, car: Car) {
    if (car === this.carObj || car.wrecked || car.role === 'rival') return;
    const wasTraffic = car.role === 'traffic' || car.occupied;
    const wasCop = (car.role as string) === 'police';
    if (car.role === 'police') {
      this.addWanted(2);
      this.toast('You stole a police cruiser!', 'bad');
    } else if (car.role === 'traffic') {
      this.addWanted(1);
      car.occupied = false;
      // scare people nearby
      for (const p of this.peds.peds) {
        if (Math.hypot(p.x - car.x, p.z - car.z) < 14) this.peds.scare(p, car.x, car.z);
      }
    } else if (car.role === 'parked' && this.missions.active?.target !== car) {
      if (this.rng.chance(0.35)) {
        this.addWanted(1);
        this.toast('Someone called the cops on you!', 'bad');
      }
    }
    if (car.role === 'mission') {
      // the mission script adds the wanted level at the right moment
    }
    if (this.carObj) this.releasePlayerCar(this.carObj);
    car.isPlayer = true;
    car.ai = 'none';
    if (car.role !== 'mission') car.role = 'player';
    car.occupied = true;
    // Pass 11 upgrades (engine tune, fast road tyres) apply to every car the player drives: swap in a tuned copy of the spec.
    const cb = car as unknown as { baseSpec?: Car['spec'] };
    if (!cb.baseSpec) cb.baseSpec = car.spec;
    if (this.hasUpgrade && (this.hasUpgrade('tune') || this.hasUpgrade('tyres'))) {
      const base = cb.baseSpec;
      const tune = this.hasUpgrade('tune');
      const tyres = this.hasUpgrade('tyres');
      car.spec = {
        ...base,
        maxSpeed: tune ? base.maxSpeed * 1.12 : base.maxSpeed,
        accel: tune ? base.accel * 1.15 : base.accel,
        grip: tyres ? base.grip * 1.16 : base.grip,
        steerMax: tyres ? base.steerMax * 1.06 : base.steerMax,
        brake: tyres ? base.brake * 1.08 : base.brake,
      };
    } else {
      car.spec = cb.baseSpec;
    }
    this.carObj = car;
    this.aiStolen = wasTraffic || wasCop;
    this.player.setInCar(true);
    this.stats.stolen++;
    this.camYaw = car.yaw;
    this.camOrbit = 0;
    this.camPitch = 0.2;
    if (wasTraffic) this.audio.click();
    this.camPos.set(car.x - Math.sin(car.yaw) * 8, 4.2, car.z - Math.cos(car.yaw) * 8);
    this.hudDirty = true;
  },

  releasePlayerCar(this: any, car: Car) {
    // drop the tuned spec copy so traffic / parked AI uses the stock numbers again
    const c = car as unknown as { baseSpec?: Car['spec'] };
    if (c.baseSpec) car.spec = c.baseSpec;
    car.isPlayer = false;
    car.occupied = false;
    if (car.role === 'player') car.role = 'parked';
    if (car.ai === 'traffic') car.ai = 'none';
  },

  exitCar(this: any) {
    const car = this.carObj;
    if (!car) return;
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const side = car.spec.width / 2 + 0.7;
    const cands: [number, number][] = [
      [car.x - rx * side + fx * 0.3, car.z - rz * side + fz * 0.3],
      [car.x + rx * side - fx * 0.3, car.z + rz * side - fz * 0.3],
      [car.x - fx * (car.spec.length / 2 + 0.9), car.z - fz * (car.spec.length / 2 + 0.9)],
    ];
    let px = cands[0][0];
    let pz = cands[0][1];
    for (const [cx, cz] of cands) {
      if (!this.world.blocked(cx, cz, 0.5) && Math.abs(cx) < BOUND && Math.abs(cz) < BOUND) {
        px = cx;
        pz = cz;
        break;
      }
    }
    this.releasePlayerCar(car);
    if (car.role === 'mission') car.role = 'mission';
    car.vx *= 0.25;
    car.vz *= 0.25;
    this.carObj = null;
    this.aiStolen = false;
    this.player.place(px, pz, car.yaw);
    this.player.y = this.world.groundY(px, pz);
    this.camYaw = car.yaw;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.camPos.set(px - Math.sin(this.camYaw) * 5.4, this.player.y + 2.7, pz - Math.cos(this.camYaw) * 5.4);
    this.hudDirty = true;
  },

  /* ================================================================== */
  /* Main frame                                                          */
  /* ================================================================== */


  frame(this: any) {
    const now = performance.now();
    // frame cap: skip this tick entirely when the next frame would come too soon
    const cap = Number(this.settings?.frameCap ?? 0);
    if (cap > 0 && this.ready && this.lastFrameAt && now - this.lastFrameAt < 1000 / cap - 1.5) return;
    this.lastFrameAt = now;
    let dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (!(dt > 0)) dt = 0.016;
    // clamp long frames so physics stays stable, but keep slow machines close to real time
    dt = Math.min(dt, 0.1);
    const tStart = performance.now();
    this.realTime += dt;
    this.frameCount++;
    if (!this.ready) {
      this.pushHud(false);
      this.scene.render();
      return;
    }
    if (this.screen === 'playing') {
      this.time += dt;
      this.sim(dt);
    } else if (this.screen === 'title') {
      this.time += dt;
      this.simAmbient(dt);
      this.updateAttractCamera(dt);
    } else if (this.screen === 'intro') {
      this.time += dt;
      this.simAmbient(dt);
      (this as any).updateIntro(dt);
    } else if (this.screen === 'busted' || this.screen === 'wasted') {
      this.time += dt;
      this.simAmbient(dt);
      this.downTimer -= dt;
      if (this.downTimer <= 0) this.respawnAfterDown();
    }
    const frozen = this.screen === 'paused' || this.screen === 'jobs' || this.screen === 'controls' || this.screen === 'map';
    if (!frozen) this.fx?.update(dt);
    const tA = performance.now();
    if (!frozen) {
      this.clock = (this.clock + (dt * 24) / DAY_LENGTH) % 24;
      const live = this.screen === 'playing' || this.screen === 'intro';
      const fx = live ? this.px() : 40;
      const fz = live ? this.pz() : 40;
      const ta = performance.now();
      this.env.update(this.clock, dt, fx, fz);
      const tb = performance.now();
      this.world.update(dt, this.env.state.night);
      const tB = performance.now();
      this.perfWorld += (tB - tb - this.perfWorld) * 0.05;
      if (this.carObj) this.camOrbitT += dt;
      if (this.screen === 'playing' || this.screen === 'intro') {
        this.updateCamera(dt);
        if (this.screen === 'playing') this.drawMinimap();
      }
      if (this.screen === 'playing' || this.screen === 'intro') this.simAudio(dt);
      this.perfEnv += (tb - ta - this.perfEnv) * 0.05;
      this.perfView += (performance.now() - tB - this.perfView) * 0.05;
    }
    // HUD throttling
    this.hudTimer += dt;
    const keepResult = this.result && this.time < this.resultUntil;
    if (this.result && this.time >= this.resultUntil) {
      this.result = null;
      this.hudDirty = true;
    }
    void keepResult;
    if (this.hudTimer > 0.1 || this.hudDirty) {
      this.pushHud(false);
      this.hudTimer = 0;
    }
    // menus sit on top of a frozen frame: skip rendering so the overlay stays responsive
    if (frozen) {
      this.input.endFrame();
      return;
    }
    if (this.hud2d) {
      if (this.screen === 'playing') this.drawHud2d();
      else this.hud2d.draw({ crosshair: false, aiming: false, inCar: false, armed: false, spread: 0, hitT: 0, hitKill: false, reload: 0, bars: [], hurt: 0, hurtDir: null });
    }
    const tSim = performance.now();
    this.scene.render();
    const tEnd = performance.now();
    this.perfSim += (tA - tStart - this.perfSim) * 0.08;
    this.perfRender += (tEnd - tSim - this.perfRender) * 0.08;
    this.input.endFrame();
  },


  /* ------------------------------------------------------------------ */
  /* Ambient simulation: traffic + peds only                             */
  /* ------------------------------------------------------------------ */


  simAmbient(this: any, dt: number) {
    const ctx: AiContext = { cars: this.cars, world: this.world, rng: this.rng.next, px: this.player.x, pz: this.player.z, dt, time: this.time, nav: this.pass10?.nav ?? null };
    for (const car of this.cars) {
      if (car.isPlayer) continue;
      if (car.wrecked) {
        stepPhysicsCar(car, dt, this.world);
        continue;
      }
      let inp: CarInput = NO_INPUT;
      if (car.ai === 'traffic') inp = driveTraffic(car, ctx);
      else if (car.ai === 'police') inp = NO_INPUT;
      stepCar(car, inp, dt);
      resolveCarWorld(car, this.world);
    }
    this.collideCars(dt, false);
    const nightA = this.env ? this.env.state.night : 0;
    for (const car of this.cars) car.sync(dt, nightA);
    // peds move a little even behind the title screen
    this.ambientAcc += dt;
    if (this.ambientAcc > 0.033) {
      this.peds.update(this.ambientAcc, this.player.x, this.player.z, null, null, this.time);
      this.ambientAcc = 0;
    }
  },

  /* ------------------------------------------------------------------ */
  /* Full simulation                                                     */
  /* ------------------------------------------------------------------ */

  sim(this: any, dt: number) {
    const input = this.input;
    this.hpHurtCd -= dt;
    this.pedHitCd -= dt;
    this.crashCd -= dt;
    this.hornCd -= dt;
    this.copSpawnCd -= dt;
    this.fireCd = Math.max(-0.001, this.fireCd - dt);
    this.dryClickT -= dt;
    this.recoil *= Math.exp(-9 * dt);
    if (this.hitT > 0) this.hitT -= dt;
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.8);
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        const rspec = WEAPONS[this.weapon as WeaponId];
        const rst = this.arsenal[rspec.id];
        if (rspec.id !== 'fists' && rst.owned) {
          const need = rspec.clipSize - rst.clip;
          const give = Math.min(need, rst.reserve);
          rst.clip += give;
          rst.reserve -= give;
          this.hudDirty = true;
        }
      }
    }

    // ---- mouse look (settings sensitivity scales the mouse delta)
    const sens = clamp(Number(this.settings.sensitivity ?? 1), 0.3, 2.5);
    const mdx = input.mouseDX * sens;
    const mdy = input.mouseDY * sens;
    if (this.carObj) {
      if (mdx || mdy) {
        this.camOrbit += mdx * 0.0032;
        this.camOrbit = clamp(this.camOrbit, -2.6, 2.6);
        this.camOrbitT = 0;
        this.camPitch = clamp(this.camPitch + mdy * 0.0022, 0.02, 0.8);
      } else if (this.camOrbitT > 1.4) {
        this.camOrbit *= Math.exp(-2.6 * dt);
      }
    } else {
      if (mdx) this.camYaw += mdx * 0.0028 * (this.aiming ? 0.6 : 1);
      if (mdy) this.camPitch = clamp(this.camPitch + mdy * 0.0022 * (this.aiming ? 0.6 : 1), -0.22, 1.05);
    }

    // ---- interactions
    const storeD = Math.hypot(this.player.x - this.storePos.x, this.player.z - this.storePos.z);
    const atStore = !this.carObj && storeD < 3.8;
    if (input.wasPressed('KeyF')) {
      if (this.carObj) this.exitCar();
      else {
        const near = this.findNearCar();
        if (near) this.enterCar(near);
      }
    }
    if (input.wasPressed('KeyE')) {
      if (this.carObj) this.exitCar();
      else if (atStore) this.buyAtStore();
      else {
        const near = this.findNearCar();
        if (near) this.enterCar(near);
      }
    }
    if (input.wasPressed('KeyM')) {
      this.cb.onOpenJobs();
      return;
    }
    if (input.wasPressed('KeyT')) {
      this.tryTalk();
      this.hudDirty = true;
    }
    if (input.wasPressed('KeyN')) {
      this.openMap(false);
      return;
    }
    if (input.wasPressed('KeyB')) {
      this.cycleRadio();
      this.hudDirty = true;
    }
    if (input.wasPressed('KeyZ')) {
      const i = ((this.mapZoomI ?? 0) + 1) % MAP_ZOOM_LEVELS.length;
      this.mapZoomI = i;
      this.mapZoom = MAP_ZOOM_LEVELS[i];
      this.hudDirty = true;
    }
    // V: cycle the player's outfit colours / model variant (modern people only)
    if (input.wasPressed('KeyV') && this.player && !this.carObj) {
      const list = LOOKS.filter((l: any) => l.model);
      const i = ((this.playerLookI ?? 0) + 1) % list.length;
      this.playerLookI = i;
      retintModelHuman(this.player.human, list[i]);
      this.pushHud(true);
    }
    if (this.carObj && input.wasPressed('KeyH') && this.hornCd <= 0) {
      this.audio.horn();
      this.hornCd = 0.5;
    }
    // ---- weapon select / reload / aim
    if (input.wasPressed('Digit1')) this.selectWeapon('fists');
    if (input.wasPressed('Digit2')) this.selectWeapon('pistol');
    if (input.wasPressed('Digit3')) this.selectWeapon('smg');
    if (input.wasPressed('Digit4')) this.selectWeapon('rifle');
    if (input.wasPressed('Digit5')) this.selectWeapon('shotgun');
    if (input.wasPressed('KeyQ')) this.cycleWeapon(1);
    if (input.wheel !== 0) this.cycleWeapon(input.wheel > 0 ? 1 : -1);
    if (input.wasPressed('KeyR')) this.startReload();
    this.aiming = input.mouseDown(2) && !this.carObj;

    // ---- player
    let playerInp: CarInput = NO_INPUT;
    if (this.carObj) {
      const car = this.carObj;
      const throttle = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
      const steer = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
      const handbrake = input.isDown('Space');
      playerInp = { throttle, steer, handbrake };
      // move traffic-scared pedestrians check
      const speed = car.speed;
      if (speed > 8) {
        for (const p of this.peds.peds) {
          if (p.state !== 'walk' && p.state !== 'idle') continue;
          const dx = p.x - car.x;
          const dz = p.z - car.z;
          if (dx * dx + dz * dz < 90) {
            // only if the car is heading roughly toward the ped
            const fx = Math.sin(car.yaw);
            const fz = Math.cos(car.yaw);
            if (dx * fx + dz * fz > 2) this.peds.scare(p, car.x, car.z);
          }
        }
      }
    } else {
      const mx = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
      const mz = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
      const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      const jump = input.wasPressed('Space');
      const armedNow = this.weapon !== 'fists';
      const aimPose = this.aiming || (!armedNow && input.mouseDown(0));
      this.player.update(dt, { mx, mz, sprint, jump, crouch: input.isDown('KeyC'), aim: aimPose, armed: armedNow }, this.camYaw, this.world, this.cars, this.humans);
    }

    // ---- shooting / melee
    {
      const specNow = WEAPONS[this.weapon as WeaponId];
      const wantFire = specNow.auto ? input.mouseDown(0) : input.mouseWasPressed(0);
      if (wantFire) {
        if (specNow.id === 'fists') {
          if (!this.carObj) this.tryPunch();
        } else {
          this.tryShoot();
        }
      }
    }

    // ---- wanted / police management
    this.updatePoliceSpawn(dt);
    this.updateFootCops(dt);
    this.updatePoliceTactics(dt);
    if (!this.carObj && this.player && this.humans && this.fx) {
      const spd = Math.hypot(this.player.vx, this.player.vz);
      if (spd > 4.5) this.fx.footDust(this.player.x, this.player.y + 0.05, this.player.z);
    }

    // ---- pass 10 agent layer: nav grid slices, signals and the ECS brain (before traffic drives this frame)
    if (this.pass10Tick) this.pass10Tick(dt);

    // ---- cars
    const ctx: AiContext = { cars: this.cars, world: this.world, rng: this.rng.next, px: this.px(), pz: this.pz(), dt, time: this.time, nav: this.pass10?.nav ?? null };
    for (const car of this.cars) {
      if (car.isPlayer) {
        stepCar(car, playerInp, dt);
      } else if (car.wrecked) {
        stepPhysicsCar(car, dt, this.world);
        car.wreckT += dt;
        this.updateCarFx(car, dt);
        continue;
      } else {
        let inp: CarInput = NO_INPUT;
        if (car.ai === 'traffic') inp = driveTraffic(car, ctx);
        else if (car.ai === 'police') inp = this.policeCopInput(car, dt);
        else if (car.ai === 'rival') inp = this.rivalInput(car, dt);
        stepCar(car, inp, dt);
      }
      const res = resolveCarWorld(car, this.world);
      this.updateCarFx(car, dt);
      if (res.impact > 4) {
        this.damageCar(car, (res.impact - 4) * 1.5, 'wall');
        if (car.isPlayer && res.impact > 5 && this.crashCd <= 0) {
          this.audio.crash(res.impact);
          this.crashCd = 0.25;
        }
      }
    }
    this.collideCars(dt, true);
    this.handlePropHits();
    this.handlePedHits(dt);
    if (!this.carObj) this.handlePlayerHurt(dt);
    // Private Medic upgrade: out of combat, health recovers after four calm seconds (no heat, on foot or in a car)
    if (this.hurtFlash > 0.05) this.lastHurtAt = this.time;
    if (this.hasUpgrade && this.hasUpgrade('medic') && this.health > 0 && this.health < 100 && this.wanted === 0 && this.time - (this.lastHurtAt ?? -99) > 4) {
      this.health = Math.min(100, this.health + 3 * dt);
      this.hudDirty = true;
    }
    const nightNow = this.env.state.night;
    this.carFactory.setNight(nightNow);
    for (const car of this.cars) car.sync(dt, nightNow);

    // remove old wrecks
    for (const car of [...this.cars]) {
      if (car.wrecked && car.wreckT > 9) {
        if (car.isPlayer) {
          this.wasted('Your car was wrecked');
          break;
        }
        this.removeCar(car);
      }
    }

    // ---- peds
    let nearFast: { x: number; z: number; vx: number; vz: number; speed: number } | null = null;
    if (this.carObj && this.carObj.speed > 8) nearFast = { x: this.carObj.x, z: this.carObj.z, vx: this.carObj.vx, vz: this.carObj.vz, speed: this.carObj.speed };
    const director: PedDirector = {
      px: this.px(),
      pz: this.pz(),
      wanted: this.wanted,
      nav: this.pass10?.nav ?? null,
      onCopShoot: this.onCopShoot,
      onPedPunch: this.onPedPunch,
    };
    this.peds.update(dt, this.player.x, this.player.z, nearFast, director, this.time);
    this.perfLod(dt);
    this.pass6Tick(dt);
    this.updatePickups(dt);
    this.updateCash(dt);

    // ---- police behaviour
    this.updateWanted(dt);

    // ---- missions
    this.missions.update(dt);

    // ---- traffic recycling
    this.recycleT += dt;
    if (this.recycleT > 1.5) {
      this.recycleT = 0;
      this.recycleTraffic();
    }

    // ---- player car upkeep
    if (this.carObj) {
      const car = this.carObj;
      this.stats.distance += car.speed * dt;
      this.carFactory.setHeadlights(car, true, this.env.state.night - 0.35);
      if (car.health <= 0 && !car.wrecked) {
        car.wrecked = true;
        car.wreckT = 0;
        this.wasted('Your car was wrecked');
      }
      // fallback if the car somehow ends up inside geometry
      if (Math.abs(car.x) > BOUND + 6 || Math.abs(car.z) > BOUND + 6) car.place(this.world.spawn.x + 4, this.world.spawn.z + 4, 0);
      // dust/tyre mark feedback for heavy drift is in audio
    } else {
      // player on foot health
      if (this.health <= 0) this.wasted('You were beaten up');
    }
    for (const car of this.cars) {
      if (car.role === 'police' && !car.wrecked) this.carFactory.setSiren(car, this.time, true);
    }
    if (this.aiTick) this.aiTick(dt);
    this.nearCar = this.carObj ? null : this.findNearCar();
    if (this.carObj) {
      const wName = WEAPONS[this.weapon as WeaponId].driveBy ? '' : ' · Use pistol or SMG to shoot';
      this.prompt = `[E] Exit car   ·   [H] Horn   ·   [M] Jobs${wName}`;
    } else if (atStore) {
      this.prompt = '[E] Gun store — ammo refill $120 · armour $250';
    } else if (this.nearCar) {
      this.prompt = `[F] ${this.nearCar.occupied ? 'Steal' : 'Enter'} ${this.nearCar.spec.name}`;
    } else {
      this.prompt = '';
    }
    if (this.aiDialogueState?.open) this.prompt = '';
    else if (this.talkPromptText) this.prompt = this.prompt ? `${this.prompt}   ·   ${this.talkPromptText}` : this.talkPromptText;

    // ---- autosave
    this.saveTimer += dt;
    if (this.saveTimer > 8) {
      this.saveTimer = 0;
      this.saveNow(true);
    }
  },

  /* ------------------------------------------------------------------ */
  /* AI helpers                                                          */
  /* ------------------------------------------------------------------ */

  updatePoliceSpawn(this: any, dt: number) {
    if (this.wanted === 0) {
      // released: drop police cars
      for (const c of [...this.cars]) if (c.role === 'police') this.removeCar(c);
      return;
    }
    const active = this.cars.filter((c: Car) => c.role === 'police' && !c.wrecked).length;
    // Pass 11 wanted ladder: 1 patrol car, 2 pursuit cars, 3 armed response (+ roadblocks), 4 air support (+ helicopter), 5 city lockdown.
    const want = [0, 1, 2, 3, 5, 7][this.wanted];
    if (active < want && this.copSpawnCd <= 0) {
      this.spawnPolice();
      // Police Scanner upgrade: backup takes 25% longer to arrive
      this.copSpawnCd = 2.0 * (this.hasUpgrade && this.hasUpgrade('scanner') ? 1.25 : 1);
    }
    // recycle police cars that fell far behind
    const px = this.px();
    const pz = this.pz();
    for (const c of this.cars) {
      if (c.role !== 'police' || c.wrecked) continue;
      if (Math.hypot(c.x - px, c.z - pz) > 230) {
        this.cars.splice(this.cars.indexOf(c), 1);
        c.dispose();
      }
    }
    void dt;
  },

};
export type GameExtras2Shape = typeof GameExtras2;
