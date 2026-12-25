/* Pass 10/11 procedural city assembly rules: street furniture for streamed London chunks.
 *
 * The rules protect three things before a prop is allowed in:
 *   1. drivable lanes  - the prop keeps at least 0.95 m off the carriageway of EVERY nearby street
 *      and always stands ON the pavement strip (kerb offset 1.6 m, pavement is 2.4 m wide)
 *   2. junction sightlines - tall and wide props (lamps, bus shelters, flags) are refused on
 *      junction corners (another street within 2.6 m) and at both ends of short streets
 *   3. pavements and doors - props sit 1.6 m out from the kerb, never inside a collider or near
 *      the river, and keep a spacing gap (3.0 m for bins/bollards, 5 m for the other props)
 * Placement is deterministic from the chunk and street coordinates, so a chunk looks the same
 * every time it streams back in. All colours come from styleLock.ts (one palette + roughness).
 *
 * Pass 11: bus shelters, A-boards, planters and union flags added; density nearly doubled
 * (high: 30 props / 15 m step, low: 18 / 19 m) and both kerbs are furnished on every street.
 * Pass 11 fix: prop mix rebalanced (lamps, bins, bollards, benches, planters first) and landmark
 * pieces (phone box, post box, bus shelter, flag) get a minimum same-kind spacing per chunk.
 */
import type { RoadChain } from './londonGeo';
import { PALETTE } from './styleLock';

export type PropKind = 'lamp' | 'bin' | 'bench' | 'postbox' | 'phonebox' | 'bollard' | 'busstop' | 'aboard' | 'planter' | 'flag';

export interface PropPlacement {
  kind: PropKind;
  x: number;
  z: number;
  yaw: number;
  side: 1 | -1;
  s: number;
}

export interface AssemblyInput {
  chains: RoadChain[];
  /** Nearest road hit at a point (used to keep every carriageway clear and to find junction corners). */
  nearRoad: (x: number, z: number) => { dist: number; w: number; cls: number; ci: number; chain: RoadChain } | null;
  /** Extra half-width (m) of a street's drawn ribbon (pass 11 corridor widen; default 0). */
  widen?: (c: RoadChain) => number;
  /** True when a building / prop collider occupies the point (r metres). */
  blocked: (x: number, z: number, r: number) => boolean;
  /** Distance to the Thames centreline. */
  riverNear: (x: number, z: number, r: number) => number;
  ix: number;
  iz: number;
  cs: number;
  quality: 'high' | 'low';
}

/** Tall props: refused on junction corners and street ends. */
const TALL: PropKind[] = ['lamp', 'busstop', 'flag'];
/** Wide props: need a clear stretch of kerb for the shelter roof / sign. */
const WIDE: PropKind[] = ['busstop'];

export function isTallProp(kind: PropKind): boolean {
  return TALL.includes(kind);
}

/** Atlas swatch order (index -> palette key) shared with the London builder. 4 x 4 = 16 swatches. */
export const PROP_SWATCHES: (keyof typeof PALETTE)[] = [
  'castIron', // 0
  'paintCream', // 1
  'paintGreen', // 2
  'paintRed', // 3
  'wood', // 4
  'paintYellow', // 5
  'paintBlue', // 6
  'roofSlate', // 7 dark glass / shelter roof / chalkboard
  'brick', // 8
  'stucco', // 9
  'stone', // 10
  'plate', // 11 poster / timetable / gold finial
  'busRed', // 12
  'leaf', // 13 planter greenery
  'glass', // 14 blue-grey glass
  'pavement', // 15 pale slab
];
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 4;

/** Kerb-to-prop offset in metres (props stand on the 2.4 m pavement strip). */
export const KERB_OFFSET = 1.6;

