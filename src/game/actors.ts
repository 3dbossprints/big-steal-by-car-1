import {
  Color3,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  type ShadowGenerator,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import { angleLerp, clamp, HALF, N, P, ROAD_HALF } from './constants';
import type { Car } from './car';
import type { Physics } from './physics';
import { makeRng, type Rng } from './rng';
import type { World } from './world';

/* ------------------------------------------------------------------ */
/* Humans (player + pedestrians)                                       */
/* ------------------------------------------------------------------ */

export interface HumanStyle {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  shorts?: boolean;
}

export interface Human {
  root: Mesh;
  torso: Mesh;
  head: Mesh;
  hair: Mesh;
  armP: TransformNode;
  armN: TransformNode;
  legP: TransformNode;
  legN: TransformNode;
}

export class HumanFactory {
  private mats = new Map<string, StandardMaterial>();

  constructor(private scene: Scene, private shadow: ShadowGenerator | null) {}

  private mat(key: string, emissive = 0): StandardMaterial {
    let m = this.mats.get(key);
    if (m) return m;
    m = new StandardMaterial('hm_' + key, this.scene);
    const c = Color3.FromHexString(key);
    m.diffuseColor = c;
    m.specularColor = new Color3(0.12, 0.12, 0.14);
    if (emissive) m.emissiveColor = c.scale(emissive);
    this.mats.set(key, m);
    return m;
  }

  create(style: HumanStyle): Human {
    const s = this.scene;
    const shadow = this.shadow;
    const root = MeshBuilder.CreateBox('humanRoot', { width: 0.5, height: 1.74, depth: 0.34 }, s);
    root.isVisible = false;
    root.isPickable = false;
    const shirt = this.mat(style.shirt);
    const pants = this.mat(style.pants);
    const skin = this.mat(style.skin);
    const hair = this.mat(style.hair);
    const mk = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial, parent: TransformNode = root) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.material = m;
      b.parent = parent;
      b.isPickable = false;
      if (shadow) shadow.addShadowCaster(b, false);
      return b;
    };
    const torso = mk('torso', 0.46, 0.62, 0.27, 0, 1.2, 0, shirt);
    mk('hips', 0.4, 0.18, 0.25, 0, 0.92, 0, pants);
    const head = mk('head', 0.25, 0.27, 0.25, 0, 1.66, 0, skin);
    const hairMesh = mk('hair', 0.27, 0.11, 0.27, 0, 1.8, -0.01, hair);
    mk('fringe', 0.27, 0.08, 0.06, 0, 1.74, 0.115, hair);

    const mkLimb = (name: string, x: number, y: number, mat: StandardMaterial, tipMat: StandardMaterial, h: number, w: number, d: number) => {
      const pivot = new TransformNode(name + 'P', s);
      pivot.parent = root;
      pivot.position.set(x, y, 0);
      // limb + hand/shoe merged into one two-material mesh
      const a = MeshBuilder.CreateBox(name + 'A', { width: w, height: h, depth: d }, s);
      a.position.set(0, -h / 2, 0);
      a.material = mat;
      const b = MeshBuilder.CreateBox(name + 'B', { width: w * 0.82, height: 0.12, depth: d * (h > 0.8 ? 1.45 : 0.95) }, s);
      b.position.set(0, -(h + 0.045), h > 0.8 ? 0.045 : 0);
      b.material = tipMat;
      const merged = Mesh.MergeMeshes([a, b], true, true, undefined, false, true)!;
      merged.parent = pivot;
      merged.isPickable = false;
      if (shadow) shadow.addShadowCaster(merged, false);
      return pivot;
    };
    const shoeMat = this.mat('#16161e');
    const armP = mkLimb('armP', 0.31, 1.45, shirt, skin, 0.64, 0.155, 0.17);
    const armN = mkLimb('armN', -0.31, 1.45, shirt, skin, 0.64, 0.155, 0.17);
    const legP = mkLimb('legP', 0.12, 0.92, pants, shoeMat, 0.9, 0.19, 0.21);
    const legN = mkLimb('legN', -0.12, 0.92, pants, shoeMat, 0.9, 0.19, 0.21);
    return { root, torso, head, hair: hairMesh, armP, armN, legP, legN };
  }

  pose(h: Human, phase: number, amount: number) {
    const sw = Math.sin(phase);
    h.legP.rotation.x = sw * 0.72 * amount;
    h.legN.rotation.x = -sw * 0.72 * amount;
    h.armP.rotation.x = -sw * 0.62 * amount;
    h.armN.rotation.x = sw * 0.62 * amount;
    h.torso.position.y = 1.2 + Math.abs(Math.cos(phase)) * 0.035 * amount;
    h.head.position.y = 1.66 + Math.abs(Math.cos(phase)) * 0.03 * amount;
    h.hair.position.y = 1.8 + Math.abs(Math.cos(phase)) * 0.03 * amount;
  }
}

