import { HALF, HIGHWAY_IN, HIGHWAY_OUT, LANE, N, NODES, P, clamp, nodePos, wrapAngle } from './constants';
import type { Car, CarInput } from './car';
import type { Rng } from './rng';
import type { World } from './world';

export const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export interface AiContext {
  cars: Car[];
  world: World;
  rng: () => number;
  px: number;
  pz: number;
  dt: number;
  time: number;
}

/** Pure-pursuit steering toward a point with a target speed. */
export function aiDriveTo(car: Car, tx: number, tz: number, desiredSpeed: number, arrive = false, gain = 2.3): CarInput {
  const dx = tx - car.x;
  const dz = tz - car.z;
  const dist = Math.hypot(dx, dz);
  const desiredYaw = Math.atan2(dx, dz);
  const diff = wrapAngle(desiredYaw - car.yaw);
  const steer = clamp(diff * gain * (1 + Math.min(0.55, Math.abs(car.vf) * 0.014)), -1, 1);
  let target = desiredSpeed;
  if (arrive) target = Math.min(desiredSpeed, Math.max(0, dist * 1.1));
  target *= clamp(1 - Math.abs(diff) * 0.5, 0.3, 1);
  const throttle = clamp((target - car.vf) * 0.5, -1, 1);
  return { throttle, steer, handbrake: false };
}

/** Start a traffic car at a random road segment near (px, pz). */
export function placeTrafficCar(car: Car, rng: Rng, px: number, pz: number, minD: number, maxD: number) {
  for (let tries = 0; tries < 40; tries++) {
    const i = rng.int(0, NODES - 1);
    const j = rng.int(0, NODES - 1);
    const [di, dj] = rng.pick(DIRS);
    const ni = i + di;
    const nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= NODES || nj >= NODES) continue;
    const ax = nodePos(i);
    const az = nodePos(j);
    const bx = nodePos(ni);
    const bz = nodePos(nj);
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const d = Math.hypot(mx - px, mz - pz);
    if (d < minD || d > maxD) continue;
    setSegment(car, i, j, ni, nj, rng.range(P * 0.2, P * 0.7));
    return;
  }
  // fallback: any valid segment
  for (let tries = 0; tries < 60; tries++) {
    const i = rng.int(0, NODES - 1);
    const j = rng.int(0, NODES - 1);
    const [di, dj] = rng.pick(DIRS);
    const ni = i + di;
    const nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= NODES || nj >= NODES) continue;
    setSegment(car, i, j, ni, nj, rng.range(P * 0.2, P * 0.7));
    return;
  }
}

function setSegment(car: Car, i: number, j: number, ni: number, nj: number, along: number) {
  const ax = nodePos(i);
  const az = nodePos(j);
  const bx = nodePos(ni);
  const bz = nodePos(nj);
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  // right-hand lane offset
  const rx = dz;
  const rz = -dx;
  car.nodeI = i;
  car.nodeJ = j;
  car.nextI = ni;
  car.nextJ = nj;
  car.ai = 'traffic';
  car.place(ax + dx * along + rx * LANE, az + dz * along + rz * LANE, Math.atan2(dx, dz));
}

