import * as THREE from 'three';
import type { ModelCarVisual } from './carModels';
import {
  Color3,
  CubeTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  type ShadowGenerator,
} from './needle';
import { CAR_NAMES, clamp } from './constants';
import { createCarDetailTexture } from './skins';
import { buildModelCarVisual, type ModelWheel } from './carModels';

export type CarKind = 'sedan' | 'sports' | 'suv' | 'van' | 'courier' | 'taxi' | 'police' | 'gt' | 'exotic' | 'bus' | 'lorry';

export interface CarSpec {
  kind: CarKind;
  name: string;
  length: number;
  width: number;
  wheelBase: number;
  wheelRadius: number;
  maxSpeed: number; // m/s
  accel: number; // m/s^2
  brake: number;
  grip: number;
  steerMax: number;
  /** How quickly steering authority drops with speed (bigger = calmer at speed). */
  steerFalloff: number;
  /** How fast the front wheels turn toward the input (rad/s). */
  steerRate: number;
  /** Lateral grip left on the rear while the handbrake is pulled (lower = longer drift). */
  handbrakeGrip: number;
  /** Extra yaw authority while the handbrake is pulled. */
  driftYaw: number;
  /** Body roll per unit of lateral acceleration. */
  rollGain: number;
  health: number;
  mass: number;
}

/** Pass 11: handling retuned by class toward the benchmark feel - heavier cars brake and turn more
 * slowly and lean more, light cars answer quicker. Values are metres, m/s, m/s^2 and radians. */
export const CAR_SPECS: Record<CarKind, CarSpec> = {
  sedan: { kind: 'sedan', name: CAR_NAMES.sedan, length: 4.6, width: 1.9, wheelBase: 2.8, wheelRadius: 0.36, maxSpeed: 36, accel: 9.2, brake: 28, grip: 8.6, steerMax: 0.6, steerFalloff: 0.048, steerRate: 4.4, handbrakeGrip: 1.05, driftYaw: 1.5, rollGain: 0.0058, health: 100, mass: 1.25 },
  sports: { kind: 'sports', name: CAR_NAMES.sports, length: 4.5, width: 2.0, wheelBase: 2.7, wheelRadius: 0.37, maxSpeed: 47, accel: 13.6, brake: 33, grip: 9.5, steerMax: 0.58, steerFalloff: 0.038, steerRate: 5.6, handbrakeGrip: 0.9, driftYaw: 1.8, rollGain: 0.0042, health: 95, mass: 1.12 },
  suv: { kind: 'suv', name: CAR_NAMES.suv, length: 4.85, width: 1.98, wheelBase: 2.9, wheelRadius: 0.39, maxSpeed: 39, accel: 10.6, brake: 27, grip: 8.5, steerMax: 0.58, steerFalloff: 0.058, steerRate: 3.9, handbrakeGrip: 1.18, driftYaw: 1.3, rollGain: 0.0078, health: 135, mass: 1.62 },
  van: { kind: 'van', name: CAR_NAMES.van, length: 5.3, width: 2.15, wheelBase: 3.3, wheelRadius: 0.42, maxSpeed: 28.5, accel: 6.8, brake: 23, grip: 7.3, steerMax: 0.56, steerFalloff: 0.068, steerRate: 3.3, handbrakeGrip: 1.3, driftYaw: 1.2, rollGain: 0.0092, health: 155, mass: 1.95 },
  courier: { kind: 'courier', name: CAR_NAMES.courier, length: 4.95, width: 2.05, wheelBase: 3.05, wheelRadius: 0.4, maxSpeed: 37, accel: 11.2, brake: 29, grip: 8.7, steerMax: 0.6, steerFalloff: 0.045, steerRate: 4.9, handbrakeGrip: 1.1, driftYaw: 1.45, rollGain: 0.0068, health: 125, mass: 1.55 },
  taxi: { kind: 'taxi', name: CAR_NAMES.taxi, length: 4.6, width: 1.9, wheelBase: 2.8, wheelRadius: 0.36, maxSpeed: 35, accel: 8.8, brake: 30, grip: 8.6, steerMax: 0.66, steerFalloff: 0.046, steerRate: 5.2, handbrakeGrip: 1.05, driftYaw: 1.55, rollGain: 0.0056, health: 105, mass: 1.28 },
  police: { kind: 'police', name: CAR_NAMES.police, length: 4.85, width: 1.98, wheelBase: 2.95, wheelRadius: 0.39, maxSpeed: 43.5, accel: 13.4, brake: 34, grip: 9.3, steerMax: 0.62, steerFalloff: 0.041, steerRate: 5.4, handbrakeGrip: 1.0, driftYaw: 1.6, rollGain: 0.005, health: 145, mass: 1.55 },
  gt: { kind: 'gt', name: CAR_NAMES.gt, length: 4.6, width: 2.08, wheelBase: 2.75, wheelRadius: 0.38, maxSpeed: 50, accel: 15.6, brake: 36, grip: 9.9, steerMax: 0.58, steerFalloff: 0.036, steerRate: 6.2, handbrakeGrip: 0.86, driftYaw: 1.85, rollGain: 0.0038, health: 100, mass: 1.15 },
  exotic: { kind: 'exotic', name: CAR_NAMES.exotic, length: 4.7, width: 2.12, wheelBase: 2.78, wheelRadius: 0.38, maxSpeed: 54, accel: 17.2, brake: 38, grip: 10.2, steerMax: 0.56, steerFalloff: 0.032, steerRate: 6.6, handbrakeGrip: 0.82, driftYaw: 1.95, rollGain: 0.0034, health: 95, mass: 1.18 },
  bus: { kind: 'bus', name: CAR_NAMES.bus, length: 10.2, width: 2.55, wheelBase: 5.6, wheelRadius: 0.5, maxSpeed: 21, accel: 4.6, brake: 17, grip: 7.0, steerMax: 0.48, steerFalloff: 0.095, steerRate: 2.4, handbrakeGrip: 1.3, driftYaw: 1.0, rollGain: 0.0105, health: 270, mass: 4.6 },
  lorry: { kind: 'lorry', name: CAR_NAMES.lorry, length: 8.6, width: 2.45, wheelBase: 4.8, wheelRadius: 0.48, maxSpeed: 23, accel: 5.4, brake: 19, grip: 6.9, steerMax: 0.5, steerFalloff: 0.09, steerRate: 2.6, handbrakeGrip: 1.3, driftYaw: 1.0, rollGain: 0.0098, health: 250, mass: 4.2 },
};

/** Mostly real-world paint tones with a few bright show colours. */
export const PAINT_COLORS = ['#d9dde3', '#1b1e25', '#8a9099', '#243a5e', '#7a1f24', '#e9e5da', '#39463a', '#1f6f78', '#c9a227', '#4b2a6b', '#ff4fa3', '#ff7a45', '#b8bcc8', '#2fd0b5'];

export type CarRole = 'traffic' | 'parked' | 'police' | 'player' | 'mission' | 'rival';

export interface CarInput {
  throttle: number; // -1..1
  steer: number; // -1 left .. +1 right
  handbrake: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export const NO_INPUT: CarInput = { throttle: 0, steer: 0, handbrake: false };

export class Car {
  id: number;
  spec: CarSpec;
  root: TransformNode;
  body: TransformNode;
  wheels: { pivot: TransformNode; mesh: Mesh }[] = [];
  gltfWheels: ModelWheel[] = [];
  frontPivots: TransformNode[] = [];
  tailMat: StandardMaterial;
  lightbar: { red: Mesh; blue: Mesh } | null = null;
  beams: Mesh[] = [];
  color: string;
  role: CarRole;

  x = 0;
  z = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  vf = 0;
  vl = 0;
  steer = 0;
  yawRate = 0;
  health: number;
  maxHealth: number;
  occupied = false;
  wrecked = false;
  wreckT = 0;
  lastHit = -10;
  /** physics visual state */
  roll = 0;
  pitch = 0;
  /** suspension bounce (up/down) driven by weight transfer */
  heave = 0;
  heaveV = 0;
  /** 0..1 smoothed slip amount for audio (tyre squeal) */
  slipK = 0;
  /** current forward gear index for engine audio */
  gear = 0;
  /** Tyre state: 0 = good, 1 = flat. Order: front-left, front-right, rear-left, rear-right. */
  tyres: number[] = [0, 0, 0, 0];
  /** True while the brakes are applied (lights up the tail lamps). */
  braking = false;
  /** True when the headlight ground beams were switched on by the game (player car). */
  beamOn = false;
  /** Shared amber lamp bus (indicator blink) given by the factory. */
  amberBus: { mat: StandardMaterial; until: number } | null = null;
  private wheelT = 0;

  // AI state
  /** London traffic route state (pass 7). */
  _lon: { ci: number; dir: 1 | -1; s: number; lane: number; slow: number } | null = null;
  ai: 'none' | 'traffic' | 'police' | 'rival' = 'none';
  nodeI = 0;
  nodeJ = 0;
  nextI = 0;
  nextJ = 0;
  aiTarget: { x: number; z: number } | null = null;
  aiSpeed = 12;
  /** Pass 11: traffic driver personality - target speed multiplier (steady 1.0, brisk 1.12, slow 0.86). */
  aiPace = 1;
  aiStuck = 0;
  aiReversed = 0;
  aiHorn = 0;
  aiTurn = 0;
  /** Pass 10: A* detour waypoints around a wreck, roadblock or stopped car. */
  aiDetour: { x: number; z: number }[] | null = null;
  aiDetourI = 0;
  aiDetourT = 0;
  aiBlockedT = 0;
  /** Route of the current detour for the debug view. */
  aiDetourFor: 'wreck' | 'roadblock' | 'car' | null = null;
  /** Outer ring-road traffic state (one-way clockwise loop). */
  ring = false;
  ringT = 0;
  ringLane = 7;
  /** Set while a car drives a connector ramp toward the ring: 0=N, 1=E, 2=S, 3=W. */
  rampSide = -1;
  /** Seconds a ramp car has waited for a gap (it forces a merge after a few seconds). */
  rampWait = 0;
  /** 0..1 visual damage state (dents, cracked glass) and variant bits. */
  damageK = 0;
  variant = 0;
  visual: ModelCarVisual | null = null;
  private dmgShown = -1;

  // identity
  isPlayer = false;
  marker: Mesh | null = null;

  constructor(id: number, spec: CarSpec, color: string, role: CarRole, root: TransformNode, body: TransformNode, wheels: { pivot: TransformNode; mesh: Mesh }[], tailMat: StandardMaterial) {
    this.id = id;
    this.spec = spec;
    this.color = color;
    this.role = role;
    this.root = root;
    this.body = body;
    this.wheels = wheels;
    this.frontPivots = wheels.length >= 2 ? [wheels[0].pivot, wheels[1].pivot] : [];
    this.tailMat = tailMat;
    this.health = spec.health;
    this.maxHealth = spec.health;
  }

