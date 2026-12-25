/* Pass 11 London district profiles: what the streamed terraces along each street are built from.
 *
 * The look target from docs/RESEARCH.md (T1/T5): a built-up street should read as a continuous
 * frontage on BOTH sides, with several wall materials and heights per chunk, shopfront parades on
 * high streets and brick terraces in the suburbs. Each London district therefore has a small
 * architecture profile: wall material weights, storey range, roof type, shopfront chance and
 * plot sizes. Nothing here is random at run time: profiles are picked from districtAt(x, z) and
 * the per-house choices use the seeded RNG of the chunk, so the same street always looks the same.
 */
import { districtAt, DISTRICTS, roadChains, type RoadChain } from './londonGeo';

export type WallKind = 'brick' | 'stock' | 'stucco' | 'stone' | 'glass' | 'modern';
export type TerraceRoof = 'slate' | 'tile' | 'mixed' | 'flat';

export interface DistrictProfile {
  /** Profile key (district name, or 'default' / 'suburb' / 'city'). */
  key: string;
  /** Wall material weights (higher = more common). Order also decides the 3 chunk materials. */
  walls: [WallKind, number][];
  /** Storey range for ordinary terraces. */
  storeys: [number, number];
  /** Height of one storey in metres (used for wall UVs and total height). */
  floorH: number;
  /** Chance a plot on a parade street gets a shopfront ground floor. */
  shopP: number;
  /** Roof family for pitched houses. */
  roof: TerraceRoof;
  /** Chance a plot becomes a taller corner / mansion block (storeys + 2..4, flat roof). */
  towerP: number;
  /** Chance of an empty plot (yard, alley, gap between terraces). */
  gapP: number;
  /** Terrace plot width range (m) and depth range (m). */
  bw: [number, number];
  bd: [number, number];
  /** Materials allowed for the taller blocks. */
  tallWalls: WallKind[];
}

const P = (
  key: string,
  walls: [WallKind, number][],
  storeys: [number, number],
  floorH: number,
  shopP: number,
  roof: TerraceRoof,
  towerP: number,
  gapP: number,
  bw: [number, number],
  bd: [number, number],
  tallWalls: WallKind[] = ['stone', 'modern', 'brick'],
): DistrictProfile => ({ key, walls, storeys, floorH, shopP, roof, towerP, gapP, bw, bd, tallWalls });