const SHIRTS = ['#ff4fa3', '#39d9ff', '#ffd166', '#5cff9d', '#ff7a45', '#f4f1ea', '#8f4dff', '#ff5b6e', '#2fd0b5', '#e8d9c4', '#3d6bff', '#ffb3d9'];
const PANTS = ['#20243a', '#2d2f3c', '#3b3348', '#d9d4c8', '#1c1d24', '#4a4f6a', '#5d4636'];
const SKINS = ['#f2c9a0', '#d9a173', '#a8703f', '#7a4a2a', '#f7dcc0', '#c4885a'];
const HAIRS = ['#16120f', '#3a2416', '#7a4a1d', '#d8c07a', '#2a2a2e', '#a13a5c', '#e8e4dc'];

export function randomHumanStyle(rng: Rng): HumanStyle {
  return {
    shirt: rng.pick(SHIRTS),
    pants: rng.pick(PANTS),
    skin: rng.pick(SKINS),
    hair: rng.pick(HAIRS),
    shorts: rng.chance(0.3),
  };
}

/* ------------------------------------------------------------------ */
/* Player on foot                                                      */
/* ------------------------------------------------------------------ */

export interface MoveInput {
  mx: number; // strafe, -1 left .. +1 right (camera relative)
  mz: number; // forward, -1 back .. +1 forward
  sprint: boolean;
  jump: boolean;
}

export class Player {
  human: Human;
  x = 10.4;
  z = 10.4;
  y = 0.14;
  vy = 0;
  yaw = Math.PI * 0.75;
  vx = 0;
  vz = 0;
  onGround = true;
  phase = 0;
  moveAmt = 0;
  inCar = false;
  lastHurt = -10;

  constructor(scene: Scene, factory: HumanFactory) {
    this.human = factory.create({ shirt: '#ff3d8b', pants: '#1b1d2e', skin: '#e8b58c', hair: '#1a1410' });
    // a bright jacket stripe so the player reads well at night
    const stripe = MeshBuilder.CreateBox('jacketStripe', { width: 0.47, height: 0.1, depth: 0.28 }, scene);
    stripe.parent = this.human.root;
    stripe.position.set(0, 1.32, 0);
    const m = new StandardMaterial('jacketStripe', scene);
    m.diffuseColor = new Color3(0.9, 0.95, 1);
    m.emissiveColor = new Color3(0.25, 0.45, 0.55);
    stripe.material = m;
    stripe.isPickable = false;
  }

  place(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.y = 0.14;
    this.vy = 0;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.onGround = true;
    this.inCar = false;
    this.human.root.setEnabled(true);
    this.sync();
  }

  setInCar(v: boolean) {
    this.inCar = v;
    this.human.root.setEnabled(!v);
    if (v) {
      this.vx = 0;
      this.vz = 0;
    }
  }

  sync() {
    this.human.root.position.set(this.x, this.y, this.z);
    this.human.root.rotation.y = this.yaw;
    this.human.root.rotation.x = 0;
  }

