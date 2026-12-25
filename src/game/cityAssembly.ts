/* Pass 10 procedural city assembly rules: street furniture for streamed London chunks.
 *
 * The rules protect three things before a prop is allowed in:
 *   1. drivable lanes  - the prop keeps at least 0.95 m off the carriageway of EVERY nearby street
 *   2. junction sightlines - lamps (the only tall prop) are refused on junction corners (another
 *      street within 2.6 m) and at both ends of short streets; corners get bollards / bins only
 *   3. pavements and doors - props sit 1.55 m out from the kerb, never inside a collider or near
 *      the river, and keep a spacing gap (3.2 m for bins/bollards, 6 m for the other props)
 * Placement is deterministic from the chunk and street coordinates, so a chunk looks the same
 * every time it streams back in. All colours come from styleLock.ts (one palette + roughness).
 */
import type { RoadChain } from './londonGeo';
import { PALETTE } from './styleLock';

export type PropKind = 'lamp' | 'bin' | 'bench' | 'postbox' | 'phonebox' | 'bollard';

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
  /** True when a building / prop collider occupies the point (r metres). */
  blocked: (x: number, z: number, r: number) => boolean;
  /** Distance to the Thames centreline. */
  riverNear: (x: number, z: number, r: number) => number;
  ix: number;
  iz: number;
  cs: number;
  quality: 'high' | 'low';
}

const TALL: PropKind[] = ['lamp'];
const LOW: PropKind[] = ['bin', 'bench', 'postbox', 'phonebox', 'bollard'];

export function isTallProp(kind: PropKind): boolean {
  return TALL.includes(kind);
}

/** Atlas swatch order (index -> palette key) shared with the London builder. */
export const PROP_SWATCHES: (keyof typeof PALETTE)[] = [
  'castIron', // 0
  'paintCream', // 1
  'paintGreen', // 2
  'paintRed', // 3
  'wood', // 4
  'paintYellow', // 5
  'paintBlue', // 6
  'roofSlate', // 7 dark glass / roof
];
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 2;

function hash2(x: number, z: number, salt: number): number {
  let h = Math.imul((Math.round(x * 13) + salt * 31) | 0, 2654435761) ^ Math.imul((Math.round(z * 17) + salt * 7) | 0, 40503);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

function pickKind(r: number, nearJunction: boolean): PropKind {
  if (nearJunction) {
    // corners get low furniture only
    if (r < 0.45) return 'bollard';
    if (r < 0.7) return 'bin';
    return 'bollard';
  }
  if (r < 0.4) return 'lamp';
  if (r < 0.58) return 'bin';
  if (r < 0.74) return 'bench';
  if (r < 0.83) return 'postbox';
  if (r < 0.91) return 'phonebox';
  return 'bollard';
}

/** Rule-based street furniture placements for one chunk. */
export function assembleChunkProps(inp: AssemblyInput): PropPlacement[] {
  const out: PropPlacement[] = [];
  const cap = inp.quality === 'high' ? 16 : 10;
  const step = inp.quality === 'high' ? 21 : 27;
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
    const phase = 6 + (baseH % 7);
    let k = 0;
    for (let s = phase; s <= c.len - 6 && out.length < cap; s += step, k++) {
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
      const nx = dz * side;
      const nz = -dx * side;
      // 1) drivable lane protection: 1.35 m out on the pavement strip (never on the carriageway)
      const off = c.w / 2 + 1.55;
      const x = px + nx * off;
      const z = pz + nz * off;
      // 2) keep every other carriageway clear too (junction mouths, angled streets);
      //    less than 2.5 m from another street means a junction corner: sightlines stay open to tall props
      const nr = inp.nearRoad(x, z);
      if (nr && nr.dist < nr.w / 2 + 0.95) continue;
      const nearJunction = !!nr && nr.chain !== c && nr.dist < nr.w / 2 + 2.6;
      const kind = pickKind((h % 1000) / 1000, nearJunction);
      const tall = isTallProp(kind);
      if (tall && nearJunction) continue;
      if (tall && (s < 6 || c.len - s < 6) && c.len < 14) continue;
      if (inp.riverNear(x, z, 12) < 10) continue;
      // 3) never inside a building / collider, and keep a paving gap around it
      if (inp.blocked(x, z, tall ? 0.55 : 0.45)) continue;
      // 4) spacing from already placed props
      let clash = false;
      const gap = kind === 'bin' || kind === 'bollard' ? 3.2 : 6;
      for (const o of out) {
        if (Math.hypot(o.x - x, o.z - z) < gap) {
          clash = true;
          break;
        }
      }
      if (clash) continue;
      // yaw: face the street (lamp arm reaches over the carriageway)
      const yaw = Math.atan2(-nx, -nz);
      out.push({ kind, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw: Math.round(yaw * 1000) / 1000, side, s });
      // alternate sides for lamps so the street is lit from both kerbs
      if (kind === 'lamp') side = side === 1 ? -1 : 1;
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