  get radius(): number {
    return this.spec.width * 0.6;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  /** Number of flat tyres (0..4). */
  get flatTyres(): number {
    return (this.tyres[0] ? 1 : 0) + (this.tyres[1] ? 1 : 0) + (this.tyres[2] ? 1 : 0) + (this.tyres[3] ? 1 : 0);
  }

  /** Spike strip hit: flatten up to n good tyres. Returns how many were flattened. */
  punctureTyres(n = 1): number {
    let done = 0;
    for (let i = 0; i < 4 && done < n; i++) {
      if (!this.tyres[i]) {
        this.tyres[i] = 1;
        done++;
      }
    }
    return done;
  }

  place(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.vf = 0;
    this.vl = 0;
    this.steer = 0;
    this.yawRate = 0;
    this.wrecked = false;
    this.wreckT = 0;
    this.health = this.maxHealth;
    this.tyres[0] = 0;
    this.tyres[1] = 0;
    this.tyres[2] = 0;
    this.tyres[3] = 0;
    this.braking = false;
    this.beamOn = false;
    this.root.setEnabled(true);
    this.sync(0);
  }

  /** `night` is 0..1: drives the headlight beams and lamp brightness for every car. */
  sync(dt: number, night = 0) {
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.yaw;
    // damage lean: a badly hit car sits lower and slightly askew
    const dmg = clamp01(1 - this.health / Math.max(1, this.maxHealth));
    this.damageK += (dmg - this.damageK) * Math.min(1, dt * 6);
    const k = this.damageK;
    this.body.rotation.z = this.roll + (this.wrecked ? 0.05 : k * 0.05 * (this.id % 2 ? 1 : -1));
    this.body.rotation.x = this.pitch + k * 0.025;
    this.body.position.y = -0.035 * k + this.heave;
    // cracked windows appear at heavy damage
    if (this.visual) {
      const show = this.wrecked || k > 0.42;
      if (this.dmgShown !== (show ? 1 : 0)) {
        this.dmgShown = show ? 1 : 0;
        for (const c of this.visual.cracks) c.visible = show;
      }
    }
    this.wheelT += dt;
    const wr = this.spec.wheelRadius;
    const spin = (this.vf / wr) * dt;
    for (let i = 0; i < this.wheels.length; i++) {
      const w = this.wheels[i];
      const flat = this.tyres[i] === 1;
      if (!flat) w.mesh.rotation.x += spin;
      // a flat tyre sits lower and wobbles
      w.pivot.position.y = wr - (flat ? 0.055 : 0) + (flat ? Math.sin(this.wheelT * 23 + i * 1.7) * 0.008 : 0);
    }
    for (let i = 0; i < this.frontPivots.length; i++) {
      const flat = this.tyres[i] === 1;
      this.frontPivots[i].rotation.y = this.steer * 0.9 * (flat ? 0.6 : 1);
    }
    for (const gw of this.gltfWheels) {
      gw.wheel.rotation.x += spin;
      if (gw.front) gw.pivot.rotation.y = this.steer * 0.9;
    }
    // lamp states: tail (red), brake (bright red), reverse (white), wrecked (off)
    if (this.wrecked) this.tailMat.emissiveColor.set(0.08, 0.012, 0.01);
    else if (this.vf < -0.5) this.tailMat.emissiveColor.set(5.0, 4.8, 4.4);
    else if (this.braking) this.tailMat.emissiveColor.set(5.0, 0.42, 0.3);
    else this.tailMat.emissiveColor.set(1.7 + night * 1.1, 0.1, 0.08);
    // headlight ground beams: on for every car at night once the game passes night
    const beamsOn = !this.wrecked && (night > 0.35 || this.beamOn);
    for (const b of this.beams) b.setEnabled(beamsOn);
    // amber indicators blink while the player (or a cop) is turning hard
    const bus = this.amberBus;
    if (bus) {
      const now = performance.now();
      if (!this.wrecked && Math.abs(this.steer) > 0.35 && Math.abs(this.vf) > 0.8 && (this.isPlayer || this.role === 'police')) bus.until = now + 160;
      if (now < bus.until && now % 520 < 260) bus.mat.emissiveColor.set(2.8, 1.05, 0.12);
      else bus.mat.emissiveColor.set(0.75 + night * 0.75, 0.3 + night * 0.28, 0.05);
    }
  }

  dispose() {
    this.root.dispose(false, true);
  }

  get forward(): [number, number] {
    return [Math.sin(this.yaw), Math.cos(this.yaw)];
  }

  get right(): [number, number] {
    return [Math.cos(this.yaw), -Math.sin(this.yaw)];
  }
}

/* ------------------------------------------------------------------ */
/* Sculpted body geometry helpers                                      */
/* ------------------------------------------------------------------ */

/** One slice of the lower body shell. z is along the car (+z = nose), widths are half-widths. */
interface Section {
  z: number;
  yB: number; // underbody / rocker height
  yS: number; // shoulder (widest point) height
  yT: number; // top surface height (hood / beltline / deck)
  wB: number; // half width at the bottom
  wS: number; // half width at the shoulder
  wT: number; // half width at the top
}

interface GlassStation {
  z: number;
  yBase: number;
  yRoof: number;
  wBase: number;
  wRoof: number;
}

interface RoofStation {
  z: number;
  yB: number;
  yT: number;
  w: number;
}

interface Shape {
  L: number;
  W: number;
  wr: number;
  sections: Section[];
  glass: GlassStation[];
  roof: RoofStation[];
}

type HalfRing = [number, number][];

function bodyRing(s: Section): HalfRing {
  const { yB, yS, yT, wB, wS, wT } = s;
  return [
    [wB * 0.6, yB],
    [wB, yB + (yS - yB) * 0.07],
    [wB + (wS - wB) * 0.62, yB + (yS - yB) * 0.36],
    [wS, yB + (yS - yB) * 0.76],
    [wS + (wT - wS) * 0.5, yS],
    [wT, yS + (yT - yS) * 0.8],
    [wT * 0.9, yT],
    [0, yT + 0.012],
  ];
}

function glassRing(s: GlassStation): HalfRing {
  const { yBase, yRoof, wBase, wRoof } = s;
  const h = Math.max(0.02, yRoof - yBase);
  return [
    [wBase, yBase],
    [wBase + (wRoof - wBase) * 0.55, yBase + h * 0.55],
    [wRoof + 0.015, yRoof - Math.min(0.07, h * 0.3)],
    [wRoof * 0.68, yRoof],
    [0, yRoof + 0.015],
  ];
}

function roofRing(w: number, yB: number, yT: number): HalfRing {
  return [
    [w, yB],
    [w, yT - 0.035],
    [w * 0.8, yT],
    [0, yT + 0.01],
  ];
}

/**
 * Loft a series of cross-section rings (ordered front to back) into one smooth shell.
 * UV: u runs around the ring, v runs up the height so the paint dust layer stays low on the car.
 */
function loftGeometry(rings: { z: number; ring: HalfRing }[], capFront: boolean, capBack: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of rings) {
    for (const p of r.ring) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
  }
  const hRange = Math.max(0.001, maxY - minY);
  const fullRings: HalfRing[] = [];
  let rn = 0;
  for (const r of rings) {
    const full: HalfRing = [];
    for (let i = 0; i < r.ring.length; i++) full.push([r.ring[i][0], r.ring[i][1]]);
    for (let i = r.ring.length - 2; i >= 0; i--) full.push([-r.ring[i][0], r.ring[i][1]]);
    fullRings.push(full);
    rn = full.length;
  }
  for (let k = 0; k < rings.length; k++) {
    const full = fullRings[k];
    for (let i = 0; i < full.length; i++) {
      pos.push(full[i][0], full[i][1], rings[k].z);
      uv.push(i / Math.max(1, rn - 1), (full[i][1] - minY) / hRange);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < rn - 1; i++) {
      const a = k * rn + i;
      const b = k * rn + i + 1;
      const c = (k + 1) * rn + i;
      const d = (k + 1) * rn + i + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const addCap = (k: number, front: boolean) => {
    const full = fullRings[k];
    const cz = rings[k].z;
    let cx = 0;
    let cy = 0;
    for (const p of full) {
      cx += p[0];
      cy += p[1];
    }
    cx /= full.length;
    cy /= full.length;
    const ci = pos.length / 3;
    pos.push(cx, cy, cz);
    uv.push(0.5, (cy - minY) / hRange);
    const base = k * rn;
    for (let i = 0; i < rn - 1; i++) {
      if (front) idx.push(ci, base + i, base + i + 1);
      else idx.push(ci, base + i + 1, base + i);
    }
  };
  if (capFront) addCap(0, true);
  if (capBack) addCap(rings.length - 1, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Box with rounded corners and edges (bumpers, mirror caps, light housings). */
function roundedBoxGeometry(w: number, h: number, d: number, r: number, seg = 2): THREE.BufferGeometry {
  const rad = Math.max(0.002, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = w / 2 - rad;
  const hh = h / 2 - rad;
  const hd = d / 2 - rad;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
    v.sub(c);
    const len = v.length();
    if (len > 1e-6) v.multiplyScalar(rad / len);
    v.add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Flat quad from four corners (in perimeter order). `hint` is the outward direction. */
function quadGeometry(pts: [number, number, number][], hint: [number, number, number]): THREE.BufferGeometry {
  const [a, b, c, d] = pts;
  const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const n = ab.clone().cross(ac);
  let order = [a, b, c, d];
  if (n.x * hint[0] + n.y * hint[1] + n.z * hint[2] < 0) order = [a, d, c, b];
  const pos: number[] = [];
  for (const p of order) pos.push(p[0], p[1], p[2]);
  const uv = [0, 0, 1, 0, 1, 1, 0, 1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/* Car shapes (dimensions in metres for the base size in L / W)        */
/* ------------------------------------------------------------------ */

const SALOON_SHAPE: Shape = {
  L: 4.6,
  W: 1.9,
  wr: 0.36,
  sections: [
    { z: 2.30, yB: 0.3, yS: 0.56, yT: 0.72, wB: 0.6, wS: 0.78, wT: 0.64 },
    { z: 2.18, yB: 0.22, yS: 0.62, yT: 0.8, wB: 0.8, wS: 0.9, wT: 0.78 },
    { z: 1.72, yB: 0.19, yS: 0.7, yT: 0.86, wB: 0.88, wS: 0.95, wT: 0.83 },
    { z: 1.1, yB: 0.18, yS: 0.76, yT: 0.9, wB: 0.9, wS: 0.95, wT: 0.85 },
    { z: 0.4, yB: 0.18, yS: 0.8, yT: 0.92, wB: 0.9, wS: 0.95, wT: 0.86 },
    { z: -0.5, yB: 0.18, yS: 0.82, yT: 0.93, wB: 0.9, wS: 0.95, wT: 0.86 },
    { z: -1.35, yB: 0.19, yS: 0.84, yT: 0.94, wB: 0.89, wS: 0.94, wT: 0.84 },
    { z: -1.95, yB: 0.23, yS: 0.82, yT: 0.92, wB: 0.82, wS: 0.9, wT: 0.79 },
    { z: -2.2, yB: 0.28, yS: 0.7, yT: 0.86, wB: 0.68, wS: 0.82, wT: 0.7 },
    { z: -2.3, yB: 0.34, yS: 0.58, yT: 0.74, wB: 0.58, wS: 0.72, wT: 0.6 },
  ],
  glass: [
    { z: 0.98, yBase: 0.88, yRoof: 0.955, wBase: 0.83, wRoof: 0.77 },
    { z: 0.33, yBase: 0.9, yRoof: 1.44, wBase: 0.86, wRoof: 0.68 },
    { z: -0.25, yBase: 0.91, yRoof: 1.46, wBase: 0.86, wRoof: 0.69 },
    { z: -0.86, yBase: 0.92, yRoof: 1.43, wBase: 0.85, wRoof: 0.66 },
    { z: -1.38, yBase: 0.93, yRoof: 1.0, wBase: 0.82, wRoof: 0.75 },
  ],
  roof: [
    { z: 0.31, yB: 1.41, yT: 1.475, w: 0.705 },
    { z: -0.25, yB: 1.435, yT: 1.505, w: 0.715 },
    { z: -0.88, yB: 1.405, yT: 1.47, w: 0.685 },
  ],
};

const COUPE_SHAPE: Shape = {
  L: 4.5,
  W: 2.0,
  wr: 0.37,
  sections: [
    { z: 2.25, yB: 0.26, yS: 0.52, yT: 0.66, wB: 0.66, wS: 0.84, wT: 0.68 },
    { z: 2.12, yB: 0.19, yS: 0.58, yT: 0.74, wB: 0.86, wS: 0.95, wT: 0.8 },
    { z: 1.68, yB: 0.15, yS: 0.64, yT: 0.8, wB: 0.95, wS: 1.0, wT: 0.86 },
    { z: 1.05, yB: 0.15, yS: 0.7, yT: 0.82, wB: 0.96, wS: 1.0, wT: 0.87 },
    { z: 0.3, yB: 0.15, yS: 0.74, yT: 0.84, wB: 0.96, wS: 1.0, wT: 0.88 },
    { z: -0.55, yB: 0.15, yS: 0.76, yT: 0.85, wB: 0.96, wS: 1.0, wT: 0.88 },
    { z: -1.3, yB: 0.16, yS: 0.78, yT: 0.86, wB: 0.96, wS: 1.0, wT: 0.86 },
    { z: -1.92, yB: 0.2, yS: 0.78, yT: 0.85, wB: 0.88, wS: 0.96, wT: 0.8 },
    { z: -2.18, yB: 0.25, yS: 0.68, yT: 0.8, wB: 0.72, wS: 0.86, wT: 0.7 },
    { z: -2.25, yB: 0.3, yS: 0.56, yT: 0.7, wB: 0.62, wS: 0.76, wT: 0.6 },
  ],
  glass: [
    { z: 0.98, yBase: 0.82, yRoof: 0.875, wBase: 0.84, wRoof: 0.8 },
    { z: 0.28, yBase: 0.84, yRoof: 1.25, wBase: 0.88, wRoof: 0.66 },
    { z: -0.42, yBase: 0.85, yRoof: 1.27, wBase: 0.88, wRoof: 0.67 },
    { z: -1.0, yBase: 0.86, yRoof: 1.24, wBase: 0.87, wRoof: 0.64 },
    { z: -1.8, yBase: 0.86, yRoof: 0.9, wBase: 0.82, wRoof: 0.72 },
  ],
  roof: [
    { z: 0.26, yB: 1.225, yT: 1.29, w: 0.68 },
    { z: -0.42, yB: 1.245, yT: 1.315, w: 0.69 },
    { z: -1.02, yB: 1.215, yT: 1.278, w: 0.66 },
  ],
};

const VAN_SHAPE: Shape = {
  L: 5.3,
  W: 2.15,
  wr: 0.42,
  sections: [
    { z: 2.65, yB: 0.36, yS: 0.72, yT: 0.98, wB: 0.74, wS: 0.94, wT: 0.8 },
    { z: 2.5, yB: 0.28, yS: 0.8, yT: 1.06, wB: 0.92, wS: 1.02, wT: 0.92 },
    { z: 2.05, yB: 0.24, yS: 0.88, yT: 1.14, wB: 1.0, wS: 1.075, wT: 1.0 },
    { z: 1.55, yB: 0.22, yS: 0.92, yT: 2.12, wB: 1.02, wS: 1.075, wT: 1.0 },
    { z: 0.6, yB: 0.22, yS: 0.94, yT: 2.18, wB: 1.02, wS: 1.075, wT: 1.03 },
    { z: -1.0, yB: 0.22, yS: 0.94, yT: 2.2, wB: 1.02, wS: 1.075, wT: 1.04 },
    { z: -2.3, yB: 0.24, yS: 0.92, yT: 2.18, wB: 1.0, wS: 1.06, wT: 1.02 },
    { z: -2.58, yB: 0.3, yS: 0.8, yT: 2.1, wB: 0.94, wS: 1.0, wT: 0.9 },
    { z: -2.65, yB: 0.38, yS: 0.7, yT: 2.02, wB: 0.82, wS: 0.9, wT: 0.8 },
  ],
  glass: [],
  roof: [],
};

/* ------------------------------------------------------------------ */
/* Visual factory                                                      */
/* ------------------------------------------------------------------ */

export class CarFactory {
  private paints = new Map<string, StandardMaterial>();
  private glass: StandardMaterial;
  private trim: StandardMaterial;
  private plastic: StandardMaterial;
  private chrome: StandardMaterial;
  private tire: StandardMaterial;
  private rim: StandardMaterial;
  private headlight: StandardMaterial;
  private amber: StandardMaterial;
  private plate: StandardMaterial;
  private white: StandardMaterial;
  private signMat: StandardMaterial;
  private livery: StandardMaterial;
  private busDest!: StandardMaterial;
  private busDestRear!: StandardMaterial;
  private busAdA!: StandardMaterial;
  private busAdB!: StandardMaterial;
  private cube: CubeTexture | null = null;
  private beamMat: StandardMaterial;
  private barRed: StandardMaterial;
  private barBlue: StandardMaterial;
  private detail: Texture;
  private rimDark: StandardMaterial;
  private rimWhite: StandardMaterial;
  private amberBus: { mat: StandardMaterial; until: number };
  private nextId = 1;

  constructor(private scene: Scene, private shadow: ShadowGenerator | null) {
    // shared paint detail layer: dust, scratches, stone chips and clearcoat noise
    this.detail = createCarDetailTexture(scene);
    // semi-transparent tinted glass so the interior shows through
    this.glass = new StandardMaterial('carGlass', scene);
    this.glass.diffuseColor = new Color3(0.03, 0.045, 0.07);
    this.glass.specularColor = new Color3(0.95, 0.97, 1);
    this.glass.specularPower = 300;
    this.glass.emissiveColor = new Color3(0.004, 0.006, 0.012);
    this.glass.alpha = 0.55;
    this.glass.disableDepthWrite = true;

    this.trim = new StandardMaterial('carTrim', scene);
    this.trim.diffuseColor = new Color3(0.035, 0.035, 0.042);
    this.trim.specularColor = new Color3(0.3, 0.3, 0.35);
    this.trim.specularPower = 44;

    this.plastic = new StandardMaterial('carPlastic', scene);
    this.plastic.diffuseColor = new Color3(0.022, 0.022, 0.026);
    this.plastic.specularColor = new Color3(0.16, 0.16, 0.18);
    this.plastic.specularPower = 26;

    this.chrome = new StandardMaterial('carChrome', scene);
    this.chrome.diffuseColor = new Color3(0.56, 0.58, 0.63);
    this.chrome.specularColor = new Color3(1, 1, 1);
    this.chrome.specularPower = 220;

    this.tire = new StandardMaterial('carTire', scene);
    this.tire.diffuseColor = new Color3(0.022, 0.022, 0.025);
    this.tire.specularColor = new Color3(0.06, 0.06, 0.07);

    this.rim = new StandardMaterial('carRim', scene);
    this.rim.diffuseColor = new Color3(0.52, 0.54, 0.6);
    this.rim.specularColor = new Color3(1, 1, 1);
    this.rim.specularPower = 190;

    this.rimDark = new StandardMaterial('carRimDark', scene);
    this.rimDark.diffuseColor = new Color3(0.1, 0.105, 0.125);
    this.rimDark.specularColor = new Color3(0.8, 0.82, 0.9);
    this.rimDark.specularPower = 120;

    this.rimWhite = new StandardMaterial('carRimWhite', scene);
    this.rimWhite.diffuseColor = new Color3(0.78, 0.79, 0.82);
    this.rimWhite.specularColor = new Color3(0.9, 0.9, 0.95);
    this.rimWhite.specularPower = 160;

    this.headlight = new StandardMaterial('carHeadlight', scene);
    this.headlight.diffuseColor = new Color3(0.2, 0.2, 0.2);
    this.headlight.emissiveColor = new Color3(2.6, 2.4, 1.9);
    this.headlight.disableLighting = true;

    this.amber = new StandardMaterial('carAmber', scene);
    this.amber.disableLighting = true;
    this.amber.emissiveColor = new Color3(1.7, 0.72, 0.12);
    this.amberBus = { mat: this.amber, until: 0 };

    this.plate = new StandardMaterial('carPlate', scene);
    this.plate.diffuseColor = new Color3(0.82, 0.83, 0.8);
    this.plate.specularColor = new Color3(0.3, 0.3, 0.3);
    this.plate.specularPower = 40;

    this.white = new StandardMaterial('carWhite', scene);
    this.white.diffuseColor = new Color3(0.8, 0.82, 0.86);
    this.white.specularColor = new Color3(0.6, 0.6, 0.65);
    this.white.specularPower = 140;

    // pass 11: parcel-van livery paint (warm delivery orange)
    this.livery = new StandardMaterial('carLivery', scene);
    this.livery.diffuseColor = new Color3(0.93, 0.4, 0.05);
    this.livery.emissiveColor = new Color3(0.05, 0.02, 0.004);
    this.livery.specularColor = new Color3(0.55, 0.55, 0.55);
    this.livery.specularPower = 90;

    this.signMat = new StandardMaterial('carSign', scene);
    this.signMat.disableLighting = true;
    this.signMat.emissiveColor = new Color3(1.7, 1.5, 0.95);

    // Pass 8 bus liveries: lit destination blinds and painted side advert panels
    this.busDest = new StandardMaterial('busDest', scene);
    this.busDest.disableLighting = true;
    this.busDest.diffuseColor = new Color3(0, 0, 0);
    this.busDest.specularColor = new Color3(0, 0, 0);
    this.busDest.emissiveColor = new Color3(1, 0.97, 0.9);
    this.busDest.emissiveTexture = this.makeBusTexture('dest');
    // rear face of the bus is seen through the mirrored side, so it needs a flipped blind
    this.busDestRear = new StandardMaterial('busDestRear', scene);
    this.busDestRear.disableLighting = true;
    this.busDestRear.diffuseColor = new Color3(0, 0, 0);
    this.busDestRear.specularColor = new Color3(0, 0, 0);
    this.busDestRear.emissiveColor = new Color3(1, 0.97, 0.9);
    this.busDestRear.emissiveTexture = this.makeBusTexture('dest', true);
    for (const [nm, kind] of [['busAdA', 'adA'], ['busAdB', 'adB']] as const) {
      const m = new StandardMaterial(nm, scene);
      m.diffuseTexture = this.makeBusTexture(kind);
      m.emissiveTexture = m.diffuseTexture;
      m.emissiveColor = new Color3(0.16, 0.16, 0.16);
      m.specularColor = new Color3(0.12, 0.12, 0.12);
      m.specularPower = 30;
      if (kind === 'adA') this.busAdA = m;
      else this.busAdB = m;
    }

    this.barRed = new StandardMaterial('barRed', scene);
    this.barRed.disableLighting = true;
    this.barRed.emissiveColor = new Color3(0.4, 0.05, 0.05);
    this.barBlue = new StandardMaterial('barBlue', scene);
    this.barBlue.disableLighting = true;
    this.barBlue.emissiveColor = new Color3(0.05, 0.08, 0.4);

    this.beamMat = new StandardMaterial('carBeam', scene);
    this.beamMat.diffuseTexture = this.makeBeamTexture();
    this.beamMat.emissiveTexture = this.beamMat.diffuseTexture;
    this.beamMat.diffuseColor = new Color3(0, 0, 0);
    this.beamMat.specularColor = new Color3(0, 0, 0);
    this.beamMat.emissiveColor = new Color3(0.62, 0.56, 0.42);
    this.beamMat.alpha = 0.22;
    this.beamMat.alphaMode = 1; // additive
    this.beamMat.disableLighting = true;
    this.beamMat.backFaceCulling = false;
  }

  /** Canvas decals for London buses: route/destination blinds and two advert panel designs. */
  private makeBusTexture(kind: 'dest' | 'adA' | 'adB', mirror = false): Texture {
    const c = document.createElement('canvas');
    const g0 = c.getContext('2d')!;
    if (kind === 'dest') {
      c.width = 512;
      c.height = 64;
      g0.fillStyle = '#0a0c0f';
      g0.fillRect(0, 0, 512, 64);
      g0.fillStyle = '#111418';
      g0.fillRect(0, 0, 512, 4);
      g0.fillRect(0, 60, 512, 4);
      g0.textBaseline = 'middle';
      g0.fillStyle = '#f6b93b';
      g0.font = 'bold 42px Arial, Helvetica, sans-serif';
      g0.fillText('24', 14, 34);
      g0.fillText('LONDON', 126, 34);
      g0.fillStyle = '#f6b93b';
      g0.fillRect(100, 12, 5, 40);
      g0.fillStyle = '#e8ecef';
      g0.font = 'bold 22px Arial, Helvetica, sans-serif';
      g0.fillText('TRAFALGAR SQ', 322, 35);
    } else {
      c.width = 512;
      c.height = 56;
      if (kind === 'adA') {
        g0.fillStyle = '#12365a';
        g0.fillRect(0, 0, 512, 56);
        g0.fillStyle = '#ffd447';
        g0.fillRect(0, 0, 512, 4);
        g0.textBaseline = 'middle';
        g0.font = 'bold 30px Arial, Helvetica, sans-serif';
        g0.fillText('VISIT LONDON', 20, 26);
        g0.font = 'bold 12px Arial, Helvetica, sans-serif';
        g0.fillStyle = '#e9eef4';
        g0.fillText('EVERY STREET A PAYDAY', 22, 46);
        g0.fillStyle = '#c8102e';
        g0.fillRect(432, 4, 80, 52);
        g0.fillStyle = '#ffffff';
        g0.font = 'bold 26px Arial, Helvetica, sans-serif';
        g0.fillText('GVH', 446, 31);
      } else {
        g0.fillStyle = '#a8121f';
        g0.fillRect(0, 0, 512, 56);
        g0.fillStyle = '#ffd447';
        g0.fillRect(0, 0, 512, 4);
        g0.textBaseline = 'middle';
        g0.font = 'bold 28px Arial, Helvetica, sans-serif';
        g0.fillStyle = '#ffffff';
        g0.fillText('NEON FM 103.9', 22, 25);
        g0.font = 'bold 12px Arial, Helvetica, sans-serif';
        g0.fillStyle = '#ffd447';
        g0.fillText('THE DRIVE HOME, LIVE', 24, 45);
        g0.strokeStyle = '#ffffff';
        g0.lineWidth = 4;
        g0.beginPath();
        g0.arc(468, 29, 18, 0, Math.PI * 2);
        g0.stroke();
        g0.beginPath();
        g0.arc(468, 29, 5, 0, Math.PI * 2);
        g0.fillStyle = '#ffffff';
        g0.fill();
      }
    }
    if (mirror) {
      const m = document.createElement('canvas');
      m.width = c.width;
      m.height = c.height;
      const mg = m.getContext('2d')!;
      mg.translate(c.width, 0);
      mg.scale(-1, 1);
      mg.drawImage(c, 0, 0);
      return new Texture(m.toDataURL('image/png'), this.scene, false, true);
    }
    return new Texture(c.toDataURL('image/png'), this.scene, false, true);
  }

  private makeBeamTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,235,190,0.95)');
    gr.addColorStop(0.45, 'rgba(255,225,170,0.35)');
    gr.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 128);
    // soften the sides
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)');
    side.addColorStop(0.2, 'rgba(0,0,0,0)');
    side.addColorStop(0.8, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side;
    g.fillRect(0, 0, 64, 128);
    const tex = new Texture(c.toDataURL('image/png'), this.scene, false, true);
    tex.hasAlpha = true;
    return tex;
  }

  /** Sky-reflection cube shared by glass, chrome, rims and all car paints. */
  setReflection(cube: CubeTexture) {
    this.cube = cube;
    this.glass.reflectionTexture = cube;
    this.chrome.reflectionTexture = cube;
    this.rim.reflectionTexture = cube;
    this.rimDark.reflectionTexture = cube;
    this.rimWhite.reflectionTexture = cube;
    this.plastic.reflectionTexture = cube;
    this.white.reflectionTexture = cube;
    for (const m of this.paints.values()) m.reflectionTexture = cube;
  }

  private paint(hex: string): StandardMaterial {
    let m = this.paints.get(hex);
    if (m) return m;
    m = new StandardMaterial('paint_' + hex, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    // detail map multiplies the paint colour: dust low down, fine scratches, chips
    m.diffuseTexture = this.detail;
    m.specularColor = new Color3(0.95, 0.96, 1.0);
    m.specularPower = 260;
    m.emissiveColor = Color3.FromHexString(hex).scale(0.05);
    m.reflectionTexture = this.cube;
    if (m.reflectionTexture) m.reflectionTexture.level = 0.58;
    this.paints.set(hex, m);
    return m;
  }

  /** Procedural London double-decker bus and box lorry (no GLB model needed). */
  createBigVehicle(kind: 'bus' | 'lorry', colorHex: string, role: CarRole = 'traffic'): Car {
    const spec = CAR_SPECS[kind];
    const s = this.scene;
    const L = spec.length;
    const W = spec.width;
    const wr = spec.wheelRadius;
    const paint = this.paint(colorHex);
    const root = new TransformNode(`car${this.nextId}`, s);
    const parts: Mesh[] = [];
    const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial): Mesh => {
      const m = new Mesh(name, s, new THREE.BoxGeometry(w, h, d));
      m.material = mat;
      m.position.set(x, y, z);
      m.isPickable = false;
      parts.push(m);
      return m;
    };
    const tailMat = new StandardMaterial(`tail${this.nextId}`, s);
    tailMat.disableLighting = true;
    tailMat.emissiveColor = new Color3(1.7, 0.1, 0.08);
    const dark = this.plastic;
    const glass = this.glass;
    const white = this.white;
    const chrome = this.chrome;
    if (kind === 'bus') {
      box('busChassis', W - 0.3, 0.42, L - 0.5, 0, 0.5, 0, dark);
      box('busLower', W, 1.32, L, 0, 1.42, 0, paint);
      box('busBand', W + 0.02, 0.2, L + 0.02, 0, 2.17, 0, white);
      box('busUpper', W, 1.72, L, 0, 3.13, 0, paint);
      box('busRoof', W - 0.12, 0.14, L - 0.2, 0, 4.05, 0, white);
      for (const side of [-1, 1]) {
        const sx = side * (W / 2 + 0.012);
        const nLow = 5;
        const spanLow = L - 2.9;
        const z0 = -L / 2 + 0.8;
        for (let i = 0; i < nLow; i++) box('bWinL', 0.03, 0.74, spanLow / nLow - 0.16, sx, 1.58, z0 + (i + 0.5) * (spanLow / nLow), glass);
        const nUp = 6;
        const spanUp = L - 1.0;
        for (let i = 0; i < nUp; i++) box('bWinU', 0.03, 0.98, spanUp / nUp - 0.16, sx, 3.22, -L / 2 + 0.5 + (i + 0.5) * (spanUp / nUp), glass);
        box('bDoor', 0.035, 1.5, 0.95, sx, 1.62, L / 2 - 1.25, glass);
        box('bMirrorArm', 0.34, 0.05, 0.05, side * (W / 2 + 0.16), 2.15, L / 2 - 0.1, dark);
        box('bMirror', 0.1, 0.32, 0.18, side * (W / 2 + 0.32), 2.02, L / 2 - 0.06, dark);
      }
      box('bFrontLow', W - 0.36, 0.86, 0.04, 0, 1.56, L / 2 + 0.01, glass);
      box('bDest', W - 0.5, 0.34, 0.05, 0, 2.36, L / 2 + 0.02, dark);
      box('bDestBoard', W - 0.72, 0.3, 0.03, 0, 2.36, L / 2 + 0.05, this.busDest);
      box('bFrontUp', W - 0.36, 0.98, 0.04, 0, 3.24, L / 2 + 0.01, glass);
      box('bRearLow', W - 0.5, 0.62, 0.04, 0, 1.56, -L / 2 - 0.01, glass);
      box('bRearUp', W - 0.5, 0.9, 0.04, 0, 3.24, -L / 2 - 0.01, glass);
      box('bRearGrille', W - 1.2, 0.4, 0.05, 0, 0.95, -L / 2 - 0.02, dark);
      box('bBumpF', W - 0.1, 0.24, 0.16, 0, 0.56, L / 2 + 0.02, dark);
      box('bBumpR', W - 0.1, 0.24, 0.16, 0, 0.56, -L / 2 - 0.02, dark);
      for (const side of [-1, 1]) box('bHead', 0.34, 0.2, 0.05, side * (W / 2 - 0.36), 0.84, L / 2 + 0.03, white);
      box('bPod', 1.4, 0.22, 2.0, 0, 4.2, -L / 2 + 2.2, white);
      // pass 8: destination blind on the rear, roof vents, side advert panels and wheel arch trims
      box('bRearDest', W - 0.9, 0.26, 0.03, 0, 2.36, -L / 2 - 0.04, this.busDestRear);
      for (const vz of [-2.2, 0.4]) box('bVent', 1.2, 0.12, 1.5, 0, 4.14, vz, dark);
      box('bAdL', 0.03, 0.44, 4.4, W / 2 + 0.02, 1.05, -0.5, this.busAdA);
      box('bAdR', 0.03, 0.44, 4.4, -W / 2 - 0.02, 1.05, -0.5, this.busAdB);
      for (const zz of [-L / 2 + 2.6, L / 2 - 1.35]) {
        for (const side of [-1, 1]) box('bArch', 0.07, 0.46, 1.22, side * (W / 2 + 0.01), 0.6, zz, dark);
      }
    } else {
      const cabZ = L / 2 - 1.05;
      box('lChassis', W - 0.5, 0.36, L - 0.4, 0, 0.62, 0, dark);
      box('lCab', W - 0.06, 1.9, 2.1, 0, 1.72, cabZ, paint);
      box('lCabRoof', W - 0.18, 0.16, 1.9, 0, 2.75, cabZ - 0.05, paint);
      box('lWind', W - 0.38, 0.8, 0.05, 0, 2.02, cabZ + 1.06, glass);
      for (const side of [-1, 1]) {
        box('lSideWin', 0.04, 0.62, 0.85, side * (W / 2 - 0.01), 2.0, cabZ + 0.35, glass);
        box('lMirrorArm', 0.3, 0.05, 0.05, side * (W / 2 + 0.14), 2.4, cabZ + 0.9, dark);
        box('lMirror', 0.09, 0.36, 0.16, side * (W / 2 + 0.28), 2.22, cabZ + 0.95, dark);
        box('lHead', 0.32, 0.22, 0.05, side * (W / 2 - 0.36), 0.9, cabZ + 1.08, white);
        box('lTank', 0.4, 0.42, 1.1, side * (W / 2 - 0.34), 0.66, cabZ - 2.2, chrome);
      }
      box('lGrille', W - 1.1, 0.46, 0.05, 0, 1.2, cabZ + 1.08, dark);
      box('lBumpF', W - 0.08, 0.26, 0.18, 0, 0.6, cabZ + 1.1, dark);
      const cargoLen = L - 2.7;
      const cargoZ = -L / 2 + cargoLen / 2;
      box('lCargo', W, 2.62, cargoLen, 0, 2.24, cargoZ, white);
      box('lCargoStripe', W + 0.03, 0.34, cargoLen + 0.02, 0, 1.42, cargoZ, paint);
      box('lCargoTop', W - 0.16, 0.12, cargoLen - 0.14, 0, 3.6, cargoZ, this.paint('#c9ced6'));
      box('lCargoRear', W - 0.24, 2.24, 0.05, 0, 2.22, cargoZ - cargoLen / 2 - 0.02, this.paint('#b9bec8'));
      box('lRearBar', W - 0.1, 0.3, 0.14, 0, 0.62, -L / 2 + 0.02, dark);
      box('lDoorSeam', 0.05, 2.2, 0.06, 0, 2.22, cargoZ - cargoLen / 2 - 0.03, dark);
      // pass 8 lorry detail: cab wind deflector, side underrun guards, mudguards, rear door lock
      // bars, roof ribs and a rear number plate
      box('lDeflector', W - 0.34, 0.56, 0.86, 0, 3.06, cabZ - 0.56, paint);
      box('lCabStripe', W - 0.02, 0.16, 2.12, 0, 1.28, cabZ, this.paint('#d8dbe0'));
      for (const side of [-1, 1]) {
        box('lUnderrun', 0.06, 0.14, cargoLen * 0.7, side * (W / 2 + 0.02), 0.72, cargoZ, dark);
        box('lMudguard', 0.1, 0.07, 1.5, side * (W / 2 + 0.04), 0.99, -L / 2 + 2.2, dark);
      }
      for (const ox of [-0.68, 0.68]) box('lDoorBar', 0.07, 2.1, 0.05, ox, 2.22, -L / 2 - 0.05, chrome);
      for (let i = 0; i < 4; i++) box('lCargoRib', W - 0.12, 0.05, 0.1, 0, 3.67, cargoZ - cargoLen / 2 + 0.9 + (i * (cargoLen - 1.8)) / 3, dark);
      box('lRearPlate', 0.46, 0.12, 0.03, 0, 0.86, -L / 2 - 0.01, this.plate);
    }
    // tail lights are separate meshes so braking pulses them through tailMat
    const tailParts: Mesh[] = [];
    for (const side of [-1, 1]) {
      const t = new Mesh('bigTail', s, new THREE.BoxGeometry(0.26, 0.3, 0.06));
      t.material = tailMat;
      t.position.set(side * (W / 2 - 0.32), 0.86, -L / 2 - 0.04);
      t.isPickable = false;
      tailParts.push(t);
    }
    // merge the static body parts into one multi-material mesh (one group per material)
    const matName = new Map<Mesh, string>();
    for (const p of parts) {
      const m = p.material as StandardMaterial | null;
      matName.set(p, m ? m.name : '');
    }
    parts.sort((a, b) => {
      const ka = matName.get(a) as string;
      const kb = matName.get(b) as string;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    const body = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (!body) throw new Error('big vehicle merge failed');
    body.name = `bigBody${this.nextId}`;
    body.parent = root;
    body.isPickable = false;
    body.receiveShadows = false;
    if (this.shadow) this.shadow.addShadowCaster(body, false);
    for (const t of tailParts) {
      t.parent = body;
      t.isPickable = false;
    }
    // wheels (first two are the steering front wheels)
    const wheels: { pivot: TransformNode; mesh: Mesh }[] = [];
    const halfTrack = W / 2 - 0.2;
    const zFront = L / 2 - 1.35;
    const zRear = -L / 2 + (kind === 'bus' ? 2.6 : 2.2);
    const wheelProto = this.makeWheel(wr, this.rimDark);
    const positions: [number, number][] = [
      [-halfTrack, zFront],
      [halfTrack, zFront],
      [-halfTrack, zRear],
      [halfTrack, zRear],
    ];
    for (let i = 0; i < positions.length; i++) {
      const [wx, wz] = positions[i];
      const pivot = new TransformNode(`wheelPivot${i}`, s);
      pivot.parent = root;
      pivot.position.set(wx, wr, wz);
      let mesh: Mesh;
      if (i === 0) {
        wheelProto.parent = pivot;
        wheelProto.position.set(0, 0, 0);
        mesh = wheelProto;
      } else {
        mesh = wheelProto.clone(`wheel${this.nextId}_${i}`) as Mesh;
        mesh.parent = pivot;
        mesh.position.set(0, 0, 0);
      }
      mesh.isPickable = false;
      wheels.push({ pivot, mesh });
    }
    const car = new Car(this.nextId++, spec, colorHex, role, root, body, wheels, tailMat);
    car.amberBus = this.amberBus;
    return car;
  }

  create(kind: CarKind, colorHex?: string, role: CarRole = 'parked'): Car {
    const spec = CAR_SPECS[kind];
    const s = this.scene;
    if (kind === 'bus' || kind === 'lorry') {
      const bigColor = colorHex ?? (kind === 'bus' ? '#d31f2b' : PAINT_COLORS[this.nextId % PAINT_COLORS.length]);
      return this.createBigVehicle(kind, bigColor, role);
    }
    const color = colorHex ?? (kind === 'police' ? '#141a2e' : kind === 'taxi' ? '#141418' : kind === 'gt' ? '#ff4fa3' : kind === 'exotic' ? '#16c9bd' : kind === 'courier' ? '#ece6d8' : PAINT_COLORS[this.nextId % PAINT_COLORS.length]);
    const mvVariant = this.nextId % 7;
    // taxis use the procedural black-cab body: the sourced GLB is a yellow toy-style car.
    // Couriers use the procedural van body (with livery) because there is no parcel-van model.
    const mv = kind === 'taxi' || kind === 'courier' ? null : buildModelCarVisual(s, kind, spec, kind === 'police' ? '#ffffff' : color, mvVariant);
    if (mv) {
      const tailMat = new StandardMaterial(`tail${this.nextId}`, s);
      tailMat.disableLighting = true;
      tailMat.emissiveColor = new Color3(1.7, 0.1, 0.08);
      const car = new Car(this.nextId++, spec, color, role, mv.root, mv.body, [], tailMat);
      car.amberBus = this.amberBus;
      car.gltfWheels = mv.wheels;
      car.visual = mv;
      car.variant = mvVariant;
      if (kind === 'police') {
        const red = new Mesh('barRed', s, new THREE.BoxGeometry(0.42, 0.12, 0.24));
        red.parent = mv.root;
        red.position.set(-0.28, mv.height + 0.02, 0.15);
        red.material = this.barRed;
        red.isPickable = false;
        const blue = new Mesh('barBlue', s, new THREE.BoxGeometry(0.42, 0.12, 0.24));
        blue.parent = mv.root;
        blue.position.set(0.28, mv.height + 0.02, 0.15);
        blue.material = this.barBlue;
        blue.isPickable = false;
        car.lightbar = { red, blue };
      }
      // soft headlight ground beams for player and police
      for (const side of [-1, 1]) {
        const beamMesh = MeshBuilder.CreateGround(`beam${car.id}_${side}`, { width: 2.1, height: 9 }, s);
        beamMesh.parent = mv.root;
        beamMesh.position.set(side * 0.58, 0.05, mv.length / 2 + 4.1);
        beamMesh.material = this.beamMat;
        beamMesh.isPickable = false;
        beamMesh.setEnabled(false);
        car.beams.push(beamMesh);
      }
      return car;
    }
    const paint = this.paint(color);
    const L = spec.length;
    const W = spec.width;
    const wr = spec.wheelRadius;
    const variant = this.nextId % 3;
    const root = new TransformNode(`car${this.nextId}`, s);
    const parts: Mesh[] = [];
    // per-car tail light material (pulsed by Car.sync for brake lights)
    const tailMat = new StandardMaterial(`tail${this.nextId}`, s);
    tailMat.disableLighting = true;
    tailMat.emissiveColor = new Color3(1.7, 0.1, 0.08);

    const part = (name: string, geo: THREE.BufferGeometry, mat: StandardMaterial): Mesh => {
      const m = new Mesh(name, s, geo);
      m.material = mat;
      m.isPickable = false;
      parts.push(m);
      return m;
    };
    const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial): Mesh => {
      const m = part(name, new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return m;
    };
    const rbox = (name: string, w: number, h: number, d: number, rad: number, x: number, y: number, z: number, mat: StandardMaterial, rotX = 0): Mesh => {
      const m = part(name, roundedBoxGeometry(w, h, d, rad, 2), mat);
      m.position.set(x, y, z);
      if (rotX) m.rotation.x = rotX;
      return m;
    };
    const beam = (name: string, ax: number, ay: number, az: number, bx: number, by: number, bz: number, tw: number, td: number, mat: StandardMaterial): Mesh => {
      const dx = bx - ax;
      const dyv = by - ay;
      const dz = bz - az;
      const len = Math.hypot(dx, dyv, dz) || 0.001;
      const geo = new THREE.BoxGeometry(tw, len, td);
      const m = part(name, geo, mat);
      m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dyv / len, dz / len));
      m.rotationQuaternion = { x: q.x, y: q.y, z: q.z, w: q.w };
      return m;
    };
    const quad = (name: string, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], mat: StandardMaterial, hint: [number, number, number]): Mesh => {
      return part(name, quadGeometry([a, b, c, d], hint), mat);
    };

    const isVan = kind === 'van' || kind === 'courier';
    const isCoupe = kind === 'sports' || kind === 'gt' || kind === 'exotic';
    const shape = isVan ? VAN_SHAPE : isCoupe ? COUPE_SHAPE : SALOON_SHAPE;
    const kz = L / shape.L;
    const kx = W / shape.W;
    const dy = (wr - shape.wr) * 0.6;

    /* ---------------- lower body shell ---------------- */
    const secs = shape.sections.map((q) => ({
      z: q.z * kz,
      yB: q.yB + dy,
      yS: q.yS + dy,
      yT: q.yT + dy,
      wB: q.wB * kx,
      wS: q.wS * kx,
      wT: q.wT * kx,
    }));
    part('shell', loftGeometry(secs.map((q) => ({ z: q.z, ring: bodyRing(q) })), true, true), paint);

    /* ---------------- greenhouse (glass loft + painted roof + pillars) ---------------- */
    const gs = shape.glass.map((q) => ({ z: q.z * kz, yBase: q.yBase + dy, yRoof: q.yRoof + dy, wBase: q.wBase * kx, wRoof: q.wRoof * kx }));
    const rs = shape.roof.map((q) => ({ z: q.z * kz, yB: q.yB + dy, yT: q.yT + dy, w: q.w * kx }));
    let roofTop = 0;
    if (gs.length >= 5) {
      part('glass', loftGeometry(gs.map((q) => ({ z: q.z, ring: glassRing(q) })), true, true), this.glass);
      if (rs.length) {
        part('roof', loftGeometry(rs.map((q) => ({ z: q.z, ring: roofRing(q.w, q.yB, q.yT) })), true, true), paint);
        roofTop = Math.max(...rs.map((q) => q.yT));
      }
      const g0 = gs[0];
      const g1 = gs[1];
      const g2 = gs[2];
      const g3 = gs[3];
      const g4 = gs[4];
      for (const side of [-1, 1]) {
        // A pillar along the windscreen edge, B pillar mid cabin, C pillar along the rear glass edge
        beam('pillarA', side * (g0.wRoof + 0.02), g0.yRoof, g0.z, side * (g1.wRoof + 0.022), g1.yRoof - 0.015, g1.z, 0.06, 0.085, paint);
        beam('pillarB', side * (g2.wBase + 0.005), g2.yBase + 0.02, g2.z, side * (g2.wRoof + 0.02), g2.yRoof - 0.03, g2.z, 0.05, 0.1, this.plastic);
        beam('pillarC', side * (g3.wRoof + 0.02), g3.yRoof, g3.z, side * (g4.wRoof + 0.015), g4.yRoof + 0.01, g4.z, 0.065, 0.11, paint);
      }
    }

    /* ---------------- wheels ---------------- */
    const halfTrack = W / 2 - (isVan ? 0.15 : 0.13);
    const zFront = spec.wheelBase / 2;
    const zRear = -spec.wheelBase / 2;
    const arch = (side: number, z: number, extra: number, tube: number) => {
      const geo = new THREE.TorusGeometry(wr + extra, tube, 4, 14, Math.PI);
      geo.rotateY(Math.PI / 2);
      geo.scale(1, 1, 1.1);
      const m = part('arch', geo, this.plastic);
      m.position.set(side * (W / 2 - (isVan ? 0.035 : 0.035)), wr + 0.005, z);
    };
    for (const side of [-1, 1]) {
      arch(side, zFront, 0.075, isVan ? 0.06 : 0.05);
      arch(side, zRear, 0.075, isVan ? 0.06 : 0.05);
    }

    /* ---------------- bumpers, lights, trim ---------------- */
    const beltPad = isCoupe ? -0.04 : 0;
    if (!isVan) {
      // front + rear bumper shells
      rbox('bumperF', W * 0.99, 0.24, 0.34, 0.08, 0, 0.47 + dy, L / 2 - 0.17, paint);
      rbox('lipF', W * 0.95, 0.14, 0.26, 0.05, 0, 0.285 + dy, L / 2 - 0.13, this.plastic);
      rbox('bumperR', W * 0.99, 0.24, 0.34, 0.08, 0, 0.47 + dy, -L / 2 + 0.17, paint);
      rbox('lipR', W * 0.95, 0.14, 0.26, 0.05, 0, 0.285 + dy, -L / 2 + 0.13, this.plastic);
      // grille and chrome bar
      rbox('grille', W * 0.4, 0.15, 0.06, 0.025, 0, 0.555 + dy, L / 2 + 0.01, this.plastic);
      box('grilleBar', W * 0.42, 0.022, 0.035, 0, 0.648 + dy, L / 2 + 0.03, this.chrome);
      box('badge', 0.09, 0.05, 0.02, 0, 0.555 + dy, L / 2 + 0.048, this.chrome);
      // headlights + indicators
      const headX = W * (isCoupe ? 0.33 : 0.32);
      const headY = (isCoupe ? 0.61 : 0.64) + dy;
      for (const side of [-1, 1]) {
        rbox('headL', 0.4, 0.13, 0.16, 0.035, side * headX, headY, L / 2 - 0.075, this.headlight);
        rbox('indicator', 0.13, 0.055, 0.12, 0.02, side * (W * 0.435), headY - 0.02, L / 2 - 0.14, this.amber);
      }
      // tail lights (use the per-car brake material) + rear chrome strip
      const tailX = W * 0.31;
      const tailY = (isCoupe ? 0.68 : 0.69) + dy;
      rbox('tailL', 0.48, 0.12, 0.12, 0.03, -tailX, tailY, -L / 2 + 0.05, tailMat);
      rbox('tailR', 0.48, 0.12, 0.12, 0.03, tailX, tailY, -L / 2 + 0.05, tailMat);
      // plates
      box('plateF', 0.44, 0.11, 0.02, 0, 0.41 + dy, L / 2 + 0.043, this.plate);
      box('plateR', 0.44, 0.11, 0.02, 0, 0.46 + dy, -L / 2 - 0.012, this.plate);
      // exhaust tips
      for (const side of [-1, 1]) {
        const ex = new THREE.CylinderGeometry(0.045, 0.05, 0.22, 10);
        ex.rotateX(Math.PI / 2);
        const m = part('exhaust', ex, this.chrome);
        m.position.set(side * W * 0.26, 0.225 + dy, -L / 2 + 0.04);
      }
      // mirrors, handles, side skirts
      const mirrorY = (isCoupe ? 0.9 : 0.95) + dy;
      const mirrorZ = (isCoupe ? 1.0 : 0.92) * kz;
      const handleY = (isCoupe ? 0.66 : 0.68) + beltPad + dy;
      for (const side of [-1, 1]) {
        rbox('mirror', 0.18, 0.1, 0.13, 0.035, side * (W / 2 + 0.035), mirrorY, mirrorZ, paint);
        beam('mirrorStalk', side * (W / 2 - 0.03), mirrorY - 0.05, mirrorZ + 0.03, side * (W / 2 - 0.005), mirrorY - 0.01, mirrorZ, 0.04, 0.055, this.plastic);
        box('handleF', 0.024, 0.038, 0.17, side * (W / 2 + 0.004), handleY, L * 0.085, this.chrome);
        box('handleR', 0.024, 0.038, 0.17, side * (W / 2 + 0.004), handleY, -L * 0.155, this.chrome);
        rbox('skirt', 0.055, 0.13, L * 0.56, 0.022, side * (W / 2 - 0.035), 0.215 + dy, 0, this.plastic);
      }
      // roof antenna
      beam('antenna', 0.22 * kx, roofTop + 0.06, -L * 0.2, 0.24 * kx, roofTop + 0.42, -L * 0.215, 0.016, 0.016, this.plastic);
    } else {
      /* ---------------- van trim ---------------- */
      rbox('bumperF', W * 0.99, 0.3, 0.34, 0.08, 0, 0.46, L / 2 - 0.16, paint);
      rbox('lipF', W * 0.96, 0.16, 0.28, 0.05, 0, 0.275, L / 2 - 0.12, this.plastic);
      rbox('bumperR', W * 0.99, 0.3, 0.3, 0.08, 0, 0.5, -L / 2 + 0.14, paint);
      rbox('lipR', W * 0.96, 0.14, 0.24, 0.05, 0, 0.31, -L / 2 + 0.1, this.plastic);
      box('step', W * 0.68, 0.045, 0.16, 0, 0.375, -L / 2 + 0.03, this.plastic);
      rbox('grille', W * 0.46, 0.2, 0.06, 0.03, 0, 0.66, L / 2 + 0.02, this.plastic);
      box('grilleBar', W * 0.48, 0.03, 0.035, 0, 0.775, L / 2 + 0.04, this.chrome);
      // pass 11: every van-trim coordinate scales with kx / kz so the smaller courier van keeps
      // its glass, seams, mirrors and roof rack flush with the body.
      const rackY = 2.21 + dy * 0.6;
      for (const side of [-1, 1]) {
        rbox('headL', 0.4, 0.17, 0.14, 0.035, side * W * 0.31, 0.76, L / 2 - 0.06, this.headlight);
        rbox('indicator', 0.12, 0.07, 0.12, 0.02, side * W * 0.44, 0.73, L / 2 - 0.12, this.amber);
        // tall vertical tail lights
        rbox('tail', 0.17, 0.44, 0.09, 0.03, side * W * 0.335, 1.08, -L / 2 + 0.015, tailMat);
        // big van mirrors
        rbox('mirror', 0.2, 0.15, 0.14, 0.04, side * (W / 2 + 0.1), 1.3, 1.98 * kz, this.plastic);
        beam('mirrorStalk', side * (W / 2 - 0.02), 1.25, 2.02 * kz, side * (W / 2 + 0.05), 1.3, 1.98 * kz, 0.045, 0.06, this.plastic);
        // slab side panels / sliding door seams (leaning with the side of the van)
        beam('doorSeam', side * 1.058 * kx, 0.36, 0.5 * kz, side * 1.03 * kx, 2.0, 0.5 * kz, 0.02, 0.05, this.plastic);
        beam('doorSeam2', side * 1.058 * kx, 0.36, -0.85 * kz, side * 1.03 * kx, 2.02, -0.85 * kz, 0.02, 0.05, this.plastic);
        box('handleF', 0.024, 0.045, 0.18, side * 1.058 * kx, 1.05, 1.1 * kz, this.plastic);
        rbox('skirt', 0.08, 0.15, L * 0.55, 0.025, side * (W / 2 - 0.015), 0.25, 0, this.plastic);
        // cab side window (sits just proud of the painted side)
        quad(
          'cabWindow',
          [side * 1.062 * kx, 1.22, 1.8 * kz],
          [side * 1.062 * kx, 1.22, 0.5 * kz],
          [side * 1.032 * kx, 1.86, 0.5 * kz],
          [side * 1.032 * kx, 1.86, 1.47 * kz],
          this.glass,
          [side, 0, 0]
        );
        beam('cabFrameF', side * 1.068 * kx, 1.2, 1.82 * kz, side * 1.036 * kx, 1.88, 1.47 * kz, 0.05, 0.055, this.plastic);
        beam('cabFrameR', side * 1.068 * kx, 1.2, 0.49 * kz, side * 1.036 * kx, 1.88, 0.49 * kz, 0.05, 0.055, this.plastic);
        beam('cabFrameB', side * 1.068 * kx, 1.2, 0.5 * kz, side * 1.068 * kx, 1.2, 1.82 * kz, 0.05, 0.055, this.plastic);
        beam('cabFrameT', side * 1.036 * kx, 1.88, 0.49 * kz, side * 1.036 * kx, 1.88, 1.48 * kz, 0.05, 0.055, this.plastic);
        // rear door window
        quad(
          'rearWindow',
          [side * 0.1 * kx, 1.36, -L / 2 - 0.025],
          [side * 0.62 * kx, 1.36, -L / 2 - 0.025],
          [side * 0.62 * kx, 1.92, -L / 2 - 0.025],
          [side * 0.1 * kx, 1.92, -L / 2 - 0.025],
          this.glass,
          [0, 0, -1]
        );
      }
      // windscreen
      quad('windscreen', [-0.86 * kx, 1.2, 2.075 * kz], [0.86 * kx, 1.2, 2.075 * kz], [0.78 * kx, 2.05, 1.625 * kz], [-0.78 * kx, 2.05, 1.625 * kz], this.glass, [0, 0.3, 1]);
      for (const side of [-1, 1]) {
        beam('wScreenPillar', side * 0.87 * kx, 1.19, 2.085 * kz, side * 0.79 * kx, 2.06, 1.62 * kz, 0.06, 0.06, this.plastic);
      }
      beam('wScreenTop', -0.79 * kx, 2.06, 1.605 * kz, 0.79 * kx, 2.06, 1.605 * kz, 0.05, 0.06, this.plastic);
      beam('wScreenBase', -0.87 * kx, 1.19, 2.09 * kz, 0.87 * kx, 1.19, 2.09 * kz, 0.05, 0.06, this.plastic);
      // rear door centre seam
      beam('rearSeam', 0, 0.42, -L / 2 - 0.005, 0, 1.98, -L / 2 - 0.005, 0.03, 0.03, this.plastic);
      // roof rack
      for (const side of [-1, 1]) {
        beam('rackRail', side * 0.7 * kx, rackY, 1.25 * kz, side * 0.7 * kx, rackY, -2.25 * kz, 0.04, 0.04, this.chrome);
      }
      for (const z of [0.9, -0.5, -1.9]) {
        beam('rackBar', -0.7 * kx, rackY + 0.008, z * kz, 0.7 * kx, rackY + 0.008, z * kz, 0.035, 0.04, this.chrome);
      }
      if (kind === 'courier') {
        // pass 11 courier livery: warm orange side band, a tailgate panel and a front bumper flash
        for (const side of [-1, 1]) {
          box('livery', 0.034, 0.44, L * 0.44, side * (1.035 * kx + 0.006), 1.08, -0.55 * kz, this.livery);
          box('liveryPin', 0.036, 0.05, L * 0.44, side * (1.035 * kx + 0.007), 1.36, -0.55 * kz, this.plastic);
        }
        box('liveryRear', W * 0.64, 0.5, 0.03, 0, 1.42, -L / 2 - 0.022, this.livery);
        box('liveryRearBar', W * 0.64, 0.05, 0.032, 0, 1.72, -L / 2 - 0.023, this.plastic);
        box('liveryNose', W * 0.78, 0.11, 0.03, 0, 0.47, L / 2 + 0.03, this.livery);
      }
      // plates
      box('plateF', 0.44, 0.11, 0.02, 0, 0.42, L / 2 + 0.028, this.plate);
      box('plateR', 0.44, 0.11, 0.02, 0, 0.58, -L / 2 - 0.022, this.plate);
    }

    /* ---------------- per-kind extras ---------------- */
    let lightbarRedGeo: THREE.BufferGeometry | null = null;
    let lightbarBlueGeo: THREE.BufferGeometry | null = null;
    let lightbarPos: [number, number, number] = [0, 0, 0];
    if (isCoupe) {
      const rTop = gs[3].yRoof;
      // rear wing on two supports that reach down to the deck
      rbox('wing', W * 0.88, 0.05, 0.32, 0.02, 0, rTop - 0.18, -L / 2 + 0.34, paint, 0.14);
      for (const side of [-1, 1]) {
        beam('wingL', side * W * 0.36, 0.86 + dy, -L / 2 + 0.35, side * W * 0.36, rTop - 0.18, -L / 2 + 0.35, 0.05, 0.13, this.plastic);
        // hood vents
        box('vent', 0.34, 0.02, 0.42, side * W * 0.24, 0.795 + dy, L * 0.31, this.plastic);
      }
      // front splitter
      rbox('splitter', W * 0.9, 0.04, 0.22, 0.02, 0, 0.225 + dy, L / 2 - 0.06, this.plastic);
      // side intakes behind the doors
      for (const side of [-1, 1]) {
        rbox('intake', 0.04, 0.16, 0.42, 0.02, side * (W / 2 - 0.01), 0.54 + dy, -L * 0.22, this.plastic);
      }
    }
    if (kind === 'taxi') {
      const rz = rs[1] ? rs[1].z : 0;
      rbox('taxiSign', 0.62, 0.17, 0.26, 0.05, 0, roofTop + 0.105, rz, this.signMat);
      box('taxiSignBase', 0.68, 0.04, 0.3, 0, roofTop + 0.02, rz, this.plastic);
    }
    if (kind === 'police') {
      // push bar
      for (const side of [-1, 1]) {
        beam('pushV', side * 0.5, 0.34 + dy, L / 2 + 0.12, side * 0.46, 0.76 + dy, L / 2 + 0.07, 0.05, 0.05, this.plastic);
      }
      beam('pushH1', -0.62, 0.48 + dy, L / 2 + 0.14, 0.62, 0.48 + dy, L / 2 + 0.14, 0.055, 0.06, this.plastic);
      beam('pushH2', -0.56, 0.67 + dy, L / 2 + 0.115, 0.56, 0.67 + dy, L / 2 + 0.115, 0.055, 0.06, this.plastic);
      // white door panels
      for (const side of [-1, 1]) {
        rbox('doorPanel', 0.06, 0.32, L * 0.3, 0.02, side * (W / 2 - 0.02), 0.61 + dy, -L * 0.03, this.white);
      }
      // roof light bar: base merged with body, lenses kept separate so the siren can flash them
      const lbZ = rs[1] ? rs[1].z : -0.2;
      rbox('barBase', 1.02, 0.06, 0.3, 0.025, 0, roofTop + 0.04, lbZ, this.plastic);
      lightbarPos = [0, roofTop + 0.14, lbZ];
      lightbarRedGeo = roundedBoxGeometry(0.44, 0.13, 0.26, 0.03, 2);
      lightbarBlueGeo = roundedBoxGeometry(0.44, 0.13, 0.26, 0.03, 2);
    }

    /* ---------------- detail pass: panel lines, wipers, interior, variant extras ---------------- */
    if (!isVan) {
      // door shut lines running from the sill up to the shoulder on both sides
      for (const side of [-1, 1]) {
        for (const zdd of [0.56 * kz, -0.46 * kz]) {
          beam('doorLine', side * (0.905 * kx + 0.004), 0.23 + dy, zdd, side * (0.951 * kx + 0.004), 0.81 + dy, zdd, 0.018, 0.026, this.plastic);
        }
        // fuel filler flap on the rear quarter
        box('fuelCap', 0.014, 0.13, 0.15, side * (W / 2 - 0.008), 0.7 + dy, -L * 0.3, this.chrome);
      }
      // hood and boot shut lines across the top surface
      const hoodY = (isCoupe ? 0.828 : 0.908) + dy;
      const bootY = (isCoupe ? 0.868 : 0.941) + dy;
      box('hoodSeam', W * 0.68 * kx, 0.012, 0.022, 0, hoodY, 1.04 * kz, this.plastic);
      box('bootSeam', W * 0.64 * kx, 0.012, 0.022, 0, bootY, -1.42 * kz, this.plastic);
      // windscreen wipers resting at the base of the glass
      if (gs.length >= 5) {
        const wz = gs[0].z * 0.985;
        const wy = gs[0].yBase + dy + 0.02;
        const w1 = part('wiperA', new THREE.BoxGeometry(0.52, 0.014, 0.03), this.plastic);
        w1.position.set(-0.28 * kx, wy, wz);
        w1.rotation.z = 0.07;
        w1.rotation.y = 0.16;
        const w2 = part('wiperB', new THREE.BoxGeometry(0.46, 0.014, 0.03), this.plastic);
        w2.position.set(0.34 * kx, wy - 0.004, wz - 0.015);
        w2.rotation.z = -0.05;
        w2.rotation.y = -0.16;
      }
    } else {
      // van: fuel flap and mud flaps behind the wheels
      box('fuelCap', 0.014, 0.15, 0.16, W / 2 - 0.005, 1.0, -L * 0.18, this.chrome);
      for (const side of [-1, 1]) {
        box('mudFlap', 0.34, 0.26, 0.035, side * halfTrack, 0.34, zFront - wr - 0.14, this.plastic);
        box('mudFlap', 0.34, 0.26, 0.035, side * halfTrack, 0.34, zRear - wr - 0.14, this.plastic);
      }
    }
    // visible interior: seats, headrests, dashboard and steering wheel seen through the tinted glass
    if (!isVan) {
      const floorY = (isCoupe ? 0.865 : 0.925) + dy;
      const topAllow = Math.max(floorY + 0.3, roofTop - 0.045);
      const backH = Math.max(0.24, Math.min(0.44, topAllow - floorY - 0.34));
      const backBase = floorY + 0.09;
      const headY = Math.min(backBase + backH + 0.09, topAllow - 0.075);
      for (const side of [-1, 1]) {
        box('seatBase', 0.4 * kx, 0.1, 0.44, side * 0.35 * kx, floorY + 0.05, 0.16 * kz, this.trim);
        const br = rbox('seatBack', 0.4 * kx, backH, 0.11, 0.04, side * 0.35 * kx, backBase + backH / 2, -0.05 * kz, this.trim);
        br.rotation.x = isCoupe ? -0.22 : -0.13;
        rbox('headrest', 0.19 * kx, 0.14, 0.09, 0.035, side * 0.35 * kx, headY, -0.09 * kz, this.trim);
      }
      const bz = (isCoupe ? -0.8 : -0.86) * kz;
      box('benchBase', 1.34 * kx, 0.1, 0.42, 0, floorY + 0.05, bz + 0.2 * kz, this.trim);
      const rb = rbox('benchBack', 1.34 * kx, backH, 0.11, 0.04, 0, backBase + backH / 2, bz, this.trim);
      rb.rotation.x = isCoupe ? -0.22 : -0.15;
      for (const side of [-1, 1]) rbox('benchHead', 0.19 * kx, 0.13, 0.09, 0.035, side * 0.42 * kx, headY, bz - 0.03 * kz, this.trim);
      box('dash', 1.5 * kx, 0.16, 0.3, 0, floorY + 0.11, 0.78 * kz, this.plastic);
      rbox('binnacle', 0.42, 0.09, 0.2, 0.03, -0.36 * kx, floorY + 0.225, 0.66 * kz, this.plastic);
      const sw = part('steerWheel', new THREE.TorusGeometry(0.15, 0.024, 6, 14), this.plastic);
      sw.position.set(-0.36 * kx, floorY + (isCoupe ? 0.17 : 0.22), (isCoupe ? 0.16 : 0.4) * kz);
      sw.rotation.x = -0.3;
    } else {
      for (const side of [-1, 1]) {
        box('seatBase', 0.46, 0.12, 0.46, side * 0.44, 1.02, 1.2, this.trim);
        const br = rbox('seatBack', 0.46, 0.6, 0.11, 0.04, side * 0.44, 1.38, 0.98, this.trim);
        br.rotation.x = -0.12;
        rbox('headrest', 0.2, 0.16, 0.09, 0.035, side * 0.44, 1.76, 0.95, this.trim);
      }
      box('dash', 1.72, 0.18, 0.36, 0, 1.12, 1.9, this.plastic);
      const sw = part('steerWheel', new THREE.TorusGeometry(0.17, 0.026, 6, 14), this.plastic);
      sw.position.set(-0.46, 1.42, 1.6);
      sw.rotation.x = -0.3;
    }
    // per-variant extras
    if (kind === 'sedan' || kind === 'taxi' || kind === 'police') {
      if (kind === 'sedan' && variant === 1 && roofTop > 0) {
        // roof rack rails
        for (const side of [-1, 1]) {
          beam('rackRail', side * 0.58 * kx, roofTop + 0.055, 0.28 * kz, side * 0.58 * kx, roofTop + 0.055, -0.86 * kz, 0.04, 0.04, this.chrome);
          beam('rackFoot', side * 0.58 * kx, roofTop - 0.01, 0.2 * kz, side * 0.58 * kx, roofTop + 0.055, 0.24 * kz, 0.04, 0.04, this.plastic);
          beam('rackFoot', side * 0.58 * kx, roofTop - 0.01, -0.8 * kz, side * 0.58 * kx, roofTop + 0.055, -0.82 * kz, 0.04, 0.04, this.plastic);
        }
        for (const zr of [0.08, -0.66]) beam('rackBar', -0.58 * kx, roofTop + 0.055, zr * kz, 0.58 * kx, roofTop + 0.055, zr * kz, 0.035, 0.04, this.chrome);
      }
      if (kind === 'sedan' && variant === 2) {
        // low lip spoiler on the boot lid
        rbox('lipSpoiler', W * 0.82, 0.05, 0.16, 0.02, 0, 0.952 + dy, -L / 2 + 0.2, paint);
      }
      if (kind === 'taxi') {
        // hood scoop / taxi meter light
        box('scoop', 0.34, 0.05, 0.5, 0, 0.918 + dy, L * 0.3, this.plastic);
        rbox('meterLamp', 0.16, 0.05, 0.1, 0.015, 0, 0.985 + dy, 0.74 * kz, this.signMat);
      }
    }

    // merge the static body parts into one multi-material mesh.
    // Sort by material first so each material becomes ONE draw group (otherwise alternating
    // paint/trim/glass parts create ~25 tiny groups per car, and the same again in the shadow pass).
    const matName = new Map<Mesh, string>();
    for (const p of parts) {
      const m = p.material as StandardMaterial | null;
      matName.set(p, m ? m.name : '');
    }
    parts.sort((a, b) => {
      const ka = matName.get(a) as string;
      const kb = matName.get(b) as string;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    const body = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (!body) throw new Error('car merge failed');
    body.name = `carBody${this.nextId}`;
    body.parent = root;
    body.isPickable = false;
    if (this.shadow) this.shadow.addShadowCaster(body, false);
    body.receiveShadows = false;

    // wheels
    const wheels: { pivot: TransformNode; mesh: Mesh }[] = [];
    const positions: [number, number][] = [
      [-halfTrack, zFront],
      [halfTrack, zFront],
      [-halfTrack, zRear],
      [halfTrack, zRear],
    ];
    const wheelProto = this.makeWheel(wr, kind === 'van' || kind === 'courier' || kind === 'police' ? this.rimDark : isCoupe ? (variant === 1 || kind === 'exotic' ? this.rimDark : this.rim) : variant === 2 ? this.rimWhite : this.rim);
    for (let i = 0; i < positions.length; i++) {
      const [wx, wz] = positions[i];
      const pivot = new TransformNode(`wheelPivot${i}`, s);
      pivot.parent = root;
      pivot.position.set(wx, wr, wz);
      let mesh: Mesh;
      if (i === 0) {
        wheelProto.parent = pivot;
        wheelProto.position.set(0, 0, 0);
        mesh = wheelProto;
      } else {
        mesh = wheelProto.clone(`wheel${this.nextId}_${i}`);
        if (!mesh) throw new Error('wheel clone failed');
        mesh.parent = pivot;
        mesh.position.set(0, 0, 0);
      }
      mesh.isPickable = false;
      wheels.push({ pivot, mesh });
    }

    const car = new Car(this.nextId++, spec, color, role, root, body, wheels, tailMat);
    car.amberBus = this.amberBus;

    if (kind === 'police' && lightbarRedGeo && lightbarBlueGeo) {
      const red = new Mesh('barRed', s, lightbarRedGeo);
      red.parent = root;
      red.position.set(lightbarPos[0] - 0.26, lightbarPos[1], lightbarPos[2]);
      red.material = this.barRed;
      red.isPickable = false;
      const blue = new Mesh('barBlue', s, lightbarBlueGeo);
      blue.parent = root;
      blue.position.set(lightbarPos[0] + 0.26, lightbarPos[1], lightbarPos[2]);
      blue.material = this.barBlue;
      blue.isPickable = false;
      car.lightbar = { red, blue };
    }

    // headlight ground beams (used by player and police)
    for (const side of [-1, 1]) {
      const beamMesh = MeshBuilder.CreateGround(`beam${car.id}_${side}`, { width: 2.1, height: 9 }, s);
      beamMesh.parent = root;
      beamMesh.position.set(side * 0.58, 0.05, L / 2 + 4.1);
      beamMesh.material = this.beamMat;
      beamMesh.isPickable = false;
      beamMesh.setEnabled(false);
      car.beams.push(beamMesh);
    }
    return car;
  }

  private makeWheel(r: number, rimMat: StandardMaterial): Mesh {
    const s = this.scene;
    const wheelParts: Mesh[] = [];
    const add = (geo: THREE.BufferGeometry, mat: StandardMaterial) => {
      const m = new Mesh('wheelPart', s, geo);
      m.material = mat;
      m.isPickable = false;
      wheelParts.push(m);
    };
    // tyre carcass, rounded shoulders and dark barrel backing (all one material group)
    const carcass = new THREE.CylinderGeometry(r * 0.935, r * 0.935, 0.1, 20);
    carcass.rotateZ(Math.PI / 2);
    add(carcass, this.tire);
    for (const side of [-1, 1]) {
      const sh = new THREE.TorusGeometry(r * 0.875, 0.0625, 4, 18);
      sh.rotateY(Math.PI / 2);
      sh.translate(side * 0.05, 0, 0);
      add(sh, this.tire);
    }
    const barrel = new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.17, 16);
    barrel.rotateZ(Math.PI / 2);
    add(barrel, this.tire);
    // rim lip, five spokes and centre cap (second material group: chosen rim colour)
    for (const side of [-1, 1]) {
      const lip = new THREE.TorusGeometry(r * 0.64, 0.022, 3, 16);
      lip.rotateY(Math.PI / 2);
      lip.translate(side * 0.088, 0, 0);
      add(lip, rimMat);
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.BoxGeometry(0.03, r * 0.62, 0.06);
        sp.translate(0, r * 0.3, 0);
        sp.rotateX(k * ((Math.PI * 2) / 5) + (side > 0 ? 0 : 0.31));
        sp.translate(side * 0.092, 0, 0);
        add(sp, rimMat);
      }
      const hub = new THREE.CylinderGeometry(r * 0.19, r * 0.21, 0.04, 10);
      hub.rotateZ(Math.PI / 2);
      hub.translate(side * 0.1, 0, 0);
      add(hub, rimMat);
    }
    const m = Mesh.MergeMeshes(wheelParts, true, true, undefined, false, true);
    if (!m) throw new Error('wheel merge failed');
    m.isPickable = false;
    return m;
  }

  /** Night (0..1) drives the brightness of shared lamp lenses and headlight beams. */
  setNight(night: number) {
    const n = clamp(night, 0, 1);
    const lens = 0.4 + n * 1.15;
    this.headlight.emissiveColor.set(2.7 * lens, 2.5 * lens, 2.0 * lens);
    this.signMat.emissiveColor.set(1.7 * (0.45 + n * 0.85), 1.5 * (0.45 + n * 0.85), 0.95 * (0.45 + n * 0.85));
    this.beamMat.emissiveColor.set(0.62 * (0.45 + n * 1.25), 0.56 * (0.45 + n * 1.25), 0.42 * (0.45 + n * 1.25));
  }

  setHeadlights(car: Car, on: boolean, flicker = 0) {
    // the beams stay on every frame through Car.sync (beamOn is kept for older callers)
    car.beamOn = on && flicker > 0.2;
    for (const b of car.beams) b.setEnabled(car.beamOn && !car.wrecked);
  }

  setSiren(car: Car, t: number, active: boolean) {
    if (!car.lightbar) return;
    if (!active) {
      this.barRed.emissiveColor.set(0.25, 0.03, 0.03);
      this.barBlue.emissiveColor.set(0.03, 0.05, 0.25);
      return;
    }
    // flash each lens: red on/off, blue on/off
    const pulse = (t * 6) % 1 < 0.55;
    this.barRed.emissiveColor.set(pulse ? 4.5 : 0.3, pulse ? 0.35 : 0.02, pulse ? 0.25 : 0.02);
    this.barBlue.emissiveColor.set(pulse ? 0.25 : 0.3, pulse ? 0.5 : 0.03, pulse ? 5.0 : 0.25);
  }
}
