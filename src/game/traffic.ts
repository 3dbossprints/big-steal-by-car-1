/* London traffic (pass 7): cars follow the real OpenStreetMap road graph, keep left (UK),
 * turn at junctions, stop at red lights and behind other cars, and are recycled near the player. */
import { clamp, wrapAngle } from './constants';
import type { Car, CarInput } from './car';
import { chainPointAt, graphNeighbours, nearestRoad, posOnChain, randomRoadSpot, roadChains, signalNode } from './londonGeo';
import type { NavGrid } from './nav';

export const DIRS: [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export interface AiContext {
  cars: Car[];
  world: any;
  rng: () => number;
  px: number;
  pz: number;
  dt: number;
  time: number;
  /** Pass 10: navigation grid used to detour around wrecks and roadblocks. */
  nav?: NavGrid | null;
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

interface LonCar {
  ci: number;
  dir: 1 | -1;
  /** distance travelled along the chain in the travel direction, 0..chain.len */
  s: number;
  lane: number;
  slow: number;
}

function leftOf(yaw: number): [number, number] {
  // UK: drive on the left. Heading (sin yaw, cos yaw); left-hand side is (cos yaw, -sin yaw).
  // visual left of the car in the mirrored game render (UK drives on the left)
  return [-Math.cos(yaw), Math.sin(yaw)];
}

function laneOffset(c: { w: number }): number {
  return clamp(c.w * 0.2, 0.85, 3.2);
}

/** Put a traffic car on a road near (px, pz), on the left-hand lane, and give it a route. */
export function placeTrafficCar(car: Car, rng: { next: () => number; range: (a: number, b: number) => number; chance: (p: number) => boolean }, px: number, pz: number, minD: number, maxD: number, maxCls = 5): boolean {
  const chains = roadChains();
  if (!chains.length) return false;
  const r = () => rng.next();
  for (let tries = 0; tries < 26; tries++) {
    const spot = randomRoadSpot(rng as any, px, pz, minD, maxD, tries < 16 ? maxCls : 5);
    if (!spot) continue;
    const c = chains[spot.ci];
    if (c.len < 2) continue;
    const dir: 1 | -1 = r() < 0.5 ? 1 : -1;
    let s = 0;
    if (dir === 1) s = c.cum[spot.si] + (c.cum[spot.si + 1] - c.cum[spot.si]) * spot.t;
    else s = c.len - (c.cum[spot.si] + (c.cum[spot.si + 1] - c.cum[spot.si]) * spot.t);
    s = clamp(s, 1, c.len - 1);
    const arc = dir === 1 ? s : c.len - s;
    const p = chainPointAt(c, arc);
    const yaw = dir === 1 ? p.yaw : p.yaw + Math.PI;
    const lane = laneOffset(c);
    const [lx, lz] = leftOf(yaw);
    car._lon = { ci: spot.ci, dir, s, lane, slow: 0 } as LonCar;
    // pass 11: driver personalities - a few slow dawdlers, a few brisk drivers, most in between
    const roll = r();
    car.aiPace = roll < 0.2 ? 0.86 : roll > 0.82 ? 1.12 : 1;
    car.ring = false;
    car.rampSide = -1;
    car.ai = 'traffic';
    car.aiDetour = null;
    car.aiDetourI = 0;
    car.aiDetourT = 0;
    car.aiBlockedT = 0;
    car.aiDetourFor = null;
    car.place(p.x + lx * lane, p.z + lz * lane, yaw);
    return true;
  }
  return false;
}

/** Kept for older call sites: traffic everywhere is London road traffic now. */
export function placeRingCar(car: Car, rng: any, px: number, pz: number, minD: number, maxD: number): void {
  placeTrafficCar(car, rng, px, pz, minD, maxD, 4);
}
export function placeRampCar(car: Car, rng: any, _side: number): void {
  placeTrafficCar(car, rng, car.x, car.z, 20, 120, 4);
}

/** Pick the next chain at a junction, favouring straight on. */
function nextChain(ci: number, dir: 1 | -1, rng: () => number, hx: number, hz: number): { ci: number; dir: 1 | -1; jump: boolean } {
  const chains = roadChains();
  const c = chains[ci];
  const node = dir === 1 ? c.b : c.a;
  let list = graphNeighbours(node).filter((e) => e.ci !== ci);
  if (!list.length) list = graphNeighbours(node);
  if (!list.length) return { ci, dir: (dir === 1 ? -1 : 1) as 1 | -1, jump: false };
  let total = 0;
  const ws: number[] = [];
  for (const e of list) {
    const nc = chains[e.ci];
    const p0 = e.dir === 1 ? nc.pts[0] : nc.pts[nc.pts.length - 1];
    const p1 = e.dir === 1 ? nc.pts[1] : nc.pts[nc.pts.length - 2];
    let dx = p1.x - p0.x, dz = p1.z - p0.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const dot = dx * hx + dz * hz;
    const w = dot > 0.72 ? 0.56 : dot > 0.1 ? 0.28 : 0.16;
    ws.push(w);
    total += w;
  }
  let r = rng() * total;
  let pick = list.length - 1;
  for (let i = 0; i < list.length; i++) {
    r -= ws[i];
    if (r <= 0) {
      pick = i;
      break;
    }
  }
  const e = list[pick];
  return { ci: e.ci, dir: e.dir as 1 | -1, jump: true };
}

/** Drive a traffic car along the London road graph. */
export function driveTraffic(car: Car, ctx: AiContext): CarInput {
  const chains = roadChains();
  if (!chains.length) return { throttle: 0, steer: 0, handbrake: false };
  const dt = ctx.dt;
  if (!car._lon || !chains[car._lon.ci]) {
    if (!placeTrafficCar(car, ctx.rng as any, ctx.px, ctx.pz, 30, 150)) return { throttle: 0, steer: 0, handbrake: false };
  }
  let st = car._lon as LonCar;
  let c = chains[st.ci];
  // pass 10: drive a nav-grid detour around a wreck, roadblock or stopped car, then rejoin the lane graph
  if (car.aiDetour && car.aiDetour.length) {
    let wp = car.aiDetour[car.aiDetourI] ?? null;
    while (wp && Math.hypot(wp.x - car.x, wp.z - car.z) < 4.2) {
      car.aiDetourI++;
      wp = car.aiDetour[car.aiDetourI] ?? null;
    }
    if (wp) {
      const inp = aiDriveTo(car, wp.x, wp.z, 8.8, false, 2.2);
      car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
      return { throttle: Math.max(-0.6, inp.throttle), steer: inp.steer, handbrake: false };
    }
    car.aiDetour = null;
    car.aiDetourFor = null;
    const back = nearestRoad(car.x, car.z, 5, 48);
    if (back && chains[back.ci]) {
      const arcBack = posOnChain(back.chain, back.si, back.t);
      const dir: 1 | -1 = arcBack <= back.chain.len / 2 ? 1 : -1;
      car._lon = { ci: back.ci, dir, s: dir === 1 ? arcBack : back.chain.len - arcBack, lane: laneOffset(back.chain), slow: 0.4 } as LonCar;
      car.ai = 'traffic';
    } else {
      placeTrafficCar(car, ctx.rng as any, ctx.px, ctx.pz, 45, 150);
    }
    return { throttle: 0.25, steer: 0, handbrake: false };
  }
  const prevVf = car.vf;
  st.s += prevVf * dt;

  // reached a junction: turn onto the next road (or bounce at a dead end)
  let guard = 0;
  while (guard++ < 4) {
    if (st.dir === 1 && st.s >= c.len) {
      const over = st.s - c.len;
      const last = chainPointAt(c, c.len);
      const nx = nextChain(st.ci, 1, ctx.rng, Math.sin(last.yaw), Math.cos(last.yaw));
      st.ci = nx.ci;
      st.dir = nx.dir;
      c = chains[st.ci];
      st.s = nx.jump ? over : Math.min(over, c.len);
      st.slow = nx.jump ? 1.3 : 0;
      st.lane = laneOffset(c);
    } else if (st.dir === -1 && st.s >= c.len) {
      const over = st.s - c.len;
      const last = chainPointAt(c, 0);
      const yawBack = last.yaw + Math.PI;
      const nx = nextChain(st.ci, -1, ctx.rng, Math.sin(yawBack), Math.cos(yawBack));
      st.ci = nx.ci;
      st.dir = nx.dir;
      c = chains[st.ci];
      st.s = nx.jump ? over : Math.min(over, c.len);
      st.slow = nx.jump ? 1.3 : 0;
      st.lane = laneOffset(c);
    } else if (st.s < 0) {
      st.s = 0;
      break;
    } else break;
  }
  st = car._lon as LonCar;

  const arc = clamp(st.dir === 1 ? st.s : c.len - st.s, 0, c.len);
  const pNow = chainPointAt(c, arc);
  const yaw = st.dir === 1 ? pNow.yaw : pNow.yaw + Math.PI;
  const dxh = Math.sin(yaw), dzh = Math.cos(yaw);
  const [lx, lz] = leftOf(yaw);

  const look = clamp(5.5 + Math.abs(car.vf) * 0.55, 6.5, 17);
  const arcLook = clamp(arc + st.dir * look, 0, c.len);
  const pAim = chainPointAt(c, arcLook);
  const aimX = pAim.x + lx * st.lane;
  const aimZ = pAim.z + lz * st.lane;
  // if the road bends sharply ahead while we still look beyond the end, pull toward the lane centre first
  const straightAimX = pNow.x + dxh * look + lx * st.lane;
  const straightAimZ = pNow.z + dzh * look + lz * st.lane;
  const aimEndX = (c.len - arc < look ? straightAimX : aimX);
  const aimEndZ = (c.len - arc < look ? straightAimZ : aimZ);

  // speed by road class
  const clsMul = c.cls === 0 ? 1.85 : c.cls === 1 ? 1.3 : c.cls === 2 ? 1.12 : c.cls === 3 ? 1.0 : 0.86;
  let desired = Math.min(28, car.aiSpeed * clsMul * (car.aiPace || 1));
  const remaining = c.len - arc;
  if (st.slow > 0) {
    st.slow -= dt;
    if (remaining < 16) desired *= 0.52;
  }
  // traffic signal at the junction ahead
  const endNode = st.dir === 1 ? c.b : c.a;
  if (signalNode(endNode) && remaining < 18 && remaining > 1.5) {
    if (!ctx.world.londonSignalGreen(endNode, dxh, dzh) || ctx.world.londonSignalYellow(endNode, dxh, dzh)) {
      desired = Math.min(desired, Math.max(0, (remaining - 4.2) * 1.45));
    }
  }
  // obstacle ahead (cars, wrecks, the player)
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const rgx = Math.cos(car.yaw), rgz = -Math.sin(car.yaw);
  let obs = 99;
  let obsBlocking: 'wreck' | 'roadblock' | 'car' | null = null;
  for (let i = 0; i < ctx.cars.length; i++) {
    const o = ctx.cars[i];
    if (o === car) continue;
    const ox = o.x - car.x;
    const oz = o.z - car.z;
    if (Math.abs(ox) > 17 || Math.abs(oz) > 17) continue;
    const fwd = ox * fx + oz * fz;
    if (fwd < 0.5 || fwd > 16) continue;
    const lat = Math.abs(ox * rgx + oz * rgz);
    if (lat > 2.9) continue;
    if (fwd < obs) {
      obs = fwd;
      if (o.wrecked) obsBlocking = 'wreck';
      else if (o.isPlayer || o.role === 'police' || o.role === 'mission' || o.role === 'rival' || (o.ai !== 'traffic' && Math.abs(o.vf) < 1.5)) obsBlocking = 'roadblock';
      else if (o.ai === 'traffic' && Math.abs(o.vf) < 0.6) obsBlocking = 'car';
      else obsBlocking = null;
    }
  }
  if (obs < 15) desired = Math.min(desired, Math.max(0, (obs - 5.6) * 1.9));
  // pass 10: held up by a wreck, roadblock or stopped car -> plan an A* detour and go around it
  car.aiDetourT = Math.max(0, car.aiDetourT - dt);
  if (obsBlocking && obs < 8.4 && Math.abs(car.vf) < 1.6) car.aiBlockedT += dt;
  else car.aiBlockedT = Math.max(0, car.aiBlockedT - dt * 2);
  const holdFor = obsBlocking === 'car' ? 2.6 : 0.9;
  if (obsBlocking && car.aiBlockedT > holdFor && car.aiDetourT <= 0 && ctx.nav && ctx.nav.ready && ctx.nav.canSearch(3)) {
    let goalArc = Math.min(c.len, arc + 30);
    let gp = chainPointAt(c, goalArc);
    let gx = gp.x + lx * st.lane;
    let gz = gp.z + lz * st.lane;
    if (goalArc - arc < 14) {
      const gp2 = chainPointAt(c, arc);
      gx = gp2.x + dxh * 30 + lx * st.lane;
      gz = gp2.z + dzh * 30 + lz * st.lane;
    }
    const path = ctx.nav.search(car.x, car.z, gx, gz, { car: true, maxExpand: 2600 });
    car.aiBlockedT = 0;
    if (path && path.length >= 1) {
      // a one-point path means the straight line to the goal is clear: drive that heading past the obstacle.
      // skip waypoints that sit inside the obstacle right in front of the bumper
      while (path.length > 2 && Math.hypot(path[0].x - car.x, path[0].z - car.z) < 5.5) path.shift();
      car.aiDetour = path;
      car.aiDetourI = 0;
      car.aiDetourT = 5.5;
      car.aiDetourFor = obsBlocking;
      car.aiStuck = 0;
      car.aiHorn = Math.max(car.aiHorn, 0.35);
    } else {
      car.aiDetourT = 2.2;
    }
  }
  if (car.vf < 0 && desired >= 0) desired = Math.max(desired, 3.5);
  if (remaining < 3.5) desired = Math.min(desired, 6);

  const diff = wrapAngle(Math.atan2(aimEndX - car.x, aimEndZ - car.z) - car.yaw);
  const steer = clamp(diff * 2.7, -1, 1);
  const throttle = clamp((desired - car.vf) * 0.62, -1, 1);

  // stuck recovery: horn, back up, then re-place further away
  if (Math.abs(car.vf) < 0.45 && desired > 1) car.aiStuck += dt;
  else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
  if (car.aiHorn > 0) {
    car.aiHorn -= dt;
    return { throttle: -0.75, steer: -steer, handbrake: false };
  }
  if (car.aiStuck > 2.4) {
    car.aiHorn = 1.1;
    return { throttle: -0.8, steer: -steer, handbrake: false };
  }
  if (car.aiStuck > 9) {
    car.aiStuck = 0;
    car.aiDetour = null;
    car.aiDetourFor = null;
    placeTrafficCar(car, ctx.rng as any, ctx.px, ctx.pz, 45, 150);
    return { throttle: 0, steer: 0, handbrake: true };
  }
  return { throttle, steer, handbrake: false };
}

/** Legacy aliases: ring/ramp cars are ordinary road cars in London. */
export const driveRing = driveTraffic;
export const driveRamp = driveTraffic;

/** Legacy ring helper (old outer-loop callers): returns the player-centred road direction. */
export function ringPoint(_t: number, _lane: number): [number, number, number] {
  return [0, 0, 0];
}

export type { CarInput };
