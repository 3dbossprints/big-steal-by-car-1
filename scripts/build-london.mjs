// Build the compact London map data (public/assets/map/london.json) from raw OpenStreetMap
// extracts in .tools/osm/*.json (see .tools/fetch-osm.mjs and .tools/fetch-streets.mjs).
// Data (c) OpenStreetMap contributors, ODbL 1.0.
// Usage: node scripts/build-london.mjs
//
// Pass 9: the full street network of inner London (residential, unclassified, living street,
// service alleys, footways in the centre) plus every major road out to the M25 ring. Road geometry
// follows the OSM shapes closely (no stub or alley dropping, 0.18 unit simplification tolerance)
// and widths come from the real road type and lane count.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const RAW = '.tools/osm';
export const LAT0 = 51.5074;
export const LON0 = -0.1278;
export const K = 4200; // world units per degree latitude (condensed ~1:26 geography, human-scale objects)
const CS = Math.cos((LAT0 * Math.PI) / 180);
const proj = (lat, lon) => [((lon - LON0) * CS * K), -(lat - LAT0) * K];
const r1 = (v) => Math.round(v * 10) / 10;

// Road classes. 1 game unit ~ 1 m visually; widths are the real carriageway widths in metres
// (narrowed a little so two cars still pass on the tightest Victorian side streets).
export const CLASS_INFO = {
  0: { key: 'motorway', name: 'Motorway (M25)' },
  1: { key: 'trunk', name: 'Trunk A road' },
  2: { key: 'primary', name: 'Primary A road' },
  3: { key: 'secondary', name: 'B road' },
  4: { key: 'tertiary', name: 'Tertiary road' },
  5: { key: 'residential', name: 'Residential street' },
  6: { key: 'service', name: 'Service road / alley' },
  7: { key: 'footway', name: 'Footway / path' },
};
const CLASS_COUNT = 8;

const files = existsSync(RAW) ? readdirSync(RAW) : [];
function load(name) {
  const f = `${RAW}/${name}.json`;
  if (!existsSync(f)) return [];
  try {
    return JSON.parse(readFileSync(f, 'utf8')).elements || [];
  } catch {
    return [];
  }
}
const num = (v) => {
  if (v === undefined || v === null) return NaN;
  const m = /([\d.]+)/.exec(String(v));
  return m ? parseFloat(m[1]) : NaN;
};

/* ---------------- widths from real road type, lanes, oneway, bridge/tunnel ---------------- */
export function widthFor(cls, hw, tags) {
  const lanes = num(tags.lanes);
  const oneway = tags.oneway === 'yes' || tags.oneway === '1' || tags.junction === 'roundabout';
  const narrow = tags.nc === 'yes' ? 0.85 : 1;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  switch (cls) {
    case 0: // motorway: usually 3-4 lanes each way; OSM "lanes" is the total
      return clamp((Number.isFinite(lanes) ? lanes : 5) * 2.5, 10, 20) * narrow;
    case 1: // trunk (dual carriageway A road)
      return clamp((Number.isFinite(lanes) ? lanes : 3.4) * 2.5, 8, 15) * narrow;
    case 2: // primary A road
      return Number.isFinite(lanes) ? clamp(lanes * 2.5, 7, 12.5) * narrow : oneway ? 7.4 : 9.0;
    case 3: // secondary / B road
      return Number.isFinite(lanes) ? clamp(lanes * 2.5, 6, 10) * narrow : oneway ? 6.2 : 7.4;
    // Minor streets are drawn narrower than their real carriageway so they stay separate ribbons in the
    // condensed map (K = 4200: 1 game unit is about 26 m of real geography, so real 6-7 m side streets
    // would merge into one tarmac field); vehicle and character sizes stay in real metres.
    case 4: // tertiary
      return Number.isFinite(lanes) ? clamp(lanes * 2.0, 4.2, 6.8) * narrow : oneway ? 4.6 : 5.2;
    case 6: // service road / alley / mews
      return (Number.isFinite(lanes) ? clamp(lanes * 1.8, 1.8, 3.0) : 2.2) * narrow;
    case 7: // pedestrian streets and paths (not drivable, drawn narrow)
      if (hw === 'pedestrian') return 2.0;
      if (hw === 'path') return 1.2;
      return 1.5;
    case 5:
    default: // residential / unclassified / living street
      if (hw === 'living_street') return 2.9;
      if (Number.isFinite(lanes)) return clamp(lanes * 1.75, 3.0, 4.6) * narrow;
      return (oneway ? 3.0 : 3.5) * narrow;
  }
}