  update(dt: number, inp: MoveInput, camYaw: number, world: World, cars: Car[], factory: HumanFactory) {
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    let wx = fx * inp.mz + rx * inp.mx;
    let wz = fz * inp.mz + rz * inp.mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.01) {
      wx /= wl;
      wz /= wl;
    }
    const targetSpeed = wl > 0.01 ? (inp.sprint ? 7.4 : 4.4) : 0;
    const k = 1 - Math.exp(-(wl > 0.01 ? 13 : 16) * dt);
    this.vx += (wx * targetSpeed - this.vx) * k;
    this.vz += (wz * targetSpeed - this.vz) * k;

    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    // buildings and world edge
    const col = world.collideCircle(nx, nz, 0.36);
    if (col.hit) {
      nx = col.x;
      nz = col.z;
    }
    // cars (oriented boxes)
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const dx = nx - c.x;
      const dz = nz - c.z;
      if (Math.abs(dx) > 4.5 || Math.abs(dz) > 4.5) continue;
      const cfx = Math.sin(c.yaw);
      const cfz = Math.cos(c.yaw);
      const crx = Math.cos(c.yaw);
      const crz = -Math.sin(c.yaw);
      const lx = dx * crx + dz * crz;
      const lz = dx * cfx + dz * cfz;
      const hw = c.spec.width / 2 + 0.3;
      const hl = c.spec.length / 2 + 0.3;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const px = hw - Math.abs(lx);
        const pz = hl - Math.abs(lz);
        if (px < pz) {
          const s = Math.sign(lx) || 1;
          nx += crx * px * s;
          nz += crz * px * s;
        } else {
          const s = Math.sign(lz) || 1;
          nx += cfx * pz * s;
          nz += cfz * pz * s;
        }
      }
    }
    this.x = nx;
    this.z = nz;
    const speed = Math.hypot(this.vx, this.vz);
    if (speed > 0.2) {
      const targetYaw = Math.atan2(this.vx, this.vz);
      this.yaw = angleLerp(this.yaw, targetYaw, 1 - Math.exp(-15 * dt));
    }
    // vertical
    const g = world.groundY(this.x, this.z);
    if (inp.jump && this.onGround) {
      this.vy = 7.4;
      this.onGround = false;
    }
    this.y += this.vy * dt;
    this.vy -= 25 * dt;
    if (this.y <= g) {
      this.y = g;
      this.vy = 0;
      this.onGround = true;
    } else if (this.onGround && this.y < g + 0.2) {
      this.y = g;
      this.vy = 0;
    } else {
      this.onGround = false;
    }
    this.phase += dt * (2.2 + speed * 1.35);
    const amt = clamp(speed / 7.2 + (speed > 0.4 ? 0.22 : 0), 0, 1);
    this.moveAmt += (amt - this.moveAmt) * Math.min(1, 10 * dt);
    factory.pose(this.human, this.phase, this.moveAmt);
    this.sync();
  }
}

/* ------------------------------------------------------------------ */
/* Pedestrians                                                         */
/* ------------------------------------------------------------------ */

export type PedState = 'walk' | 'idle' | 'flee' | 'down';

export interface Ped {
  id: number;
  human: Human;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: PedState;
  timer: number;
  corner: number;
  target: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  fleeX: number;
  fleeZ: number;
  agg: PhysicsAggregate | null;
  downVx: number;
  downVz: number;
  fallSpin: number;
  active: boolean;
}

function cornerPos(bx: number, bz: number, c: number): [number, number] {
  const x0 = bx * P - HALF;
  const z0 = bz * P - HALF;
  const a = x0 + ROAD_HALF + 2;
  const b = x0 + P - ROAD_HALF - 2;
  const a2 = z0 + ROAD_HALF + 2;
  const b2 = z0 + P - ROAD_HALF - 2;
  switch (c & 3) {
    case 0:
      return [a, a2];
    case 1:
      return [b, a2];
    case 2:
      return [b, b2];
    default:
      return [a, b2];
  }
}

export class PedSystem {
  peds: Ped[] = [];
  private rng: Rng;
  private physics: Physics;
  private factory: HumanFactory;
  private scene: Scene;
  private world: World;