/** Drive a traffic car. Keeps lane, stops at red lights and behind other cars. */
export function driveTraffic(car: Car, ctx: AiContext): CarInput {
  const { cars, world, dt } = ctx;
  const ax = nodePos(car.nodeI);
  const az = nodePos(car.nodeJ);
  const bx = nodePos(car.nextI);
  const bz = nodePos(car.nextJ);
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const dx = (bx - ax) / len;
  const dz = (bz - az) / len;
  const rx = dz;
  const rz = -dx;
  // progress along the segment
  let s = (car.x - ax) * dx + (car.z - az) * dz;
  const remaining = len - s;
  const distToNode = Math.hypot(bx - car.x, bz - car.z);

  // advance to the next node when close enough
  if (remaining < 4 || distToNode < 5.5) {
    const ci = car.nextI;
    const cj = car.nextJ;
    // candidate directions with weights
    const opts: { di: number; dj: number; w: number; turn: boolean }[] = [];
    const straight: [number, number] = [Math.round(dx), Math.round(dz)];
    const rightD: [number, number] = [Math.round(rx), Math.round(rz)];
    const leftD: [number, number] = [-Math.round(rx), -Math.round(rz)];
    const add = (d: [number, number], w: number, turn: boolean) => {
      const ni = ci + d[0];
      const nj = cj + d[1];
      if (ni < 0 || nj < 0 || ni >= NODES || nj >= NODES) return;
      opts.push({ di: d[0], dj: d[1], w, turn });
    };
    add(straight, 0.5, false);
    add(rightD, 0.28, true);
    add(leftD, 0.22, true);
    let total = 0;
    for (const o of opts) total += o.w;
    let pick = opts[0];
    let r = ctx.rng();
    let acc = 0;
    for (const o of opts) {
      acc += o.w / (total || 1);
      if (r <= acc) {
        pick = o;
        break;
      }
    }
    car.nodeI = ci;
    car.nodeJ = cj;
    car.nextI = ci + pick.di;
    car.nextJ = cj + pick.dj;
    car.aiTurn = pick.turn ? 1 : 0;
    s = 0;
  }
  // recompute segment after node advance
  const ax2 = nodePos(car.nodeI);
  const az2 = nodePos(car.nodeJ);
  const bx2 = nodePos(car.nextI);
  const bz2 = nodePos(car.nextJ);
  const len2 = Math.hypot(bx2 - ax2, bz2 - az2) || 1;
  const ddx = (bx2 - ax2) / len2;
  const ddz = (bz2 - az2) / len2;
  const rrx = ddz;
  const rrz = -ddx;
  s = (car.x - ax2) * ddx + (car.z - az2) * ddz;
  const remaining2 = Math.max(0, len2 - s);
  const look = clamp(5 + Math.abs(car.vf) * 0.55, 6, 17);
  const ahead = Math.min(remaining2 - 1.5, s + look);
  const aimX = ax2 + ddx * Math.max(0, ahead) + rrx * LANE;
  const aimZ = az2 + ddz * Math.max(0, ahead) + rrz * LANE;

  let desired = car.aiSpeed;
  // slow before a turn
  const turnAtNext = car.aiTurn === 1;
  if (turnAtNext && remaining2 < 20) desired = Math.min(desired, 7.5);

  // traffic light on the next intersection
  const alongZ = Math.abs(ddz) > 0.5;
  const nx = nodePos(car.nextI);
  const nz = nodePos(car.nextJ);
  const dNode = Math.hypot(nx - car.x, nz - car.z);
  if (dNode < 14 && dNode > 4) {
    const green = world.trafficLightGreen(car.nextI, car.nextJ, alongZ);
    if (!green || world.isYellow(car.nextI, car.nextJ, alongZ)) {
      desired = Math.min(desired, Math.max(0, (dNode - 5.5) * 1.6));
    }
  }

  // obstacle ahead
  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const rgx = Math.cos(car.yaw);
  const rgz = -Math.sin(car.yaw);
  let obs = 99;
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === car || o.wrecked) continue;
    const ox = o.x - car.x;
    const oz = o.z - car.z;
    if (Math.abs(ox) > 16 || Math.abs(oz) > 16) continue;
    const fwd = ox * fx + oz * fz;
    if (fwd < 0.5 || fwd > 15) continue;
    const lat = Math.abs(ox * rgx + oz * rgz);
    if (lat > 2.5) continue;
    if (fwd < obs) obs = fwd;
  }
  if (obs < 14) desired = Math.min(desired, Math.max(0, (obs - 5.2) * 1.9));

  if (car.vf < 0 && desired >= 0) desired = Math.max(desired, 4);

  const diff = wrapAngle(Math.atan2(aimX - car.x, aimZ - car.z) - car.yaw);
  let steer = clamp(diff * 2.6, -1, 1);
  const throttle = clamp((desired - car.vf) * 0.6, -1, 1);

  // stuck recovery: reverse briefly, then re-place if still stuck
  if (Math.abs(car.vf) < 0.45 && desired > 1) car.aiStuck += dt;
  else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);

  if (car.aiHorn > 0) {
    car.aiHorn -= dt;
    steer = -steer;
    return { throttle: -0.8, steer, handbrake: false };
  }
  if (car.aiStuck > 2.2) {
    car.aiHorn = 1.1;
    return { throttle: -0.8, steer: -steer, handbrake: false };
  }
  if (car.aiStuck > 9) {
    car.aiStuck = 0;
    return { throttle: 0, steer: 0, handbrake: true };
  }
  return { throttle, steer, handbrake: false };
}

export type { CarInput };

/* ------------------------------------------------------------------ */
/* Outer ring road traffic: one-way clockwise loop with lane merges    */
/* ------------------------------------------------------------------ */

/** Centre radius of the ring carriageway (between HIGHWAY_IN and HIGHWAY_OUT). */
export const RING_R = (HIGHWAY_IN + HIGHWAY_OUT) / 2;
const RING_HALF_WIDTH = 14;

