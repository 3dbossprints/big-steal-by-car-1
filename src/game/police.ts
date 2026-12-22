/* Police pursuit tactics (spike strips, roadblocks, box-in / PIT ramming, foot units and helicopter).
   Mixed into the Game class in game.ts (GamePoliceShape) and driven from sim() in gameExtras2.ts. */
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, TransformNode, Vector3 } from './needle';
import { BOUND, NODES, P, ROAD_HALF, clamp, nodePos } from './constants';
import { aiDriveTo } from './traffic';
import type { Car, CarInput } from './car';

interface SpikeStrip {
  root: TransformNode;
  x: number;
  z: number;
  yaw: number;
  ttl: number;
  max: number;
  hits: Set<number>;
}

interface Roadblock {
  cars: Car[];
  cones: TransformNode | null;
  x: number;
  z: number;
  at: number;
}

interface HeliMats {
  hull: StandardMaterial;
  white: StandardMaterial;
  glass: StandardMaterial;
  dark: StandardMaterial;
  red: StandardMaterial;
  blue: StandardMaterial;
}

interface Heli {
  active: boolean;
  root: TransformNode;
  rotor: TransformNode;
  spot: Mesh;
  angle: number;
}

/** True when (x, z) lies on a road surface or a junction. */
function onRoad(x: number, z: number): boolean {
  for (let k = 0; k < NODES; k++) {
    const c = nodePos(k);
    if (Math.abs(x - c) <= ROAD_HALF - 0.6 || Math.abs(z - c) <= ROAD_HALF - 0.6) return true;
  }
  return false;
}

/** Nearest road/grid index for a world coordinate. */
function roadIndex(v: number): number {
  return clamp(Math.round((v + 360) / P), 0, NODES - 1);
}

/** First junction ahead along the sign of `dir` that is between minD and maxD metres away. */
function junctionAhead(pos: number, dir: number, minD: number, maxD: number): number {
  let best: number | null = null;
  let bestD = Infinity;
  for (let k = 0; k < NODES; k++) {
    const d = (nodePos(k) - pos) * dir;
    if (d >= minD && d <= maxD && d < bestD) {
      best = k;
      bestD = d;
    }
  }
  return best === null ? -1 : best;
}

