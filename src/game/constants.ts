// World grid. N blocks per side, road centre lines at k * P - HALF for k in 0..N.
export const N = 6;
export const P = 120;
export const HALF = (N * P) / 2; // 360
export const ROAD_HALF = 8;
export const SIDEWALK = 4;
export const CITY_EDGE = HALF + ROAD_HALF; // 368
export const BOUND = 1125; // pass 7: hard limit for actors (just outside the M25 ring)
export const HIGHWAY_IN = 392; // inner edge of the outer highway loop
export const HIGHWAY_OUT = 420; // outer edge of the outer highway loop
export const LANE = 4; // lane centre offset from road centre line
export const NODES = N + 1; // 7 x 7 intersections

export const DAY_LENGTH = 720; // real seconds for one full 24h cycle
export const START_HOUR = 10.5; // bright late morning

export const SAVE_KEY = 'gvh_save_v1';

export const CAR_NAMES: Record<string, string> = {
  sedan: 'Corvair Saloon',
  sports: 'Marlin GT',
  van: 'Thames Van',
  courier: 'Rush Courier Van',
  taxi: 'London Black Cab',
  suv: 'Chelsea SUV',
  police: 'Met Police Response Car',
  gt: 'Marlin GT "Neon"',
  exotic: 'Marlin GTX Turbo',
  bus: 'Double-Decker Bus',
  lorry: 'Box Lorry',
};

export function nodePos(i: number): number {
  return i * P - HALF;
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleLerp(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * clamp(t, 0, 1);
}

/** Is this point on a raised sidewalk or the promenade? */
export function isRaised(x: number, z: number): boolean {
  // the outer highway loop is at street level, not raised
  for (let bx = 0; bx < N; bx++) {
    const x0 = bx * P - HALF;
    if (x > x0 + ROAD_HALF && x < x0 + P - ROAD_HALF) {
      const lx = x - x0;
      if (lx > ROAD_HALF + SIDEWALK && lx < P - ROAD_HALF - SIDEWALK) continue;
      for (let bz = 0; bz < N; bz++) {
        const z0 = bz * P - HALF;
        if (z > z0 + ROAD_HALF && z < z0 + P - ROAD_HALF) return true;
      }
    }
  }
  return false;
}

export function groundY(x: number, z: number): number {
  return isRaised(x, z) ? 0.14 : 0;
}

/** Right-hand side of a heading (see car forward = (sin yaw, cos yaw)). */
export function rightOf(yaw: number): [number, number] {
  return [Math.cos(yaw), -Math.sin(yaw)];
}