function hash2(x: number, z: number, salt: number): number {
  let h = Math.imul((Math.round(x * 13) + salt * 31) | 0, 2654435761) ^ Math.imul((Math.round(z * 17) + salt * 7) | 0, 40503);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

function pickKind(r: number, nearJunction: boolean, cls: number, h: number): PropKind {
  if (nearJunction) {
    // corners get low furniture only
    if (r < 0.5) return 'bollard';
    if (r < 0.78) return 'bin';
    return 'planter';
  }
  // Pass 11 fix: every-kerb furniture mix weighted to the everyday pieces (lamps, bins, bollards,
  // benches, planters); phone boxes are now a rare sight, not a red row down the street.
  if (r < 0.2) return 'lamp';
  if (r < 0.32) return 'bin';
  if (r < 0.42) return 'bench';
  if (r < 0.54) return 'bollard';
  if (r < 0.63) return 'planter';
  // A-boards on streets likely to have shopfronts
  if (r < 0.72) return cls <= 5 ? 'aboard' : 'bin';
  // bus shelters on through streets (primary, secondary, tertiary) and main residential roads
  if (r < 0.79) return cls <= 5 ? 'busstop' : 'planter';
  if (r < 0.84) return 'postbox';
  // union flags over parades / main streets
  if (r < 0.928) return (h >> 3) % 3 !== 0 ? 'flag' : 'planter';
  if (r < 0.94) return cls <= 4 ? 'phonebox' : 'bin';
  return 'bollard';
}

/** Minimum distance between two props of the same landmark kind inside one chunk (m). */
const RARE_SPACING: Partial<Record<PropKind, number>> = {
  phonebox: 120,
  postbox: 55,
  busstop: 50,
  flag: 30,
  aboard: 16,
};
const RARE_ORDER: PropKind[] = ['phonebox', 'postbox', 'busstop', 'flag', 'aboard'];

function spacing(kind: PropKind): number {
  switch (kind) {
    case 'bin':
    case 'bollard':
      return 3.0;
    case 'aboard':
    case 'planter':
      return 5.0;
    case 'busstop':
      return 11.0;
    case 'flag':
    case 'postbox':
    case 'phonebox':
    case 'bench':
    case 'lamp':
    default:
      return 6.0;
  }
}

/** Footprint radius used for the building/collider clearance test. */
export function propRadius(kind: PropKind): number {
  if (kind === 'busstop') return 0.95;
  if (kind === 'bench') return 0.55;
  if (kind === 'lamp' || kind === 'flag') return 0.5;
  if (kind === 'planter') return 0.45;
  return 0.42;
}

/** Rule-based street furniture placements for one chunk. */
export function assembleChunkProps(inp: AssemblyInput): PropPlacement[] {
  const out: PropPlacement[] = [];
  const cap = inp.quality === 'high' ? 30 : 18;
  const step = inp.quality === 'high' ? 15 : 19;
  const chains = inp.chains;
  if (!chains.length) return out;

  // visit streets in a stable shuffled order so the cap does not always favour the first chain
  const order = chains.map((c, i) => ({ c, i, h: hash2(c.pts[0].x, c.pts[0].z, inp.ix * 7 + inp.iz * 13) }));
  order.sort((a, b) => a.h - b.h);

  for (const { c, i, h: baseH } of order) {
    if (out.length >= cap) break;
    if (c.len < 7) continue;
    if (c.cls !== 4 && c.cls !== 5 && c.cls !== 3 && c.cls !== 2) continue;
    let side: 1 | -1 = (baseH & 1) === 0 ? 1 : -1;
    const phase = 5 + (baseH % 6);
    let k = 0;
    for (let s = phase; s <= c.len - 5 && out.length < cap; s += step, k++) {
      // furnish BOTH kerbs: alternate the side every step (lamps are already symmetric)
      const curSide: 1 | -1 = k % 2 === 0 ? side : side === 1 ? -1 : 1;
      const h = hash2(baseH + k * 37, s, inp.ix * 3 + inp.iz * 5);
      // find point + tangent at arc s
      let si = 0;
      while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
      const a = c.pts[si], b = c.pts[si + 1];
      const segL = c.cum[si + 1] - c.cum[si] || 1;
      const t = Math.max(0, Math.min(1, (s - c.cum[si]) / segL));
      const px = a.x + (b.x - a.x) * t;
      const pz = a.z + (b.z - a.z) * t;
      let dx = b.x - a.x, dz = b.z - a.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      // screen-left normal of travel (dz, -dx); side picks the pavement
      const nx = dz * curSide;
      const nz = -dx * curSide;
      // 1) drivable lane protection: 1.6 m out from the (corridor) kerb, inside the 2.4 m pavement strip
      const owK = inp.widen ? inp.widen(c) : 0;
      const off = c.w / 2 + owK + KERB_OFFSET;
      const x = px + nx * off;
      const z = pz + nz * off;
      // 2) keep every other carriageway clear too (junction mouths, angled streets);
      //    less than 2.6 m from another street means a junction corner: sightlines stay open to tall props
      const nr = inp.nearRoad(x, z);
      const nwK = nr && inp.widen ? inp.widen(nr.chain) : 0;
      if (nr && nr.dist < nr.w / 2 + nwK + 0.95) continue;
      // the prop must stand on a pavement, not out in a block interior
      if (nr && nr.dist > nr.w / 2 + nwK + 2.25) continue;
      const nearJunction = !!nr && nr.chain !== c && nr.dist < nr.w / 2 + nwK + 2.6;
      const r = (h % 1000) / 1000;
      const kind = pickKind(r, nearJunction, c.cls, h);
      const tall = isTallProp(kind);
      if (tall && nearJunction) continue;
      if (tall && (s < 5 || c.len - s < 5) && c.len < 14) continue;
      if (WIDE.includes(kind) && (s < 7 || c.len - s < 7)) continue;
      if (inp.riverNear(x, z, 12) < 10) continue;
      // 3) never inside a building / collider, and keep a paving gap around it
      if (inp.blocked(x, z, propRadius(kind))) continue;
      // 4) spacing from already placed props
      let clash = false;
      const gap = spacing(kind);
      for (const o of out) {
        const g = Math.max(gap, spacing(o.kind));
        if (Math.hypot(o.x - x, o.z - z) < g) {
          clash = true;
          break;
        }
      }
      if (!clash) {
        // 5) landmark pieces stay rare: one phone box / post box / shelter / flag group per stretch
        const rare = RARE_SPACING[kind] || 0;
        if (rare > 0) {
          for (const o of out) {
            if (o.kind === kind && Math.hypot(o.x - x, o.z - z) < rare) {
              clash = true;
              break;
            }
          }
          // a second-rate choice fills the gap instead of leaving bare kerb
          if (!clash && kind === 'phonebox' && out.filter((o) => o.kind === 'phonebox').length >= 1) clash = true;
        }
      }
      if (clash) continue;
      // yaw: face the street (lamp arm reaches over the carriageway, shelter opens to the road)
      const yaw = Math.atan2(-nx, -nz);
      out.push({ kind, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw: Math.round(yaw * 1000) / 1000, side: curSide, s });
    }
    void i;
  }
  return out;
}

/** Human-readable summary for the automated test loop. */
export function propStats(list: PropPlacement[]): Record<string, number> {
  const s: Record<string, number> = { total: list.length };
  for (const p of list) s[p.kind] = (s[p.kind] || 0) + 1;
  return s;
}