function ringRadius(lane: number): number {
  return RING_R + lane;
}

/** Point and heading on the ring loop for arc distance t (clockwise): side0 north, 1 east, 2 south, 3 west. */
export function ringPoint(t: number, lane: number): [number, number, number] {
  const r = ringRadius(lane);
  const sideLen = 2 * r;
  const period = 4 * sideLen;
  const u = ((t % period) + period) % period;
  const side = Math.floor(u / sideLen);
  const s = u - side * sideLen;
  if (side === 0) return [-r + s, -r, Math.PI / 2];
  if (side === 1) return [r, -r + s, 0];
  if (side === 2) return [r - s, r, -Math.PI / 2];
  return [-r, r - s, Math.PI];
}

/** Arc distance of the merge point where the ramp `side` (0=N,1=E,2=S,3=W) joins the ring. */
export function ringMergeT(side: number, lane: number): number {
  const r = ringRadius(lane);
  return (2 * side + 1) * r;
}

function wrapT(a: number, period: number): number {
  let d = ((a % period) + period) % period;
  if (d > period / 2) d -= period;
  return d;
}

/** Place a traffic car on the ring loop near the player. */
export function placeRingCar(car: Car, rng: Rng, px: number, pz: number, minD: number, maxD: number): void {
  const lane = rng.chance(0.5) ? 7 : -7;
  const r = ringRadius(lane);
  const period = 8 * r;
  for (let tries = 0; tries < 40; tries++) {
    const t = rng.next() * period;
    const [x, z, yaw] = ringPoint(t, lane);
    const d = Math.hypot(x - px, z - pz);
    if (d < minD || d > maxD) continue;
    car.ring = true;
    car.ringLane = lane;
    car.ringT = t;
    car.rampSide = -1;
    car.ai = 'traffic';
    car.place(x, z, yaw);
    return;
  }
  const t = rng.next() * period;
  const [x, z, yaw] = ringPoint(t, lane);
  car.ring = true;
  car.ringLane = lane;
  car.ringT = t;
  car.rampSide = -1;
  car.ai = 'traffic';
  car.place(x, z, yaw);
}

/** Place a ramp car on a city connector heading for the ring. side: 0=N,1=E,2=S,3=W. */
export function placeRampCar(car: Car, rng: Rng, side: number): void {
  const along = rng.range(0.15, 0.75);
  const inner = 392;
  const outer = 368;
  const span = inner - outer;
  // approach lane (right-hand side of the road heading toward the ring)
  const lane = LANE;
  let x = 0;
  let z = 0;
  let yaw = 0;
  if (side === 0) {
    x = -lane;
    z = -(inner - span * along);
    yaw = Math.PI;
  } else if (side === 1) {
    x = inner - span * along;
    z = -lane;
    yaw = Math.PI / 2;
  } else if (side === 2) {
    x = lane;
    z = inner - span * along;
    yaw = 0;
  } else {
    x = -(inner - span * along);
    z = lane;
    yaw = -Math.PI / 2;
  }
  car.ring = false;
  car.rampSide = side;
  car.ai = 'traffic';
  car.place(x, z, yaw);
}

/** Drive a traffic car along the one-way ring loop, yielding to merging ramp cars. */
export function driveRing(car: Car, ctx: AiContext): CarInput {
  const { cars, dt } = ctx;
  const Rl = ringRadius(car.ringLane);
  const sideLen = 2 * Rl;
  const period = 4 * sideLen;
  car.ringT = (((car.ringT + car.vf * dt) % period) + period) % period;

  const look = clamp(5 + Math.abs(car.vf) * 0.55, 6.5, 17);
  const [aimX, aimZ] = ringPoint(car.ringT + look, car.ringLane);

  let desired = car.aiSpeed;
  // slow into the four corners
  const u = car.ringT % sideLen;
  const toCorner = Math.min(u, sideLen - u);
  if (toCorner < 26) desired = Math.min(desired, 11.5 + toCorner * 0.22);

  // ring traffic has priority; ramp cars wait for a gap and merge into the flow
  void RING_HALF_WIDTH;
  void period;

  // obstacle ahead (same lane traffic, wrecks, player)
  const fx = Math.sin(car.yaw);
  const fz = Math.cos(car.yaw);
  const rgx = Math.cos(car.yaw);
  const rgz = -Math.sin(car.yaw);
  let obs = 99;
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === car || (o.wrecked && o.wreckT > 0.2 && false)) continue;
    const ox = o.x - car.x;
    const oz = o.z - car.z;
    if (Math.abs(ox) > 16 || Math.abs(oz) > 16) continue;
    const fwd = ox * fx + oz * fz;
    if (fwd < 0.5 || fwd > 15) continue;
    const lat = Math.abs(ox * rgx + oz * rgz);
    if (lat > 2.6) continue;
    if (fwd < obs) obs = fwd;
  }
  if (obs < 14) desired = Math.min(desired, Math.max(0, (obs - 5.2) * 1.9));
  if (car.vf < 0 && desired >= 0) desired = Math.max(desired, 4);

  const diff = wrapAngle(Math.atan2(aimX - car.x, aimZ - car.z) - car.yaw);
  const steer = clamp(diff * 2.5, -1, 1);
  const throttle = clamp((desired - car.vf) * 0.6, -1, 1);

  if (Math.abs(car.vf) < 0.45 && desired > 1) car.aiStuck += dt;
  else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
  if (car.aiHorn > 0) {
    car.aiHorn -= dt;
    return { throttle: 0.4, steer, handbrake: false };
  }
  if (car.aiStuck > 2.5) {
    car.aiHorn = 1.1;
    return { throttle: -0.8, steer: -steer, handbrake: false };
  }
  if (car.aiStuck > 10) {
    car.aiStuck = 0;
    // re-place on the ring rather than jam the loop forever
    const [rx, rz, ry] = ringPoint(car.ringT, car.ringLane);
    car.place(rx, rz, ry);
    return { throttle: 0, steer: 0, handbrake: true };
  }
  return { throttle, steer, handbrake: false };
}

