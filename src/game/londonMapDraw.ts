/* London base-map drawing shared by the minimap (pre-rendered) and the full map screen. */
import {
  DISTRICTS,
  LANDMARKS,
  LONDON_BOUND,
  PARKS,
  coveredArea,
  project,
  roadChains,
  stationList,
  thamesWays,
  type RoadChain,
} from './londonGeo';

export const LONDON_EXTENT = LONDON_BOUND + 70;

export interface BaseDrawOpts {
  /** 0 = no labels, otherwise base font size in px. */
  labels?: number;
  /** Width boost for line widths (the full map uses a larger boost than the minimap). */
  boost?: number;
  /** Minimum line width in px. */
  minPx?: number;
  /** Cull rectangle in world units (optional). */
  cull?: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Draw district labels (default with labels > 0). */
  districtNames?: boolean;
  /** Draw major landmark markers + names. */
  landmarks?: boolean;
  /** Draw Underground station roundels (zoom dependent). */
  stations?: boolean;
  /** Draw London borough boundary band / M25 hint. */
  frame?: boolean;
  /** Draw the boundary of the full street-network area (pass 9) with its size label. */
  coverage?: boolean;
  /** Optional colour overrides (the dark minimap uses a dimmer palette). */
  palette?: {
    land?: string;
    park?: string;
    road?: string[];
    thames?: [string, string];
  };
}

// classes: 0 motorway, 1 trunk, 2 primary, 3 secondary (B road), 4 tertiary, 5 residential, 6 service, 7 footway
const ROAD_COLORS = ['#9aa3d6', '#8c96cc', '#7a85bb', '#6671a6', '#555f8f', '#454f79', '#323b5e', '#39415f'];
const ROAD_W = [15, 11, 9, 7, 5.2, 3.2, 2.0, 1.2];

let bbCache: { minX: number; maxX: number; minZ: number; maxZ: number }[] | null = null;

function chainBounds(): { minX: number; maxX: number; minZ: number; maxZ: number }[] {
  if (bbCache) return bbCache;
  const chains = roadChains();
  bbCache = chains.map((c) => {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const p of c.pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { minX, maxX, minZ, maxZ };
  });
  return bbCache;
}

export function resetLondonMapCache() {
  bbCache = null;
}

/** Approximate the M25 ring polygon from the outermost motorway chains, used for the frame tint. */
export function isInsideM25(x: number, z: number): boolean {
  return Math.abs(x) <= LONDON_BOUND && Math.abs(z) <= LONDON_BOUND;
}

export interface Transform {
  sx: (x: number) => number;
  sy: (z: number) => number;
}

/**
 * Draw London's base map: land, parks, the Thames, OSM roads by class, district names,
 * landmarks and Underground roundels. The caller sets up the canvas and background.
 */