  constructor(scene: Scene, factory: HumanFactory, physics: Physics, world: World, count: number) {
    this.scene = scene;
    this.factory = factory;
    this.physics = physics;
    this.world = world;
    this.rng = makeRng(880022);
    for (let i = 0; i < count; i++) {
      const style = randomHumanStyle(this.rng);
      const human = factory.create(style);
      const ped: Ped = {
        id: i,
        human,
        x: 0,
        y: 0.14,
        z: 0,
        yaw: 0,
        state: 'walk',
        timer: 0,
        corner: 0,
        target: 1,
        dir: 1,
        speed: this.rng.range(1.15, 1.9),
        phase: this.rng.range(0, 6),
        fleeX: 0,
        fleeZ: 0,
        agg: null,
        downVx: 0,
        downVz: 0,
        fallSpin: 0,
        active: true,
      };
      this.peds.push(ped);
      this.placeOnRing(ped, 0, 0, 20, 150);
    }
  }

  private placeOnRing(ped: Ped, px: number, pz: number, minD: number, maxD: number) {
    for (let tries = 0; tries < 30; tries++) {
      const bx = this.rng.int(0, N - 1);
      const bz = this.rng.int(0, N - 1);
      const midX = bx * P - HALF + P / 2;
      const midZ = bz * P - HALF + P / 2;
      const d = Math.hypot(midX - px, midZ - pz);
      if (d < minD || d > maxD) continue;
      const c = this.rng.int(0, 3);
      const dir: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
      const target = (c + dir + 4) % 4;
      const [ax, az] = cornerPos(bx, bz, c);
      const [bx2, bz2] = cornerPos(bx, bz, target);
      const t = this.rng.next();
      ped.x = ax + (bx2 - ax) * t;
      ped.z = az + (bz2 - az) * t;
      ped.y = 0.14;
      ped.corner = c;
      ped.target = target;
      ped.dir = dir;
      ped.state = 'walk';
      ped.timer = 0;
      ped.yaw = Math.atan2(bx2 - ax, bz2 - az);
      ped.speed = this.rng.range(1.15, 1.9);
      ped.phase = this.rng.range(0, 6);
      if (ped.agg) {
        this.physics.disposeAgg(ped.agg);
        ped.agg = null;
      }
      ped.human.root.rotationQuaternion = null;
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.setEnabled(true);
      return;
    }
    const [ax, az] = cornerPos(3, 3, 0);
    ped.x = ax + 8;
    ped.z = az;
    ped.state = 'walk';
  }

  /** Knock a pedestrian down. vx/vz = hit velocity of the car. */
  knockdown(ped: Ped, vx: number, vz: number) {
    if (ped.state === 'down' || !ped.active) return;
    ped.state = 'down';
    ped.timer = 0;
    ped.fallSpin = 0;
    ped.downVx = vx * 0.85;
    ped.downVz = vz * 0.85;
    if (this.physics.ready) {
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.position.set(ped.x, ped.y + 0.88, ped.z);
      const agg = this.physics.addBox(this.scene, ped.human.root, 55, PhysicsShapeType.BOX, 0.6, 0.05);
      if (agg) {
        ped.agg = agg;
        this.physics.impulse(agg, ped.downVx * 55, 55 * 2.6, ped.downVz * 55, 0, 0.3, 0);
        this.physics.angularImpulse(agg, ped.downVz * 22, (Math.random() - 0.5) * 20, -ped.downVx * 22);
        return;
      }
    }
    // fallback: simple scripted tumble (no physics engine)
    ped.fallSpin = 0;
  }

  scare(ped: Ped, fromX: number, fromZ: number) {
    if (ped.state === 'walk' || ped.state === 'idle') {
      const dx = ped.x - fromX;
      const dz = ped.z - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      ped.state = 'flee';
      ped.timer = 3.2 + Math.random() * 2;
      ped.fleeX = dx / d;
      ped.fleeZ = dz / d;
    }
  }