export const GamePolice = {
  /* ------------------------------------------------------------------ */
  /* Shared meshes / materials                                           */
  /* ------------------------------------------------------------------ */

  mkSpikeMats(this: any) {
    if (this.spikeMat) return;
    const s = this.scene;
    const m = new StandardMaterial('spikeRubber', s);
    m.diffuseColor = new Color3(0.035, 0.035, 0.04);
    m.specularColor = new Color3(0.08, 0.08, 0.09);
    m.specularPower = 24;
    this.spikeMat = m;
    const w = new StandardMaterial('spikeWarn', s);
    w.diffuseColor = new Color3(0.22, 0.1, 0.02);
    w.emissiveColor = new Color3(1.6, 0.62, 0.1);
    w.disableLighting = true;
    this.spikeWarnMat = w;
    const mt = new StandardMaterial('spikeSteel', s);
    mt.diffuseColor = new Color3(0.5, 0.52, 0.58);
    mt.specularColor = new Color3(1, 1, 1);
    mt.specularPower = 160;
    this.spikeMetalMat = mt;
    const cone = new StandardMaterial('rbCone', s);
    cone.diffuseColor = new Color3(0.9, 0.36, 0.06);
    cone.emissiveColor = new Color3(0.28, 0.09, 0);
    cone.specularColor = new Color3(0.2, 0.15, 0.1);
    this.rbConeMat = cone;
  },

  /** Lay a spike strip across the road at (x, z); yaw is the travel direction it is meant to catch. */
  dropSpike(this: any, x: number, z: number, yaw: number) {
    this.mkSpikeMats();
    const scene = this.scene;
    const root = new TransformNode('spikeStrip', scene);
    root.position.set(x, 0.056, z);
    root.rotation.y = yaw;
    const parts: Mesh[] = [];
    const body = MeshBuilder.CreateBox('spikeBody', { width: 4.4, height: 0.05, depth: 0.56 }, scene);
    body.material = this.spikeMat;
    body.isPickable = false;
    parts.push(body);
    for (const side of [-1, 1]) {
      const cap = MeshBuilder.CreateBox('spikeCap', { width: 0.34, height: 0.075, depth: 0.6 }, scene);
      cap.position.x = side * 2.08;
      cap.material = this.spikeWarnMat;
      cap.isPickable = false;
      parts.push(cap);
    }
    const stripe = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (stripe) {
      stripe.parent = root;
      stripe.isPickable = false;
    }
    const tips: Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const tip = MeshBuilder.CreateCylinder('spikeTip', { diameterTop: 0.012, diameterBottom: 0.05, height: 0.15, tessellation: 5 }, scene);
      tip.position.set(-1.86 + i * 0.465, 0.1, 0);
      tip.material = this.spikeMetalMat;
      tip.isPickable = false;
      tips.push(tip);
    }
    const spikes = Mesh.MergeMeshes(tips, true, true, undefined, false, true);
    if (spikes) {
      spikes.parent = root;
      spikes.isPickable = false;
      this.shadowGen?.addShadowCaster(spikes, false);
    }
    const strip: SpikeStrip = { root, x, z, yaw, ttl: 38, max: 38, hits: new Set() };
    if (!this.spikes) this.spikes = [];
    this.spikes.push(strip);
  },

  /** Puncture n tyres on a car (uses the Car API, falls back to a plain flag). */
  punctureCar(this: any, car: Car, n: number) {
    const c = car as unknown as { punctureTyres?: (k: number) => void; flatTyres?: number };
    if (typeof c.punctureTyres === 'function') c.punctureTyres(n);
    else c.flatTyres = Math.min(4, (c.flatTyres ?? 0) + n);
  },

  updateSpikes(this: any, dt: number) {
    const strips: SpikeStrip[] = this.spikes ?? (this.spikes = []);
    const px = this.px();
    const pz = this.pz();
    this.spikeCd = (this.spikeCd ?? 0) - dt;
    const pc: Car | null = this.carObj;

    // deploy a new strip ahead of a fast player
    if (this.wanted >= 2 && pc && pc.speed > 8 && strips.length < 4 && this.spikeCd <= 0) {
      let dropper: Car | null = null;
      for (const c of this.cars as Car[]) {
        if (c.role !== 'police' || c.wrecked) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d > 24 && d < 150) {
          dropper = c;
          break;
        }
      }
      if (dropper) {
        const sp = Math.max(1, pc.speed);
        const dirX = pc.vx / sp;
        const dirZ = pc.vz / sp;
        const ahead = 58 + this.rng.next() * 40;
        const x = px + dirX * ahead + (this.rng.next() - 0.5) * 5;
        const z = pz + dirZ * ahead + (this.rng.next() - 0.5) * 5;
        const yaw = Math.atan2(pc.vx, pc.vz);
        const clear =
          onRoad(x, z) &&
          !this.world.blocked(x, z, 1.5) &&
          !strips.some((s) => Math.hypot(s.x - x, s.z - z) < 30) &&
          !(this.cars as Car[]).some((c) => Math.hypot(c.x - x, c.z - z) < 8);
        if (clear) {
          this.dropSpike(x, z, yaw);
          this.spikeCd = 13 - this.wanted;
          if (!this.spikeToastT || this.time - this.spikeToastT > 20) {
            this.spikeToastT = this.time;
            this.toast('Spike strip deployed ahead!', 'bad');
          }
        } else {
          this.spikeCd = 1.2;
        }
      } else {
        this.spikeCd = 1.5;
      }
    }

    for (let i = strips.length - 1; i >= 0; i--) {
      const s = strips[i];
      s.ttl -= dt;
      if (s.ttl <= 0) {
        s.root.dispose(false, true);
        strips.splice(i, 1);
        continue;
      }
      if (s.ttl < 3) s.root.scaling.set(1, Math.max(0.04, s.ttl / 3), 1);
      const sy = Math.sin(s.yaw);
      const cy = Math.cos(s.yaw);
      for (const car of this.cars as Car[]) {
        if (car.wrecked || car.role === 'police' || car.speed < 3 || s.hits.has(car.id)) continue;
        const dx = car.x - s.x;
        const dz = car.z - s.z;
        if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
        const along = dx * sy + dz * cy;
        const lat = dx * cy - dz * sy;
        if (Math.abs(along) > 1.25 || Math.abs(lat) > 2.45) continue;
        s.hits.add(car.id);
        this.punctureCar(car, 2);
        if (this.fx) {
          const fx2 = Math.sin(car.yaw);
          const fz2 = Math.cos(car.yaw);
          this.fx.sparkSpray(new Vector3(car.x + fx2 * 1.2, 0.3, car.z + fz2 * 1.2), -fx2 * 0.7, 0.35, -fz2 * 0.7, 7);
        }
        if (car.isPlayer) {
          this.audio.crash(4);
          this.camShake = Math.max(this.camShake ?? 0, 0.55);
          this.toast('Tyres spiked! Grip is gone — slow down or swap cars.', 'bad');
        }
      }
    }
  },

  /* ------------------------------------------------------------------ */
  /* Road blocks                                                         */
  /* ------------------------------------------------------------------ */

  disposeRoadblock(this: any, b: Roadblock) {
    for (const c of b.cars) {
      if ((this.cars as Car[]).indexOf(c) >= 0) this.removeCar(c);
    }
    b.cars = [];
    if (b.cones) {
      b.cones.dispose(false, true);
      b.cones = null;
    }
  },

  updateRoadblocks(this: any, dt: number) {
    const blocks: Roadblock[] = this.roadblocks ?? (this.roadblocks = []);
    const px = this.px();
    const pz = this.pz();
    this.rbCd = (this.rbCd ?? 0) - dt;
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      if (Math.hypot(b.x - px, b.z - pz) > 230) {
        this.disposeRoadblock(b);
        blocks.splice(i, 1);
      }
    }
    const pc: Car | null = this.carObj;
    if (this.wanted < 3 || !pc || pc.speed < 6) return;
    if (blocks.length >= 2 || this.rbCd > 0) return;
    const policeCount = (this.cars as Car[]).filter((c) => c.role === 'police').length;
    if (policeCount > 11) {
      this.rbCd = 3;
      return;
    }
    const alongZ = Math.abs(pc.vz) >= Math.abs(pc.vx);
    let bx = 0;
    let bz = 0;
    let acrossYaw = 0; // yaw of the line of cars (perpendicular to approach)
    if (alongZ) {
      const i = roadIndex(pc.x);
      const dir = pc.vz >= 0 ? 1 : -1;
      const j = junctionAhead(pc.z, dir, 95, 170);
      if (j < 0) {
        this.rbCd = 1.5;
        return;
      }
      bx = nodePos(i);
      bz = nodePos(j) - dir * 11;
      acrossYaw = 0;
    } else {
      const j = roadIndex(pc.z);
      const dir = pc.vx >= 0 ? 1 : -1;
      const i = junctionAhead(pc.x, dir, 95, 170);
      if (i < 0) {
        this.rbCd = 1.5;
        return;
      }
      bz = nodePos(j);
      bx = nodePos(i) - dir * 11;
      acrossYaw = 1;
    }
    if (Math.abs(bx) > BOUND - 20 || Math.abs(bz) > BOUND - 20) {
      this.rbCd = 2;
      return;
    }
    const spots: [number, number, number][] = alongZ
      ? [
          [bx - 4.6, bz, Math.PI / 2 - 0.22],
          [bx + 4.6, bz, -Math.PI / 2 + 0.22],
        ]
      : [
          [bx, bz - 4.6, 0.22],
          [bx, bz + 4.6, Math.PI - 0.22],
        ];
    for (const [sx, sz] of spots) {
      if (this.world.blocked(sx, sz, 1.3) || (this.cars as Car[]).some((c) => Math.hypot(c.x - sx, c.z - sz) < 7)) {
        this.rbCd = 1.5;
        return;
      }
    }
    const cars: Car[] = [];
    for (const [sx, sz, syaw] of spots) {
      const car = this.carFactory.create('police', '#141a2e', 'police');
      car.occupied = true;
      car.ai = 'police';
      car.health = car.maxHealth = 140 + this.wanted * 12;
      car.place(sx, sz, syaw);
      car.aiSpeed = 24;
      const anyCar = car as unknown as { rbHome?: { x: number; z: number; yaw: number }; tacRole?: string; copDropped?: boolean };
      anyCar.rbHome = { x: sx, z: sz, yaw: syaw };
      anyCar.tacRole = 'block';
      anyCar.copDropped = false;
      (this.cars as Car[]).push(car);
      cars.push(car);
    }
    // warning cones in front of the cars, merged into one mesh
    this.mkSpikeMats();
    const scene = this.scene;
    const conesRoot = new TransformNode('rbCones', scene);
    conesRoot.position.set(bx, 0.14, bz);
    conesRoot.rotation.y = acrossYaw ? Math.PI / 2 : 0;
    const coneParts: Mesh[] = [];
    for (const ox of [-2.6, 0, 2.6]) {
      const cone = MeshBuilder.CreateCylinder('rbCone', { diameterTop: 0.05, diameterBottom: 0.36, height: 0.62, tessellation: 8 }, scene);
      cone.position.set(ox, 0.31, -1.9);
      cone.material = this.rbConeMat;
      cone.isPickable = false;
      coneParts.push(cone);
    }
    const merged = Mesh.MergeMeshes(coneParts, true, true, undefined, false, true);
    if (merged) {
      merged.parent = conesRoot;
      merged.isPickable = false;
    }
    blocks.push({ cars, cones: conesRoot, x: bx, z: bz, at: this.time });
    this.rbCd = 26;
    this.toast('Roadblock ahead! Cops are boxing you in.', 'bad');
  },

  /* ------------------------------------------------------------------ */
  /* Helicopter                                                          */
  /* ------------------------------------------------------------------ */

  ensureHeli(this: any): Heli {
    if (this.heli) return this.heli as Heli;
    const scene = this.scene;
    if (!this.heliMats) {
      const hull = new StandardMaterial('heliHull', scene);
      hull.diffuseColor = new Color3(0.05, 0.07, 0.12);
      hull.specularColor = new Color3(0.5, 0.55, 0.6);
      hull.specularPower = 120;
      const white = new StandardMaterial('heliWhite', scene);
      white.diffuseColor = new Color3(0.82, 0.85, 0.9);
      white.specularColor = new Color3(0.6, 0.6, 0.65);
      white.specularPower = 90;
      const glass = new StandardMaterial('heliGlass', scene);
      glass.diffuseColor = new Color3(0.01, 0.015, 0.03);
      glass.specularColor = new Color3(0.9, 0.95, 1);
      glass.specularPower = 260;
      const dark = new StandardMaterial('heliDark', scene);
      dark.diffuseColor = new Color3(0.02, 0.02, 0.025);
      const red = new StandardMaterial('heliRed', scene);
      red.disableLighting = true;
      red.emissiveColor = new Color3(4, 0.3, 0.2);
      const blue = new StandardMaterial('heliBlue', scene);
      blue.disableLighting = true;
      blue.emissiveColor = new Color3(0.2, 0.4, 4);
      const mats: HeliMats = { hull, white, glass, dark, red, blue };
      this.heliMats = mats;
    }
    const m: HeliMats = this.heliMats;
    const root = new TransformNode('policeHeli', scene);
    const parts: Mesh[] = [];
    const part = (
      geo: Mesh,
      mat: StandardMaterial,
      x = 0,
      y = 0,
      z = 0,
      rx = 0,
      ry = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1,
    ) => {
      geo.position.set(x, y, z);
      geo.rotation.set(rx, ry, rz);
      geo.scaling.set(sx, sy, sz);
      geo.material = mat;
      geo.isPickable = false;
      parts.push(geo);
    };
    // nose points toward local +Z
    part(MeshBuilder.CreateSphere('hCabin', { diameter: 2.1, segments: 10 }, scene), m.hull, 0, 0, 0.5, 0, 0, 0, 0.95, 0.9, 1.55);
    part(MeshBuilder.CreateSphere('hNose', { diameter: 1.5, segments: 8 }, scene), m.hull, 0, -0.05, 1.75, 0, 0, 0, 0.9, 0.72, 1.15);
    part(MeshBuilder.CreateSphere('hGlass', { diameter: 1.6, segments: 8 }, scene), m.glass, 0, 0.12, 1.55, 0, 0, 0, 0.92, 0.72, 1.0);
    part(MeshBuilder.CreateBox('hCowl', { width: 1.25, height: 0.75, depth: 1.5 }, scene), m.hull, 0, 0.42, -1.05);
    part(MeshBuilder.CreateBox('hBoom', { width: 0.32, height: 0.34, depth: 4.6 }, scene), m.hull, 0, 0.38, -3.9);
    part(MeshBuilder.CreateBox('hFin', { width: 0.08, height: 1.25, depth: 0.75 }, scene), m.white, 0, 0.95, -6.05);
    part(MeshBuilder.CreateBox('hTailRotor', { width: 0.06, height: 1.05, depth: 0.14 }, scene), m.dark, 0.16, 0.95, -6.1);
    part(MeshBuilder.CreateBox('hStripe', { width: 2.01, height: 0.28, depth: 1.2 }, scene), m.white, 0, -0.12, 0.55);
    part(MeshBuilder.CreateCylinder('hMast', { diameter: 0.2, height: 0.5, tessellation: 8 }, scene), m.dark, 0, 1.05, -0.75);
    for (const sx of [-1, 1]) {
      part(MeshBuilder.CreateBox('hSkid', { width: 0.07, height: 0.07, depth: 3.1 }, scene), m.dark, sx * 0.85, -1.05, 0.3);
      for (const dz of [-0.8, 0.9]) {
        part(MeshBuilder.CreateBox('hStrut', { width: 0.06, height: 0.62, depth: 0.06 }, scene), m.dark, sx * 0.72, -0.76, 0.35 + dz, 0, 0, sx * 0.28);
      }
    }
    const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (merged) {
      merged.parent = root;
      merged.isPickable = false;
    }
    const rotor = new TransformNode('heliRotor', scene);
    rotor.parent = root;
    rotor.position.set(0, 1.36, -0.75);
    const blade1 = MeshBuilder.CreateBox('rotorBlade', { width: 11, height: 0.03, depth: 0.34 }, scene);
    blade1.parent = rotor;
    blade1.material = m.dark;
    blade1.isPickable = false;
    const blade2 = MeshBuilder.CreateBox('rotorBlade', { width: 9.6, height: 0.03, depth: 0.34 }, scene);
    blade2.parent = rotor;
    blade2.rotation.y = Math.PI / 2;
    blade2.material = m.dark;
    blade2.isPickable = false;
    const navRed = MeshBuilder.CreateSphere('heliNavRed', { diameter: 0.24, segments: 6 }, scene);
    navRed.parent = root;
    navRed.position.set(-1.12, 0.1, 0.4);
    navRed.material = m.red;
    navRed.isPickable = false;
    const navBlue = MeshBuilder.CreateSphere('heliNavBlue', { diameter: 0.24, segments: 6 }, scene);
    navBlue.parent = root;
    navBlue.position.set(1.12, 0.1, 0.4);
    navBlue.material = m.blue;
    navBlue.isPickable = false;

    // searchlight pool on the ground
    const tex = new DynamicTexture('heliSpotTex', { width: 128, height: 128 }, scene, false);
    const g = tex.getContext();
    const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    rg.addColorStop(0, 'rgba(225,240,255,0.85)');
    rg.addColorStop(0.45, 'rgba(180,215,255,0.38)');
    rg.addColorStop(1, 'rgba(140,190,255,0)');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    tex.update(false);
    tex.wrapU = 0;
    tex.wrapV = 0;
    tex.hasAlpha = true;
    const sm = new StandardMaterial('heliSpotMat', scene);
    sm.disableLighting = true;
    sm.emissiveTexture = tex;
    sm.emissiveColor = new Color3(0.55, 0.72, 1.0);
    sm.diffuseColor = new Color3(0, 0, 0);
    sm.specularColor = new Color3(0, 0, 0);
    sm.alphaMode = 1;
    sm.backFaceCulling = false;
    sm.disableDepthWrite = true;
    const spot = MeshBuilder.CreateGround('heliSpot', { width: 1, height: 1 }, scene);
    spot.material = sm;
    spot.isPickable = false;
    spot.setEnabled(false);
    root.setEnabled(false);
    const heli: Heli = { active: false, root, rotor, spot, angle: 0 };
    this.heli = heli;
    return heli;
  },

  updateHeli(this: any, dt: number) {
    const px = this.px();
    const pz = this.pz();
    const t = this.time;
    if (this.wanted >= 4) {
      const h: Heli = this.ensureHeli();
      if (!h.active) {
        h.active = true;
        h.angle = Math.atan2(pz - 0, px - 0);
        h.root.setEnabled(true);
        h.spot.setEnabled(true);
        this.toast('Police helicopter inbound!', 'bad');
      }
      h.angle += dt * 0.42;
      const r = 36;
      const cx = px + Math.cos(h.angle) * r;
      const cz = pz + Math.sin(h.angle) * r;
      const cy = 56 + Math.sin(t * 0.6) * 2.5;
      h.root.position.set(cx, cy, cz);
      h.root.rotation.y = Math.atan2(px - cx, pz - cz);
      h.root.rotation.z = -0.12;
      h.rotor.rotation.y += dt * 42;
      const blink = ((t * 3.2) % 1) < 0.5;
      this.heliMats.red.emissiveColor.set(blink ? 5 : 0.25, blink ? 0.35 : 0.02, blink ? 0.25 : 0.02);
      this.heliMats.blue.emissiveColor.set(0.25, blink ? 0.45 : 0.03, blink ? 5 : 0.25);
      const gy = this.world.groundY(px, pz);
      const ss = 11 + Math.sin(t * 2.2) * 0.8;
      h.spot.position.set(px, gy + 0.07, pz);
      h.spot.scaling.set(ss, 1, ss);
    } else if (this.heli && this.heli.active) {
      const h: Heli = this.heli;
      h.active = false;
      h.root.setEnabled(false);
      h.spot.setEnabled(false);
    }
  },

  clearPoliceTactics(this: any) {
    if (this.spikes) {
      for (const s of this.spikes as SpikeStrip[]) s.root.dispose(false, true);
      this.spikes.length = 0;
    }
    if (this.roadblocks) {
      for (const b of this.roadblocks as Roadblock[]) this.disposeRoadblock(b);
      this.roadblocks.length = 0;
    }
    if (this.heli) {
      const h: Heli = this.heli;
      h.active = false;
      h.root.setEnabled(false);
      h.spot.setEnabled(false);
    }
    this.camShake = 0;
    this.spikeCd = 2;
    this.rbCd = 4;
    this.copDropCd = 1;
    this.ramCd = 0;
    this.pursuitCops = 0;
    this.tyreFlats = 0;
  },

  /* ------------------------------------------------------------------ */
  /* Per-frame tactics driver                                            */
  /* ------------------------------------------------------------------ */

  updatePoliceTactics(this: any, dt: number) {
    if (!this.ready || !this.world) return;
    const hasTactics =
      (this.spikes && this.spikes.length > 0) ||
      (this.roadblocks && this.roadblocks.length > 0) ||
      (this.heli && this.heli.active);
    if (this.wanted === 0) {
      if (hasTactics) this.clearPoliceTactics();
      return;
    }
    const px = this.px();
    const pz = this.pz();
    const pc: Car | null = this.carObj;
    const cops = (this.cars as Car[]).filter((c) => c.role === 'police' && !c.wrecked);

    // ---- assign pursuit roles (nearest cop blocks, next ones ram)
    if (!this.tacT || this.time - this.tacT > 2.2) {
      this.tacT = this.time;
      const sorted = cops.slice().sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
      let blockers = 0;
      let rams = 0;
      for (let i = 0; i < sorted.length; i++) {
        const c = sorted[i] as unknown as { rbHome?: unknown; tacRole?: string };
        if (c.rbHome) {
          c.tacRole = 'block';
          continue;
        }
        if (this.wanted >= 2 && pc && i === blockers && blockers < 1) {
          c.tacRole = 'block';
          blockers++;
        } else if (this.wanted >= 2 && rams < 2) {
          c.tacRole = 'ram';
          rams++;
        } else {
          c.tacRole = 'chase';
        }
      }
    }
    this.pursuitCops = cops.length;

    this.updateSpikes(dt);
    this.updateRoadblocks(dt);
    this.updateHeli(dt);

    // ---- cops bail out of slow or wrecked cruisers and continue on foot
    this.copDropCd = (this.copDropCd ?? 0) - dt;
    if (this.wanted >= 2 && this.copDropCd <= 0) {
      const alive = (this.footCops as { active: boolean; dead: boolean }[]).filter((p) => p.active && !p.dead).length;
      if (alive < 5) {
        for (const c of cops) {
          const anyCar = c as unknown as { copDropped?: boolean };
          if (anyCar.copDropped) continue;
          const d = Math.hypot(c.x - px, c.z - pz);
          if (d > 26 || d < 3) continue;
          if (!c.wrecked && c.speed > 7) continue;
          const rx = Math.cos(c.yaw);
          const rz = -Math.sin(c.yaw);
          let sx = c.x + rx * (c.spec.width / 2 + 0.9);
          let sz = c.z + rz * (c.spec.width / 2 + 0.9);
          const col = this.world.collideCircle(sx, sz, 0.4);
          sx = col.x;
          sz = col.z;
          anyCar.copDropped = true;
          const n = Math.min(this.wanted >= 4 ? 2 : 1, 5 - alive);
          for (let k = 0; k < n; k++) {
            const ox = k === 1 ? -rx * (c.spec.width + 1.8) : 0;
            const oz = k === 1 ? -rz * (c.spec.width + 1.8) : 0;
            const cp = this.world.collideCircle(sx + ox, sz + oz, 0.4);
            const cop = this.peds.spawnHostile('cop', cp.x, cp.z, this.wanted >= 3);
            (this.footCops as unknown[]).push(cop);
          }
          this.copDropCd = 2.2;
          break;
        }
      }
    }

    // ---- camera shake: cop ram hits and nearby explosions
    this.ramCd = (this.ramCd ?? 0) - dt;
    if (pc && this.ramCd <= 0) {
      for (const c of cops) {
        if (Math.hypot(c.x - pc.x, c.z - pc.z) > 5.5) continue;
        const rv = Math.hypot(c.vx - pc.vx, c.vz - pc.vz);
        if (rv > 9) {
          this.camShake = Math.max(this.camShake ?? 0, Math.min(1, rv / 22));
          this.ramCd = 0.8;
          break;
        }
      }
    }
    const ex = this.fx?.counts.explosions ?? 0;
    if (this.prevExpl === undefined) this.prevExpl = ex;
    if (ex > this.prevExpl) {
      this.prevExpl = ex;
      let near = 999;
      for (const c of this.cars as Car[]) {
        if (c.wrecked && c.wreckT < 0.6) near = Math.min(near, Math.hypot(c.x - px, c.z - pz));
      }
      if (near < 40) this.camShake = Math.max(this.camShake ?? 0, Math.min(1, 1.1 - near / 40));
    }

    // ---- debug counters
    let flats = 0;
    for (const c of this.cars as Car[]) flats += (c as unknown as { flatTyres?: number }).flatTyres ?? 0;
    this.tyreFlats = flats;
  },

  /** Driving brain for roadblock cruisers: hold the line until the player is close, then join the chase. */
  roadblockHold(this: any, car: Car): CarInput | null {
    const home = (car as unknown as { rbHome?: { x: number; z: number; yaw: number } }).rbHome;
    if (!home) return null;
    const d = Math.hypot(this.px() - home.x, this.pz() - home.z);
    if (d < 34) return null;
    let steer = clamp((home.yaw - car.yaw) * -1.6, -1, 1);
    if (Math.abs(home.yaw - car.yaw) > 0.6) steer = Math.sign(home.yaw - car.yaw);
    return { throttle: car.vf > 0.5 ? -1 : 0, steer: Math.abs(car.vf) > 1.5 ? steer * 0.4 : 0, handbrake: Math.abs(car.vf) < 2.5 };
  },

  /** Extra cop driving: block the player's line, brake-check, ram and box in. Returns null to use normal pursuit. */
  policeTacticInput(this: any, car: Car, _dt: number): CarInput | null {
    const pc: Car | null = this.carObj;
    if (!pc || this.wanted < 2 || pc.wrecked) return null;
    const tac = (car as unknown as { tacRole?: string }).tacRole;
    const dx = car.x - pc.x;
    const dz = car.z - pc.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 42) return null;
    const pfx = Math.sin(pc.yaw);
    const pfz = Math.cos(pc.yaw);
    const prx = Math.cos(pc.yaw);
    const prz = -Math.sin(pc.yaw);
    const relFwd = dx * pfx + dz * pfz;
    const relSide = dx * prx + dz * prz;
    const pSpeed = pc.speed;
    if (tac === 'block' && pSpeed > 5) {
      // swing in front of the player and brake-check
      if (relFwd > 5 && relFwd < 16 && Math.abs(relSide) < 2.6) {
        const steer = clamp(-relSide * 0.3, -0.45, 0.45);
        return { throttle: car.vf > 4.5 ? -1 : 0.2, steer, handbrake: car.vf > 7 };
      }
      const leadX = pc.x + pc.vx * 0.55 + pfx * 11;
      const leadZ = pc.z + pc.vz * 0.55 + pfz * 11;
      const topSpeed = 28 + this.wanted * 1.8;
      const inp = aiDriveTo(car, leadX, leadZ, Math.min(topSpeed, pSpeed + 11), false, 2.6);
      if (dist > 10) return inp;
      return inp;
    }
    if (tac === 'ram' && dist < 36) {
      // PIT-style ram with a little lead
      const tx = pc.x + pc.vx * 0.2;
      const tz = pc.z + pc.vz * 0.2;
      const topSpeed = 30 + this.wanted * 1.8;
      const inp = aiDriveTo(car, tx, tz, Math.min(topSpeed, pSpeed + 16), false, 2.8);
      return { throttle: Math.max(0.35, inp.throttle), steer: inp.steer, handbrake: false };
    }
    return null;
  }
};

export type GamePoliceShape = typeof GamePolice;