export function drawLondonBase(g: CanvasRenderingContext2D, tf: Transform, scale: number, opts: BaseDrawOpts = {}) {
  const { sx, sy } = tf;
  const boost = opts.boost ?? 1;
  const minPx = opts.minPx ?? 0.6;
  const cull = opts.cull;
  const b = LONDON_BOUND;
  const pal = opts.palette || {};
  const roadColors = pal.road ?? ROAD_COLORS;
  const thamesCols = pal.thames ?? ['#1f5687', '#3e8cc9'];

  // urban area inside the M25 (M25 itself is drawn from the motorway chains below)
  g.fillStyle = pal.land ?? '#1a2238';
  const ux0 = sx(-b - 6), ux1 = sx(b + 6), uy0 = sy(-b - 6), uy1 = sy(b + 6);
  g.fillRect(Math.min(ux0, ux1), Math.min(uy0, uy1), Math.abs(ux1 - ux0), Math.abs(uy1 - uy0));
  if (opts.frame) {
    g.strokeStyle = 'rgba(140,160,220,0.22)';
    g.lineWidth = 2;
    g.setLineDash([10, 8]);
    g.strokeRect(Math.min(ux0, ux1), Math.min(uy0, uy1), Math.abs(ux1 - ux0), Math.abs(uy1 - uy0));
    g.setLineDash([]);
  }

  // outer London green belt blobs for texture
  g.fillStyle = pal.park ?? '#16301f';
  for (let i = 0; i < PARKS.length; i++) {
    const pk = PARKS[i];
    const c = project(pk.lat, pk.lon);
    if (cull && (c.x < cull.minX - pk.rx || c.x > cull.maxX + pk.rx || c.z < cull.minZ - pk.rz || c.z > cull.maxZ + pk.rz)) continue;
    const cx = sx(c.x), cy = sy(c.z);
    const rx = pk.rx * scale, rz = pk.rz * scale;
    if (rx < 0.6 || rz < 0.6) continue;
    g.beginPath();
    g.ellipse(cx, cy, rx, rz, 0, 0, Math.PI * 2);
    g.fill();
  }

  // the Thames
  const thames = thamesWays();
  if (thames.length) {
    const tw = Math.max(1.4, 13 * scale * boost);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const pass of [0, 1]) {
      g.strokeStyle = pass === 0 ? thamesCols[0] : thamesCols[1];
      g.lineWidth = pass === 0 ? tw : Math.max(0.8, tw * 0.45);
      g.beginPath();
      for (let i = 0; i < thames.length; i++) {
        const w = thames[i];
        let started = false;
        for (let k = 0; k + 1 < w.length; k += 2) {
          const x = sx(w[k]), y = sy(w[k + 1]);
          if (!started) {
            g.moveTo(x, y);
            started = true;
          } else g.lineTo(x, y);
        }
      }
      g.stroke();
    }
  }

  // roads: minor classes first, major on top
  const chains = roadChains();
  const bb = chainBounds();
  const order = [7, 6, 5, 4, 3, 2, 1, 0];
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const cls of order) {
    const w = ROAD_W[cls];
    // footways and service alleys stay hairline-thin so they never read as streets
    const lw = Math.max(minPx * (cls >= 6 ? 0.55 : 1), w * scale * boost);
    g.strokeStyle = roadColors[cls] ?? roadColors[5];
    g.lineWidth = lw;
    g.beginPath();
    let any = false;
    for (let i = 0; i < chains.length; i++) {
      const c: RoadChain = chains[i];
      if (c.cls !== cls || c.pts.length < 2) continue;
      const q = bb[i];
      if (cull && (q.maxX < cull.minX || q.minX > cull.maxX || q.maxZ < cull.minZ || q.minZ > cull.maxZ)) continue;
      g.moveTo(sx(c.pts[0].x), sy(c.pts[0].z));
      for (let k = 1; k < c.pts.length; k++) g.lineTo(sx(c.pts[k].x), sy(c.pts[k].z));
      any = true;
    }
    if (any) g.stroke();
  }

  // pass 9: boundary of the full street-network area plus its size label
  if (opts.coverage) {
    const cov = coveredArea();
    const bx0 = Math.min(sx(cov.minX), sx(cov.maxX)), bx1 = Math.max(sx(cov.minX), sx(cov.maxX));
    const by0 = Math.min(sy(cov.minZ), sy(cov.maxZ)), by1 = Math.max(sy(cov.minZ), sy(cov.maxZ));
    g.save();
    g.fillStyle = 'rgba(255,196,64,0.05)';
    g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    g.strokeStyle = 'rgba(255,196,64,0.9)';
    g.lineWidth = 2;
    g.setLineDash([9, 6]);
    g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    g.setLineDash([]);
    g.fillStyle = '#ffd166';
    g.strokeStyle = 'rgba(8,10,20,0.92)';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.font = `800 ${Math.max(9, (opts.labels ?? 10) * 0.6)}px 'Segoe UI', Arial, sans-serif`;
    const txt = `FULL STREET NETWORK · ${cov.km2} km² · ${cov.ways.toLocaleString('en-GB')} ROADS`;
    g.strokeText(txt, bx0 + 8, by0 - 5);
    g.fillText(txt, bx0 + 8, by0 - 5);
    g.restore();
  }

  // district names
  const lab = opts.labels ?? 0;
  if (lab > 0 && opts.districtNames !== false) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const d of DISTRICTS) {
      const maxTier = lab >= 14 ? 2 : lab >= 10 ? 1 : 0;
      if (d.tier > maxTier) continue;
      const c = project(d.lat, d.lon);
      if (cull && (c.x < cull.minX || c.x > cull.maxX || c.z < cull.minZ || c.z > cull.maxZ)) continue;
      const x = sx(c.x), y = sy(c.z) - (lab > 0 ? lab * 0.5 : 0);
      g.font = `800 ${lab * (d.tier === 0 ? 1 : d.tier === 1 ? 0.82 : 0.72)}px 'Segoe UI', Arial, sans-serif`;
      g.strokeStyle = 'rgba(7,10,20,0.85)';
      g.lineWidth = Math.max(2, lab * 0.28);
      g.lineJoin = 'round';
      const txt = d.name.toUpperCase();
      g.strokeText(txt, x, y);
      g.fillStyle = d.tier === 0 ? 'rgba(235,240,255,0.72)' : 'rgba(200,212,240,0.52)';
      g.fillText(txt, x, y);
    }
  }

  // major landmarks
  if (opts.landmarks) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const lm of LANDMARKS) {
      const c = project(lm.lat, lm.lon);
      if (cull && (c.x < cull.minX || c.x > cull.maxX || c.z < cull.minZ || c.z > cull.maxZ)) continue;
      const x = sx(c.x), y = sy(c.z);
      g.fillStyle = '#ffd166';
      g.strokeStyle = 'rgba(8,10,20,0.9)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y - 4);
      g.lineTo(x + 4, y);
      g.lineTo(x, y + 4);
      g.lineTo(x - 4, y);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  // Underground roundels when zoomed in
  if (opts.stations && scale > 0.26) {
    const st = stationList();
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    for (let i = 0; i < st.length; i++) {
      const [wx, wz, name] = st[i];
      if (cull && (wx < cull.minX || wx > cull.maxX || wz < cull.minZ || wz > cull.maxZ)) continue;
      const x = sx(wx), y = sy(wz);
      g.strokeStyle = '#e2231a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 4.2, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#2a5bd7';
      g.fillRect(x - 6, y - 1.4, 12, 2.8);
      if (scale > 0.42) {
        g.font = "700 9px 'Segoe UI', Arial, sans-serif";
        g.fillStyle = 'rgba(225,235,255,0.78)';
        g.strokeStyle = 'rgba(6,8,16,0.9)';
        g.lineWidth = 2.5;
        g.lineJoin = 'round';
        g.strokeText(name, x + 8, y);
        g.fillText(name, x + 8, y);
      }
    }
  }
}