  update(dt: number, playerX: number, playerZ: number, carSpeedNear: { x: number; z: number; vx: number; vz: number; speed: number } | null) {
    const rng = this.rng;
    for (const ped of this.peds) {
      if (!ped.active) continue;
      if (ped.state === 'down') {
        ped.timer += dt;
        if (ped.agg) {
          // Havok drives the body
        } else {
          ped.fallSpin = Math.min(1, ped.fallSpin + dt * 4);
          ped.human.root.rotation.x = -Math.PI / 2 * ped.fallSpin;
          ped.x += ped.downVx * dt;
          ped.z += ped.downVz * dt;
          ped.downVx *= Math.exp(-3 * dt);
          ped.downVz *= Math.exp(-3 * dt);
          ped.human.root.position.set(ped.x, 0.2 + 0.25 * ped.fallSpin, ped.z);
        }
        if (ped.timer > 4.5) {
          // fade out and respawn somewhere else
          if (ped.agg) {
            this.physics.disposeAgg(ped.agg);
            ped.agg = null;
          }
          ped.human.root.rotationQuaternion = null;
          ped.human.root.rotation.set(0, 0, 0);
          ped.human.root.position.set(0, -50, 0);
          this.placeOnRing(ped, playerX, playerZ, 45, 160);
        }
        continue;
      }
      if (ped.state === 'flee') {
        ped.timer -= dt;
        let nx = ped.x + ped.fleeX * 4.9 * dt;
        let nz = ped.z + ped.fleeZ * 4.9 * dt;
        const col = this.world.collideCircle(nx, nz, 0.36);
        if (col.hit) {
          // slide along the wall
          nx = col.x;
          nz = col.z;
          ped.fleeX += -col.nz * 0.02;
          ped.fleeZ += col.nx * 0.02;
          const l = Math.hypot(ped.fleeX, ped.fleeZ) || 1;
          ped.fleeX /= l;
          ped.fleeZ /= l;
        }
        ped.x = nx;
        ped.z = nz;
        ped.yaw = Math.atan2(ped.fleeX, ped.fleeZ);
        ped.phase += dt * 13;
        this.factory.pose(ped.human, ped.phase, 1);
        ped.human.root.position.set(ped.x, 0.14, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (ped.timer <= 0) {
          this.placeOnRing(ped, playerX, playerZ, 25, 120);
        }
        // scared again by a fast car
        if (carSpeedNear && carSpeedNear.speed > 9) {
          const d = Math.hypot(ped.x - carSpeedNear.x, ped.z - carSpeedNear.z);
          if (d < 11) {
            ped.fleeX = (ped.x - carSpeedNear.x) / (d || 1);
            ped.fleeZ = (ped.z - carSpeedNear.z) / (d || 1);
          }
        }
        continue;
      }
      // walking the sidewalk ring
      if (ped.state === 'idle') {
        ped.timer -= dt;
        this.factory.pose(ped.human, ped.phase, 0.05);
        if (ped.timer <= 0) {
          ped.state = 'walk';
          ped.corner = ped.target;
          ped.target = (ped.corner + ped.dir + 4) % 4;
        }
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        continue;
      }
      // find the block from the ped's position
      const bx = clamp(Math.floor((ped.x + HALF) / P), 0, N - 1);
      const bz = clamp(Math.floor((ped.z + HALF) / P), 0, N - 1);
      const [tx, tz] = cornerPos(bx, bz, ped.target);
      const dx = tx - ped.x;
      const dz = tz - ped.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        ped.x = tx;
        ped.z = tz;
        ped.corner = ped.target;
        if (rng.chance(0.16)) {
          ped.state = 'idle';
          ped.timer = rng.range(1.2, 3.5);
          continue;
        }
        if (rng.chance(0.12)) ped.dir = ped.dir === 1 ? -1 : 1;
        ped.target = (ped.corner + ped.dir + 4) % 4;
        const [nx, nz] = cornerPos(bx, bz, ped.target);
        ped.yaw = Math.atan2(nx - ped.x, nz - ped.z);
      } else {
        const step = Math.min(d, ped.speed * dt);
        ped.x += (dx / d) * step;
        ped.z += (dz / d) * step;
        ped.yaw = angleLerp(ped.yaw, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
      }
      ped.phase += dt * (2.4 + ped.speed * 2.4);
      this.factory.pose(ped.human, ped.phase, 0.8);
      ped.human.root.position.set(ped.x, ped.y, ped.z);
      ped.human.root.rotation.y = ped.yaw;
      // recycle far away peds
      const pd = Math.hypot(ped.x - playerX, ped.z - playerZ);
      if (pd > 230) this.placeOnRing(ped, playerX, playerZ, 55, 160);
      else if (pd < 5 && carSpeedNear && carSpeedNear.speed > 8) {
        this.scare(ped, carSpeedNear.x, carSpeedNear.z);
      }
    }
  }
}