/* ---------------- roads ---------------- */
const nodePos = new Map(); // osm node id -> [x, z]
const edgeMap = new Map(); // "a|b" -> { a, b, w, cls, name }
const nameSet = new Map();
function nameIdx(n) {
  if (!n) return -1;
  if (!nameSet.has(n)) nameSet.set(n, nameSet.size);
  return nameSet.get(n);
}

let wayCount = 0;
const seenWay = new Set();
const waysByCls = new Array(CLASS_COUNT).fill(0);
const totalLenByCls = new Array(CLASS_COUNT).fill(0);

function addWays(filePattern, resolveCls) {
  const names = files.filter((f) => /\.json$/.test(f)).map((f) => f.replace(/\.json$/, '')).filter((f) => filePattern.test(f));
  for (const nm of names) {
    for (const w of load(nm)) {
      if (!w.geometry || w.geometry.length < 2) continue;
      const tags = w.tags || {};
      if (tags.area === 'yes' || tags.highway === 'proposed' || tags.highway === 'construction' || tags.highway === 'raceway') continue;
      if (seenWay.has(w.id)) continue;
      const hw = tags.highway || '';
      const cls = resolveCls(hw, tags);
      if (cls < 0) continue;
      seenWay.add(w.id);
      wayCount++;
      waysByCls[cls]++;
      const wd = Math.round(widthFor(cls, hw, tags) * 10) / 10;
      const ids = w.nodes && w.nodes.length === w.geometry.length ? w.nodes : null;
      const pts = [];
      const rawPtsOfWay = [];
      for (let i = 0; i < w.geometry.length; i++) {
        const p = w.geometry[i];
        let [x, z] = proj(p.lat, p.lon);
        // keep extreme terminals within world bounds
        x = Math.max(-1320, Math.min(1320, x));
        z = Math.max(-1320, Math.min(1320, z));
        rawPtsOfWay.push([x, z]);
        let id = ids ? ids[i] : `p:${Math.round(x * 100)}:${Math.round(z * 100)}`;
        pts.push(id);
      }
      // drop ways that lie completely outside the playable area (well beyond the M25 ring)
      if (!rawPtsOfWay.some(([x, z]) => Math.abs(x) <= 1150 && Math.abs(z) <= 1150)) { seenWay.delete(w.id); wayCount--; waysByCls[cls]--; continue; }
      for (let i = 0; i < pts.length; i++) if (!nodePos.has(pts[i])) nodePos.set(pts[i], rawPtsOfWay[i]);
      const nmTag = tags.name || tags.ref || '';
      const ni = nameIdx(nmTag.slice(0, 40));
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (a === b) continue;
        const k = a < b ? a + '|' + b : b + '|' + a;
        if (!edgeMap.has(k)) edgeMap.set(k, { a, b, w: wd, cls, n: ni, len: 0 });
      }
    }
  }
}

// 1) full street tiles (secondary .. service) over inner London
// private driveways and car-park aisles are skipped; service lanes, mews and alleys stay
addWays(/^st\d+$/, (hw, tags) => {
  if (hw === 'secondary') return 3;
  if (hw === 'tertiary') return 4;
  if (hw === 'service') return ['driveway', 'parking_aisle', 'parking', 'drive-through'].includes(tags.service || '') ? -1 : 6;
  if (hw === 'residential' || hw === 'unclassified' || hw === 'living_street') return 5;
  return -1;
});
// 2) major roads out to the M25 ring (already fetched for pass 7)
addWays(/^motorway$/, () => 0);
addWays(/^trunk$/, () => 1);
addWays(/^primary\d*$/, () => 2);
// legacy secondary/tertiary/residential extracts (ways already in st tiles are skipped by id)
addWays(/^secondary\d*$/, () => 3);
addWays(/^tertiary\d*$/, () => 4);
addWays(/^residential\d*$/, () => 5);
// 3) central footways, pedestrian streets and alley paths
// (footway pavements mapped as separate sidewalk ways are skipped: the game draws its own pavements
//  along every street, so only pedestrian streets and park/yard paths are added here)
addWays(/^paths\d+$/, (hw) => (['path', 'pedestrian'].includes(hw) ? 7 : -1));

// adjacency
const adj = new Map();
for (const e of edgeMap.values()) {
  if (!adj.has(e.a)) adj.set(e.a, []);
  if (!adj.has(e.b)) adj.set(e.b, []);
  adj.get(e.a).push(e);
  adj.get(e.b).push(e);
}