/** Architecture profiles for the London districts defined in londonGeo.DISTRICTS. */
export const PROFILES: Record<string, DistrictProfile> = {
  // ---- central London ----
  westminster: P('westminster', [['stucco', 0.46], ['stone', 0.32], ['brick', 0.22]], [4, 5], 3.2, 0.42, 'mixed', 0.08, 0.04, [7.2, 8.4], [7.6, 9.2], ['stone', 'modern']),
  soho: P('soho', [['brick', 0.46], ['stucco', 0.28], ['stone', 0.26]], [4, 5], 3.15, 0.68, 'mixed', 0.06, 0.04, [6.8, 7.9], [7.2, 8.8]),
  city: P('city', [['stone', 0.44], ['glass', 0.32], ['modern', 0.24]], [4, 5], 3.35, 0.5, 'flat', 0.42, 0.03, [8.2, 9.6], [8.6, 10.2], ['glass', 'modern', 'stone']),
  coventgarden: P('coventgarden', [['brick', 0.48], ['stucco', 0.34], ['stone', 0.18]], [4, 5], 3.15, 0.62, 'mixed', 0.05, 0.05, [6.8, 8.2], [7.2, 8.8]),
  trafalgar: P('trafalgar', [['stone', 0.5], ['stucco', 0.34], ['brick', 0.16]], [4, 6], 3.25, 0.45, 'flat', 0.12, 0.04, [7.8, 9.2], [8.2, 9.6], ['stone', 'modern']),
  piccadilly: P('piccadilly', [['stone', 0.42], ['brick', 0.34], ['stucco', 0.24]], [4, 6], 3.25, 0.66, 'flat', 0.12, 0.04, [7.6, 9.0], [8.0, 9.6]),
  mayfair: P('mayfair', [['stucco', 0.54], ['stone', 0.3], ['brick', 0.16]], [4, 5], 3.3, 0.36, 'mixed', 0.06, 0.05, [7.6, 9.0], [8.0, 9.4]),
  marylebone: P('marylebone', [['stucco', 0.44], ['brick', 0.34], ['stock', 0.22]], [3, 5], 3.15, 0.44, 'mixed', 0.05, 0.06, [6.9, 8.4], [7.4, 9.0]),
  kingscross: P('kingscross', [['brick', 0.52], ['stone', 0.22], ['modern', 0.26]], [3, 5], 3.2, 0.42, 'slate', 0.14, 0.05, [7.0, 8.6], [7.6, 9.2], ['modern', 'glass', 'brick']),
  waterloo: P('waterloo', [['brick', 0.46], ['stone', 0.26], ['modern', 0.28]], [3, 5], 3.2, 0.46, 'mixed', 0.12, 0.05, [7.2, 8.8], [7.6, 9.2], ['modern', 'glass', 'brick']),
  southwark: P('southwark', [['brick', 0.56], ['stock', 0.22], ['modern', 0.22]], [3, 5], 3.15, 0.5, 'slate', 0.1, 0.05, [6.9, 8.5], [7.4, 9.0], ['modern', 'stone', 'brick']),
  towerhill: P('towerhill', [['stone', 0.36], ['brick', 0.34], ['glass', 0.3]], [4, 6], 3.25, 0.42, 'flat', 0.28, 0.04, [7.6, 9.2], [8.0, 9.6], ['glass', 'modern', 'stone']),
  paddington: P('paddington', [['stucco', 0.42], ['brick', 0.36], ['stock', 0.22]], [3, 5], 3.15, 0.46, 'mixed', 0.06, 0.05, [6.9, 8.4], [7.4, 9.0]),
  kensington: P('kensington', [['stucco', 0.58], ['brick', 0.24], ['stone', 0.18]], [4, 5], 3.3, 0.34, 'mixed', 0.05, 0.06, [7.6, 9.2], [8.0, 9.6]),
  chelsea: P('chelsea', [['stucco', 0.5], ['brick', 0.32], ['stock', 0.18]], [3, 4], 3.2, 0.46, 'mixed', 0.04, 0.06, [7.2, 8.8], [7.6, 9.2]),
  nottinghill: P('nottinghill', [['stucco', 0.48], ['brick', 0.36], ['stock', 0.16]], [3, 4], 3.15, 0.44, 'mixed', 0.03, 0.06, [6.9, 8.4], [7.4, 9.0]),
  camden: P('camden', [['brick', 0.62], ['stock', 0.22], ['stucco', 0.16]], [3, 4], 3.1, 0.62, 'slate', 0.05, 0.05, [6.6, 8.2], [7.2, 8.8]),
  islington: P('islington', [['brick', 0.52], ['stucco', 0.3], ['stock', 0.18]], [3, 4], 3.12, 0.58, 'mixed', 0.05, 0.05, [6.6, 8.2], [7.2, 8.8]),
  shoreditch: P('shoreditch', [['brick', 0.62], ['modern', 0.22], ['stock', 0.16]], [3, 5], 3.2, 0.6, 'slate', 0.12, 0.05, [7.0, 8.8], [7.6, 9.4], ['modern', 'glass', 'brick']),
  hackney: P('hackney', [['brick', 0.6], ['stock', 0.26], ['stucco', 0.14]], [3, 4], 3.08, 0.5, 'slate', 0.05, 0.06, [6.5, 8.1], [7.0, 8.8]),
  dalston: P('dalston', [['brick', 0.62], ['stock', 0.24], ['modern', 0.14]], [3, 4], 3.08, 0.56, 'slate', 0.07, 0.05, [6.5, 8.1], [7.0, 8.8]),
  canarywharf: P('canarywharf', [['glass', 0.46], ['modern', 0.38], ['stone', 0.16]], [5, 7], 3.35, 0.36, 'flat', 0.56, 0.04, [8.4, 9.8], [8.8, 10.4], ['glass', 'modern', 'stone']),
  whitechapel: P('whitechapel', [['brick', 0.58], ['stock', 0.26], ['modern', 0.16]], [3, 4], 3.1, 0.58, 'slate', 0.06, 0.05, [6.6, 8.2], [7.2, 8.8]),
  bermondsey: P('bermondsey', [['brick', 0.64], ['stock', 0.22], ['modern', 0.14]], [3, 4], 3.1, 0.48, 'slate', 0.07, 0.06, [6.8, 8.4], [7.4, 9.0]),
  lambeth: P('lambeth', [['brick', 0.54], ['stock', 0.26], ['stucco', 0.2]], [3, 4], 3.1, 0.5, 'mixed', 0.05, 0.05, [6.7, 8.3], [7.2, 8.8]),
  elephantcastle: P('elephantcastle', [['brick', 0.46], ['modern', 0.32], ['stone', 0.22]], [3, 5], 3.2, 0.5, 'flat', 0.16, 0.05, [7.2, 8.8], [7.6, 9.2], ['modern', 'glass', 'brick']),
  vauxhall: P('vauxhall', [['brick', 0.48], ['modern', 0.3], ['stone', 0.22]], [3, 5], 3.2, 0.48, 'flat', 0.12, 0.05, [7.2, 8.8], [7.6, 9.2], ['modern', 'glass', 'stone']),
  // ---- inner London ----
  hammersmith: P('hammersmith', [['brick', 0.54], ['stucco', 0.24], ['stock', 0.22]], [3, 4], 3.1, 0.54, 'mixed', 0.06, 0.05, [6.6, 8.2], [7.2, 8.8]),
  greenwich: P('greenwich', [['brick', 0.48], ['stucco', 0.28], ['stone', 0.24]], [3, 4], 3.15, 0.52, 'mixed', 0.05, 0.06, [6.7, 8.3], [7.2, 9.0]),
  stratford: P('stratford', [['brick', 0.48], ['modern', 0.3], ['stock', 0.22]], [3, 5], 3.2, 0.52, 'flat', 0.16, 0.05, [7.0, 8.6], [7.4, 9.2], ['modern', 'glass', 'brick']),
  brixton: P('brixton', [['brick', 0.6], ['stock', 0.24], ['stucco', 0.16]], [3, 4], 3.1, 0.6, 'mixed', 0.05, 0.05, [6.6, 8.2], [7.2, 8.8]),
  peckham: P('peckham', [['brick', 0.62], ['stock', 0.24], ['modern', 0.14]], [3, 4], 3.08, 0.56, 'slate', 0.05, 0.05, [6.6, 8.2], [7.2, 8.8]),
  clapham: P('clapham', [['brick', 0.5], ['stucco', 0.3], ['stock', 0.2]], [3, 4], 3.12, 0.5, 'mixed', 0.04, 0.06, [6.8, 8.4], [7.4, 9.0]),
  battersea: P('battersea', [['brick', 0.56], ['stock', 0.24], ['modern', 0.2]], [3, 4], 3.1, 0.46, 'slate', 0.07, 0.06, [6.8, 8.4], [7.4, 9.0]),
  fulham: P('fulham', [['brick', 0.52], ['stucco', 0.28], ['stock', 0.2]], [3, 4], 3.1, 0.48, 'mixed', 0.04, 0.06, [6.8, 8.4], [7.4, 9.0]),
  kentishtown: P('kentishtown', [['brick', 0.58], ['stucco', 0.26], ['stock', 0.16]], [3, 4], 3.08, 0.56, 'mixed', 0.04, 0.05, [6.5, 8.1], [7.0, 8.8]),
  hampstead: P('hampstead', [['brick', 0.5], ['stucco', 0.34], ['stock', 0.16]], [3, 4], 3.15, 0.42, 'mixed', 0.04, 0.08, [7.0, 8.6], [7.4, 9.2]),
  highgate: P('highgate', [['brick', 0.52], ['stucco', 0.32], ['stone', 0.16]], [3, 4], 3.15, 0.38, 'mixed', 0.04, 0.08, [7.0, 8.6], [7.4, 9.2]),
  richmond: P('richmond', [['brick', 0.5], ['stucco', 0.34], ['stock', 0.16]], [2, 3], 3.1, 0.46, 'mixed', 0.03, 0.08, [6.8, 8.4], [7.2, 8.8]),
};