/** Drive a connector ramp car toward its ring junction, yield for a gap, then merge onto the loop. */
export function driveRamp(car: Car, ctx: AiContext): CarInput {
  const { cars, dt } = ctx;
  const side = car.rampSide;
  // prefer the inner lane (7 off the centre is the outer lane; -7 is the inside lane)
  const lane = -7;
  const Rl = ringRadius(lane);
  const sideLen = 2 * Rl;
  const period = 4 * sideLen;
  const tj = ringMergeT(side, lane);
  const [jx, jz] = ringPoint(tj, lane);
  const dJ = Math.hypot(jx - car.x, jz - car.z);
  if (dJ < 5.5) {
    // merged: continue as a ring car from the junction
    car.ring = true;
    car.ringLane = lane;
    car.ringT = tj;
    car.rampSide = -1;
    car.rampWait = 0;
    return driveRing(car, ctx);
  }
  // gap check: ring cars near the merge point
  let blocked = false;
  let blockD = 99;
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === car || o.wrecked || !o.ring) continue;
    if (Math.abs(o.ringLane - lane) > 2 && Math.abs(o.ringLane - 7) > 2) continue;
    void o;
  }
  for (let i = 0; i < cars.length; i++) {
    const o = cars[i];
    if (o === car || o.wrecked || !o.ring) continue;
    if (o.ringLane !== lane) continue;
    const delta = wrapT(o.ringT - tj, period);
    // behind (approaching us): delta < 0; just ahead after merge: delta > 0
    if (delta > -18 && delta < 9) {
      blocked = true;
      blockD = Math.min(blockD, -delta);
    }
  }
  // wait for a gap, but never wait forever: intermittent blockers add up, and close to the
  // junction the ramp car always eases in so it cannot sit at the give-way line all day
  car.rampWait = blocked ? (car.rampWait || 0) + ctx.dt : Math.max(0, (car.rampWait || 0) - ctx.dt * 0.5);
  const forceMerge = (car.rampWait || 0) > 1.6 || dJ < 12;
  let desired = forceMerge ? Math.min(11, Math.max(5, dJ * 0.9 + 4)) : 13;
  if (blocked && !forceMerge) desired = Math.min(desired, Math.max(2.5, (dJ - 6.5) * 0.7));
  desired = Math.min(desired, Math.max(2, dJ * 0.9 + 4));
  // pure-pursuit straight to the merge point on the ring lane
  const tx = jx;
  const tz = jz;
  const diff = wrapAngle(Math.atan2(tx - car.x, tz - car.z) - car.yaw);
  const steer = clamp(diff * 2.4, -1, 1);
  const throttle = clamp((desired - car.vf) * 0.55, -1, 1);
  if (Math.abs(car.vf) < 0.4 && desired > 1) car.aiStuck += dt;
  else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
  if (car.aiStuck > 8) {
    car.aiStuck = 0;
    car.place(jx, jz, ringPoint(tj, lane)[2]);
    car.ring = true;
    car.ringT = tj;
    car.ringLane = lane;
    car.rampSide = -1;
  }
  return { throttle, steer, handbrake: false };
}