// contract degree-2 chains into polylines; keep junction/terminal nodes as chain ends.
// A chain never crosses into another road class (residential -> service etc.).
const visited = new Set();
const chains = [];
const other = (e, id) => (e.a === id ? e.b : e.a);
function walk(start, e0) {
  const ids = [start, other(e0, start)];
  visited.add(e0);
  let cur = ids[1];
  let prev = e0;
  while (adj.get(cur).length === 2) {
    const list = adj.get(cur);
    const next = list[0] === prev ? list[1] : list[0];
    if (visited.has(next) || next.cls !== e0.cls || Math.abs(next.w - e0.w) > 0.6) break;
    visited.add(next);
    const nx = other(next, cur);
    ids.push(nx);
    prev = next;
    cur = nx;
  }
  return { ids, w: e0.w, cls: e0.cls, n: e0.n };
}
for (const [id, list] of adj) {
  if (list.length === 2) continue;
  for (const e of list) {
    if (visited.has(e)) continue;
    chains.push(walk(id, e));
  }
}
for (const e of edgeMap.values()) {
  if (visited.has(e)) continue;
  chains.push(walk(e.a, e));
}

// collinear simplification per chain (keeps every bend > 0.18 units ~ 4.7 m real deviation)
function dp(pts, tol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a][0], az = pts[a][1], bx = pts[b][0], bz = pts[b][1];
    const dx = bx - ax, dz = bz - az;
    const L2 = dx * dx + dz * dz || 1e-9;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0], pz = pts[i][1];
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
      const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol && mi > 0) {
      keep[mi] = 1;
      stack.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

// assign compact indices to used nodes
const outNodes = [];
const outIndex = new Map();
const idxOf = (id) => {
  if (!outIndex.has(id)) {
    outIndex.set(id, outNodes.length / 2);
    const p = nodePos.get(id);
    outNodes.push(r1(p[0]), r1(p[1]));
  }
  return outIndex.get(id);
};

const outRoads = [];
let rawPts = 0;
let dropped = 0;
for (const ch of chains) {
  const raw = ch.ids.map((id) => nodePos.get(id));
  rawPts += raw.length;
  const simp = dp(raw, 0.18);
  if (simp.length < 2) continue;
  const ids = [];
  let ri = 0;
  for (let i = 0; i < ch.ids.length; i++) {
    if (ri < simp.length && raw[i] === simp[ri]) {
      ids.push(ch.ids[i]);
      ri++;
    }
  }
  if (ids.length < 2) continue;
  let len = 0;
  for (let i = 0; i + 1 < ids.length; i++) {
    const a = nodePos.get(ids[i]), b = nodePos.get(ids[i + 1]);
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  // only drop numerical noise; every real alley, stub and dead end is kept (pass 9)
  if (len < 0.08) { dropped++; continue; }
  totalLenByCls[ch.cls] += len;
  outRoads.push({ p: ids.map(idxOf), w: ch.w, c: ch.cls, n: ch.n });
}

const nameList = [...nameSet.keys()];
const thamesWays = load('thames');
const thames = [];
let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
for (let i = 0; i < outNodes.length; i += 2) {
  minX = Math.min(minX, outNodes[i]); maxX = Math.max(maxX, outNodes[i]);
  minZ = Math.min(minZ, outNodes[i + 1]); maxZ = Math.max(maxZ, outNodes[i + 1]);
}

/* ---------------- thames centre lines ---------------- */
for (const w of thamesWays) {
  if (!w.geometry || w.geometry.length < 2) continue;
  const pts = w.geometry.map((p) => proj(p.lat, p.lon));
  const s = dp(pts, 1.0);
  if (s.length >= 2) thames.push(s.flatMap((p) => [r1(p[0]), r1(p[1])]));
}

/* ---------------- stations ---------------- */
const stations = [];
const seenSt = new Set();
function addStations(elements, kind) {
  for (const e of elements) {
    if (e.type !== 'node' || !e.lat || !e.lon || !e.tags || !e.tags.name) continue;
    let nm = e.tags.name
      .replace(/\s+(Underground|DLR|Rail|Overground|Elizabeth Line|International|Terminal \d+)\s+Station$/i, '')
      .replace(/\s+Station$/i, '')
      .trim();
    if (!nm || nm.length > 26) continue;
    if (/[=;]/.test(nm)) continue;
    if (nm.includes('Jubilee') && nm.includes('Ext')) continue;
    const [x, z] = proj(e.lat, e.lon);
    if (Math.abs(x) > 1280 || Math.abs(z) > 1280) continue;
    const k = nm.toLowerCase();
    if (seenSt.has(k)) continue;
    seenSt.add(k);
    stations.push({ x: r1(x), z: r1(z), n: nm, k: kind });
  }
}
addStations(load('tube'), 0);
addStations(load('stations'), 1);
stations.sort((a, b) => a.k - b.k || (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z));
const keptStations = stations.filter((s) => s.k === 0 || Math.hypot(s.x, s.z) < 620).slice(0, 190);

/* ---------------- buildings ---------------- */
const blds = [];
const bldFiles = files.filter((f) => /^bld\d+\.json$/.test(f));
const seenB = new Set();
for (const f of bldFiles) {
  for (const w of load(f.replace('.json', ''))) {
    if (!w.geometry || w.geometry.length < 4) continue;
    if (seenB.has(w.id)) continue;
    seenB.add(w.id);
    const tags = w.tags || {};
    if (['garage', 'garages', 'shed', 'hut', 'roof', 'carport', 'kiosk', 'ruins', 'construction', 'wall', 'toilets', 'bicycle_parking'].includes(tags.building)) continue;
    const pts = w.geometry.map((p) => proj(p.lat, p.lon));
    let cx = 0, cz = 0;
    for (const p of pts) { cx += p[0]; cz += p[1]; }
    cx /= pts.length; cz /= pts.length;
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    area = Math.abs(area) / 2; // world units^2 (1 unit ~ 26 m of geography)
    const areaM = area * 676; // real m^2
    if (areaM < 45 || areaM > 12000) continue;
    const distC = Math.hypot(cx, cz);
    if (distC > 185) continue;
    let h = 0;
    if (tags.height) { const m = /([\d.]+)/.exec(tags.height); if (m) h = parseFloat(m[1]); }
    else if (tags['building:levels']) { const m = /([\d.]+)/.exec(tags['building:levels']); if (m) h = parseFloat(m[1]) * 3.2 + 1.5; }
    if (!h) {
      const rnd = Math.abs(Math.sin(w.id * 12.9898) * 43758.5453) % 1;
      h = areaM > 1800 ? 20 + rnd * 24 : areaM > 500 ? 14 + rnd * 10 : 9 + rnd * 6;
    }
    h = Math.max(6, Math.min(135, h));
    // footprints are drawn at 5x real size around the centroid so they fill the condensed street blocks
    const SC = 5;
    let poly = pts.map((p) => [cx + (p[0] - cx) * SC, cz + (p[1] - cz) * SC]);
    if (poly.length > 9) {
      const step = poly.length / 9;
      poly = Array.from({ length: 9 }, (_, i) => poly[Math.floor(i * step)]);
    }
    const flat = [];
    for (const p of poly) flat.push(r1(p[0]), r1(p[1]));
    blds.push({ d: distC, p: flat, h: Math.round(h * 10) / 10, a: areaM });
  }
}
blds.sort((a, b) => a.d - b.d);
const keptB = blds.slice(0, 4200).map(({ p, h }) => ({ p, h }));

// covered full-street-network area (the st* tile zone): lat 51.41..51.59, lon -0.30..0.12
const cov = [proj(51.59, -0.30)[0], proj(51.41, 0.12)[0], proj(51.59, -0.30)[1], proj(51.41, 0.12)[1]];
const cover = [Math.min(cov[0], cov[1]), Math.min(cov[2], cov[3]), Math.max(cov[0], cov[1]), Math.max(cov[2], cov[3])];
const realKm = Math.abs(51.59 - 51.41) * 111.19 * Math.abs(0.12 - -0.30) * 111.19 * Math.cos((51.5 * Math.PI) / 180);

const out = {
  v: 2,
  source: 'OpenStreetMap contributors, ODbL 1.0',
  lat0: LAT0,
  lon0: LON0,
  k: K,
  ways: wayCount,
  cover,
  coverKm2: Math.round(realKm),
  node: outNodes.map(r1),
  road: outRoads.map((r) => ({ p: r.p, w: r.w, c: r.c, n: r.n })),
  names: nameList,
  thames,
  stations: keptStations.map((s) => [s.x, s.z, s.n, s.k]),
  bld: keptB,
};
const json = JSON.stringify(out);
writeFileSync('public/assets/map/london.json', json);
console.log(`ways ${wayCount} chains ${chains.length} roads ${outRoads.length} nodes ${outNodes.length / 2} (raw pts ${rawPts}) dropped-noise ${dropped}`);
console.log('ways by class', Object.entries(CLASS_INFO).map(([c, i]) => `${c}:${i.key}=${waysByCls[c]} (${(totalLenByCls[c] / 1000).toFixed(1)}k u)`).join(' '));
console.log(`names ${nameList.length} thames ways ${thames.length} stations ${keptStations.length} buildings ${keptB.length} (candidates ${blds.length})`);
console.log(`extent x ${minX.toFixed(0)}..${maxX.toFixed(0)} z ${minZ.toFixed(0)}..${maxZ.toFixed(0)} json ${(json.length / 1048576).toFixed(2)} MB`);
console.log(`full street cover raw x ${cover[0].toFixed(0)}..${cover[2].toFixed(0)} z ${cover[1].toFixed(0)}..${cover[3].toFixed(0)} = ${Math.round(realKm)} km2`);