const DEFAULT_PROFILE = P('default', [['brick', 0.44], ['stock', 0.26], ['stucco', 0.18], ['stone', 0.08], ['modern', 0.04]], [3, 4], 3.1, 0.44, 'mixed', 0.05, 0.06, [6.6, 8.2], [7.2, 8.8]);
const SUBURB_PROFILE = P('suburb', [['brick', 0.52], ['stock', 0.32], ['stucco', 0.16]], [2, 3], 2.95, 0.24, 'mixed', 0.02, 0.1, [6.4, 8.0], [7.0, 8.6]);

function lower(s: string): string {
  return s.toLowerCase().replace(/[^a-z]/g, '');
}

const BY_NAME: Record<string, DistrictProfile> = {};
for (const k of Object.keys(PROFILES)) BY_NAME[k] = PROFILES[k];
for (const d of DISTRICTS) {
  const k = lower(d.name);
  if (BY_NAME[k]) BY_NAME[k].key = k;
}

/** Profile for a named district with a tier fallback (0 central, 1 inner, 2 outer town). */
export function profileForDistrict(name: string, tier = 1): DistrictProfile {
  const k = lower(name);
  if (BY_NAME[k]) return BY_NAME[k];
  // a few districts share a family look
  if (k.includes('westminster') || k.includes('chelsea') || k.includes('kensington')) return PROFILES.kensington;
  if (k.includes('city')) return PROFILES.city;
  return tier === 2 ? SUBURB_PROFILE : tier === 0 ? DEFAULT_PROFILE : PROFILES.camden;
}

/**
 * Profile for a world position. Outer London (more than ~560 m from the centre) relaxes into
 * two-storey suburban terraces, with parades only near town centres.
 */
export function profileAt(x: number, z: number): DistrictProfile {
  const d = districtAt(x, z);
  const base = profileForDistrict(d.name, d.tier);
  const r = Math.hypot(x - 8, z - 16);
  if (r > 620 && base.key !== 'city' && base.key !== 'canarywharf' && base.key !== 'stratford') {
    return { ...SUBURB_PROFILE, key: base.key + ':suburb', shopP: base.shopP * 0.5, walls: base.walls.length ? base.walls : SUBURB_PROFILE.walls, floorH: 3.0 };
  }
  return base;
}

/* ------------------------------------------------------------------ */
/* Street runs: merge OSM road fragments into whole streets            */
/* ------------------------------------------------------------------ */

/**
 * One continuous stretch of street: several tiny OpenStreetMap ways merged end to end when they
 * share an endpoint, have the same class/width and continue in a similar direction. The London
 * map stores most streets as many 2-10 m pieces, sometimes twice (parallel ways offset by 0-3 m),
 * so terraces and road ribbons are laid out along runs instead of single fragments.
 */
export interface StreetRun {
  pts: { x: number; z: number }[];
  cum: number[];
  /** Carriageway width at each point (m), interpolated along the run. */
  ws: number[];
  len: number;
  cls: number;
  /** How many OSM ways were merged into this run. */
  parts: number;
  /** The OSM ways (chains) that make up this run. */
  chainSet: Set<RoadChain>;
  /** True when this run is a duplicate of an earlier, equivalent run (not drawn, no houses). */
  dropped: boolean;
  /** Outer kerb of the whole street corridor at each vertex, measured from the run centre line. */
  envPos: number[];
  envNeg: number[];
}

const RUN_CELL = 2;

function runKey(x: number, z: number): number {
  return (Math.round(x / RUN_CELL) + 4096) * 8192 + (Math.round(z / RUN_CELL) + 4096);
}

/** Direction pointing outward through endpoint `end` (0 = first point, 1 = last point). */
function outDir(c: RoadChain, end: 0 | 1): [number, number] {
  const n = c.pts.length;
  const a = end === 1 ? c.pts[n - 2] : c.pts[1];
  const b = end === 1 ? c.pts[n - 1] : c.pts[0];
  const dx = b.x - a.x, dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** Minimum length of a way that is still treated as a street (shorter pieces are map debris). */
export const MIN_ROAD_LEN = 2.2;

/* Module-level results of the last buildStreetRuns() call (the map is built once per session). */
const chainWiden = new WeakMap<RoadChain, number>();
const twinChainSet = new WeakSet<RoadChain>();
let runsBuilt = false;

/** Extra half-width (m) a kept road ribbon needs so that it covers its whole street corridor. */
export function roadWiden(c: RoadChain): number {
  return chainWiden.get(c) ?? 0;
}

/** True for a way that duplicates an earlier run's corridor (its lane is already drawn there). */
export function isTwinRoad(c: RoadChain): boolean {
  return twinChainSet.has(c);
}

const tinyRoadSet = new WeakSet<RoadChain>();
const markedRoadSet = new WeakSet<RoadChain>();

/** True for a way that should not be drawn: micro fragments, or stray residential stubs under 7 m. */
export function isRoadDebris(c: RoadChain): boolean {
  if (c.cls > 6) return false;
  return c.len < MIN_ROAD_LEN || tinyRoadSet.has(c);
}

/** True for ways on a real street (run of 16 m or more): these ribbons carry lane markings. */
export function hasMarkings(c: RoadChain): boolean {
  return markedRoadSet.has(c);
}

/** Merge the drivable road network (classes 0-6) into continuous street runs. */
export function buildStreetRuns(chains: RoadChain[] = roadChains()): StreetRun[] {
  const minor: number[] = [];
  const ends = new Map<number, { ci: number; end: 0 | 1 }[]>();
  const addEnd = (ci: number, end: 0 | 1, x: number, z: number) => {
    const k = runKey(x, z);
    let l = ends.get(k);
    if (!l) ends.set(k, (l = []));
    l.push({ ci, end });
  };
  for (let ci = 0; ci < chains.length; ci++) {
    const c = chains[ci];
    if (c.cls > 6 || c.len < MIN_ROAD_LEN || c.pts.length < 2) continue;
    minor.push(ci);
    addEnd(ci, 0, c.pts[0].x, c.pts[0].z);
    addEnd(ci, 1, c.pts[c.pts.length - 1].x, c.pts[c.pts.length - 1].z);
  }
  const endsNear = (x: number, z: number) => {
    const out: { ci: number; end: 0 | 1 }[] = [];
    const cx = Math.round(x / RUN_CELL), cz = Math.round(z / RUN_CELL);
    for (let ix = cx - 2; ix <= cx + 2; ix++) {
      for (let iz = cz - 2; iz <= cz + 2; iz++) {
        const l = ends.get((ix + 4096) * 8192 + (iz + 4096));
        if (l) for (const e of l) out.push(e);
      }
    }
    return out;
  };
  const isMinor = (c: RoadChain) => c.cls === 4 || c.cls === 5;
  const compatible = (a: RoadChain, b: RoadChain): boolean =>
    Math.abs(a.w - b.w) <= 2.6 && (a.cls === b.cls || (isMinor(a) && isMinor(b)));
  const visited = new Uint8Array(chains.length);
  const runOf = new Int32Array(chains.length).fill(-1);
  const runs: StreetRun[] = [];
  const MAX_PARTS = 90;
  const MAX_LEN = 420;

  for (const startCi of minor) {
    if (visited[startCi]) continue;
    const c0 = chains[startCi];
    const inRun = new Set<number>([startCi]);
    visited[startCi] = 1;
    let pts: { x: number; z: number }[] = c0.pts.map((p) => ({ x: p.x, z: p.z }));
    let ws: number[] = c0.pts.map(() => c0.w);
    let parts = 1;
    let total = c0.len;
    const fwdDir = (): [number, number] => {
      const a = pts[pts.length - 2], b = pts[pts.length - 1];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    const backDir = (): [number, number] => {
      const a = pts[1], b = pts[0];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    // extend forward
    for (let step = 0; step < MAX_PARTS && parts < MAX_PARTS && total < MAX_LEN; step++) {
      const J = pts[pts.length - 1];
      const fd = fwdDir();
      let best: { ci: number; end: 0 | 1; score: number } | null = null;
      for (const e of endsNear(J.x, J.z)) {
        if (inRun.has(e.ci) || visited[e.ci]) continue;
        const x = chains[e.ci];
        if (!compatible(c0, x)) continue;
        const ex = e.end === 1 ? x.pts[x.pts.length - 1] : x.pts[0];
        if (Math.hypot(ex.x - J.x, ex.z - J.z) > 1.9) continue;
        const od = outDir(x, e.end);
        const score = -(fd[0] * od[0] + fd[1] * od[1]); // want od opposite to forward travel
        if (score > 0.5 && (!best || score > best.score)) best = { ci: e.ci, end: e.end, score };
      }
      if (!best) break;
      const x = chains[best.ci];
      const seq = best.end === 0 ? x.pts.slice(1) : x.pts.slice(0, -1).reverse();
      for (const p of seq) {
        pts.push({ x: p.x, z: p.z });
        ws.push(x.w);
      }
      inRun.add(best.ci);
      visited[best.ci] = 1;
      parts++;
      total += x.len;
    }
    // extend backward
    for (let step = 0; step < MAX_PARTS && parts < MAX_PARTS && total < MAX_LEN; step++) {
      const J = pts[0];
      const bd = backDir(); // points backward out of the run head
      let best: { ci: number; end: 0 | 1; score: number } | null = null;
      for (const e of endsNear(J.x, J.z)) {
        if (inRun.has(e.ci) || visited[e.ci]) continue;
        const y = chains[e.ci];
        if (!compatible(c0, y)) continue;
        const ey = e.end === 1 ? y.pts[y.pts.length - 1] : y.pts[0];
        if (Math.hypot(ey.x - J.x, ey.z - J.z) > 1.9) continue;
        const od = outDir(y, e.end); // travel direction of y arriving at its endpoint
        const score = -(od[0] * bd[0] + od[1] * bd[1]); // y should arrive moving opposite to backDir
        if (score > 0.5 && (!best || score > best.score)) best = { ci: e.ci, end: e.end, score };
      }
      if (!best) break;
      const y = chains[best.ci];
      // prepend y oriented to end at the joint: end 1 → natural order, end 0 → reversed
      const seq = (best.end === 1 ? y.pts : y.pts.slice().reverse()).slice(0, -1);
      const addPts = seq.map((p) => ({ x: p.x, z: p.z }));
      pts = addPts.concat(pts);
      ws = seq.map(() => y.w).concat(ws);
      inRun.add(best.ci);
      visited[best.ci] = 1;
      parts++;
      total += y.len;
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const len = cum[cum.length - 1];
    if (len < MIN_ROAD_LEN) continue;
    const chainSet = new Set<RoadChain>();
    for (const i of inRun) {
      chainSet.add(chains[i]);
      runOf[i] = runs.length;
    }
    const hw = ws.map((w) => w / 2);
    runs.push({ pts, cum, ws, len, cls: c0.cls, parts, chainSet, dropped: false, envPos: hw.slice(), envNeg: hw.slice() });
  }
  finishRuns(runs, chains);
  runsBuilt = true;
  return runs;
}

/**
 * Corridor pass over merged runs:
 *   1. Twins: the map holds near-duplicate parallel ways per street. A run whose carriageway
 *      overlaps an earlier run at most samples is marked dropped and folded into that run's
 *      corridor; only the surviving run draws the street and builds houses.
 *   2. Envelope: for every surviving run, the outer kerb on each side is the farthest kerb of any
 *      way in its corridor. Ribbons are widened to it (passed as `widen`), terraces are set out
 *      from it, and the outer half-width is stored in roadWiden() for those ways.
 */
function finishRuns(runs: StreetRun[], chains: RoadChain[]): void {
  interface Probe { r: number; x: number; z: number; tx: number; tz: number; hw: number }
  const CELL = 12;
  const key = (ix: number, iz: number) => (ix + 2048) * 4096 + (iz + 2048);
  const grid = new Map<number, Probe[]>();
  const probeAt = (run: StreetRun, r: number, i: number): Probe => {
    const n = run.pts.length;
    const p = run.pts[i];
    const a = run.pts[Math.max(0, i - 1)], b = run.pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    return { r, x: p.x, z: p.z, tx, tz, hw: run.ws[i] / 2 };
  };
  // probe points every ~4 m along every run
  for (let ri = 0; ri < runs.length; ri++) {
    const run = runs[ri];
    const n = run.pts.length;
    let nextArc = 0;
    for (let i = 0; i < n; i++) {
      if (i < n - 1 && run.cum[i] < nextArc) continue;
      nextArc = run.cum[i] + 4;
      const pr = probeAt(run, ri, i);
      const k = key(Math.floor(pr.x / CELL), Math.floor(pr.z / CELL));
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push(pr);
    }
  }
  // ---- 1. twin votes ----
  const S = 4;
  const votesOf: Map<number, number>[] = runs.map(() => new Map<number, number>());
  for (let ri = 0; ri < runs.length; ri++) {
    const run = runs[ri];
    const n = run.pts.length;
    const votes = votesOf[ri];
    for (let k = 0; k < S; k++) {
      const i = Math.round((k * (n - 1)) / (S - 1));
      const me = probeAt(run, ri, i);
      const cx = Math.floor(me.x / CELL), cz = Math.floor(me.z / CELL);
      const voted = new Set<number>();
      for (let ix = cx - 1; ix <= cx + 1; ix++) {
        for (let iz = cz - 1; iz <= cz + 1; iz++) {
          const l = grid.get(key(ix, iz));
          if (!l) continue;
          for (const o of l) {
            if (o.r === ri || voted.has(o.r)) continue;
            if (Math.abs(me.tx * o.tx + me.tz * o.tz) < 0.78) continue; // not parallel
            const rx = o.x - me.x, rz = o.z - me.z;
            const perp = Math.abs(rx * me.tz - rz * me.tx); // lateral gap between the centre lines
            if (perp > me.hw + o.hw + 1.2) continue; // not overlapping / touching our carriageway
            const along = Math.abs(rx * me.tx + rz * me.tz);
            if (along > 6 + perp * 0.7) continue; // same cross-section of the street
            voted.add(o.r);
            votes.set(o.r, (votes.get(o.r) || 0) + 1);
          }
        }
      }
    }
  }
  const corridorOf = runs.map((_, ri) => ri);
  for (let ri = 0; ri < runs.length; ri++) {
    let bestOther = -1, bestV = 0;
    for (const [other, v] of votesOf[ri]) {
      if (other < ri && v >= 3 && !runs[other].dropped && v > bestV && (runs[other].cls === runs[ri].cls || (runs[other].cls >= 4 && runs[other].cls <= 5 && runs[ri].cls >= 4 && runs[ri].cls <= 5))) {
        bestV = v;
        bestOther = other;
      }
    }
    if (bestOther >= 0) {
      runs[ri].dropped = true;
      corridorOf[ri] = corridorOf[bestOther];
    }
  }
  // corridor membership: every way of a dropped run is a twin of its surviving corridor
  const corridorChains: RoadChain[][] = runs.map(() => []);
  for (let ri = 0; ri < runs.length; ri++) {
    const cid = corridorOf[ri];
    for (const c of runs[ri].chainSet) {
      corridorChains[cid].push(c);
      if (runs[ri].dropped) twinChainSet.add(c);
    }
  }
  // ---- 2. envelope of each surviving corridor ----
  for (let ri = 0; ri < runs.length; ri++) {
    const run = runs[ri];
    if (run.dropped) continue;
    const n = run.pts.length;
    const cset = corridorChains[ri];
    if (cset.length > run.chainSet.size) {
      const envPos = run.envPos, envNeg = run.envNeg;
      for (let i = 0; i < n; i++) {
        const p = run.pts[i];
        const a = run.pts[Math.max(0, i - 1)], b = run.pts[Math.min(n - 1, i + 1)];
        let tx = b.x - a.x, tz = b.z - a.z;
        const tl = Math.hypot(tx, tz) || 1;
        tx /= tl; tz /= tl;
        const hwOwn = run.ws[i] / 2;
        for (const c of cset) {
          if (run.chainSet.has(c)) continue;
          // closest segment of the twin way to this vertex, with its tangent and foot point
          let best = 1e9, sx = 0, sz = 0, fx = 0, fz = 0;
          for (let si = 0; si + 1 < c.pts.length; si++) {
            const q0 = c.pts[si], q1 = c.pts[si + 1];
            const dx = q1.x - q0.x, dz = q1.z - q0.z;
            const L2 = dx * dx + dz * dz || 1e-9;
            let t = ((p.x - q0.x) * dx + (p.z - q0.z) * dz) / L2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const px = q0.x + dx * t, pz = q0.z + dz * t;
            const d = Math.hypot(p.x - px, p.z - pz);
            if (d < best) {
              best = d;
              const l = Math.sqrt(L2);
              sx = dx / l; sz = dz / l;
              fx = px; fz = pz;
            }
          }
          if (best > hwOwn + c.w / 2 + 2.4) continue;
          if (Math.abs(tx * sx + tz * sz) < 0.68) continue; // a crossing street is not part of the corridor
          const off = (fx - p.x) * tz + (fz - p.z) * -tx; // positive = +side = (tz, -tx)
          const ext = Math.abs(off) + c.w / 2;
          if (off >= 0) {
            if (ext > envPos[i]) envPos[i] = ext;
          } else if (ext > envNeg[i]) envNeg[i] = ext;
        }
      }
    }
    // widen every surviving way so that its ribbon covers the whole corridor
    const nPts = run.pts.length;
    for (const c of run.chainSet) {
      const mx = c.pts[c.pts.length >> 1].x, mz = c.pts[c.pts.length >> 1].z;
      let bi = 0, bd = 1e18;
      for (let i = 0; i < nPts; i++) {
        const d = (run.pts[i].x - mx) * (run.pts[i].x - mx) + (run.pts[i].z - mz) * (run.pts[i].z - mz);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const env = Math.max(run.envPos[bi], run.envNeg[bi]);
      chainWiden.set(c, Math.max(0, env - c.w / 2 - 0.02));
    }
  }
  // classify kept ways for drawing: stray stubs (< 7 m residential/tertiary runs) are hidden as debris,
  // real streets (runs of 16 m or more) carry lane markings, everything in between is plain tarmac
  for (let ri = 0; ri < runs.length; ri++) {
    const run = runs[ri];
    if (run.dropped) continue;
    const isMinor = run.cls === 4 || run.cls === 5;
    for (const c of run.chainSet) {
      if (isMinor && run.len < 7) tinyRoadSet.add(c);
      if (run.len >= 16) markedRoadSet.add(c);
    }
  }
  void chains;
  void runsBuilt;
}

/** Width of a run at arc length s (linear between points). */
export function runWidthAt(run: StreetRun, s: number): number {
  let lo = 0, hi = run.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (run.cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const span = run.cum[hi] - run.cum[lo] || 1;
  const t = Math.max(0, Math.min(1, (s - run.cum[lo]) / span));
  return run.ws[lo] + (run.ws[hi] - run.ws[lo]) * t;
}

/** Outer kerb distance (m) of a surviving run's corridor at arc length s on side +1 / -1. */
export function runKerbAt(run: StreetRun, s: number, side: 1 | -1): number {
  const arr = side > 0 ? run.envPos : run.envNeg;
  let hi = 1;
  while (hi < run.cum.length && run.cum[hi] < s) hi++;
  if (hi >= run.cum.length) return arr[arr.length - 1];
  const lo = hi - 1;
  const span = run.cum[hi] - run.cum[lo] || 1;
  const t = Math.max(0, Math.min(1, (s - run.cum[lo]) / span));
  return arr[lo] + (arr[hi] - arr[lo]) * t;
}

/* ------------------------------------------------------------------ */
/* Lane index: the carriageways that matter for placing houses         */
/* ------------------------------------------------------------------ */

/**
 * Spatial index of real carriageways: surviving ways (class 0-5) at least 5 m long. Duplicate
 * twin ways are left out (they are part of the corridor already represented by their surviving
 * run), and so are sub-5 m stubs and service aisles (class 6): a terrace may stand over that
 * map debris, but never on a street.
 */
export interface LaneIndex {
  cell: number;
  grid: Map<number, RoadChain[]>;
}

export interface LaneHit {
  dist: number;
  x: number;
  z: number;
  w: number;
  cls: number;
  len: number;
  chain: RoadChain;
}

let laneIndexCache: LaneIndex | null = null;

const laneKey = (ix: number, iz: number) => (ix + 2048) * 4096 + (iz + 2048);

/** Build (and cache) the lane index from the loaded road network. */
export function buildLaneIndex(chains: RoadChain[] = roadChains()): LaneIndex {
  if (laneIndexCache) return laneIndexCache;
  const cell = 14;
  const grid = new Map<number, RoadChain[]>();
  for (const c of chains) {
    if (c.cls > 5 || c.len < 5 || c.pts.length < 2 || twinChainSet.has(c)) continue;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const q of c.pts) {
      if (q.x < minX) minX = q.x;
      if (q.x > maxX) maxX = q.x;
      if (q.z < minZ) minZ = q.z;
      if (q.z > maxZ) maxZ = q.z;
    }
    const x0 = Math.floor(minX / cell), x1 = Math.floor(maxX / cell), z0 = Math.floor(minZ / cell), z1 = Math.floor(maxZ / cell);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = laneKey(ix, iz);
        let l = grid.get(k);
        if (!l) grid.set(k, (l = []));
        l.push(c);
      }
    }
  }
  laneIndexCache = { cell, grid };
  return laneIndexCache;
}

/** Nearest indexed carriageway within `radius` metres of (x, z), or null. */
export function nearestLane(idx: LaneIndex, x: number, z: number, radius: number): LaneHit | null {
  const cell = idx.cell;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  const reach = Math.ceil(radius / cell);
  let best: LaneHit | null = null;
  let bestD = radius;
  const seen = new Set<RoadChain>();
  for (let ix = cx - reach; ix <= cx + reach; ix++) {
    for (let iz = cz - reach; iz <= cz + reach; iz++) {
      const l = idx.grid.get(laneKey(ix, iz));
      if (!l) continue;
      for (const c of l) {
        if (seen.has(c)) continue;
        seen.add(c);
        let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
        for (const q of c.pts) {
          if (q.x < minX) minX = q.x;
          if (q.x > maxX) maxX = q.x;
          if (q.z < minZ) minZ = q.z;
          if (q.z > maxZ) maxZ = q.z;
        }
        if (x < minX - radius || x > maxX + radius || z < minZ - radius || z > maxZ + radius) continue;
        for (let si = 0; si + 1 < c.pts.length; si++) {
          const a = c.pts[si], b = c.pts[si + 1];
          const dx = b.x - a.x, dz = b.z - a.z;
          const L2 = dx * dx + dz * dz || 1e-9;
          let t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const px = a.x + dx * t, pz = a.z + dz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < bestD) {
            bestD = d;
            best = { dist: d, x: px, z: pz, w: c.w, cls: c.cls, len: c.len, chain: c };
          }
        }
      }
    }
  }
  return best;
}
