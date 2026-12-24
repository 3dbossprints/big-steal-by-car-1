// Build the compact London map data (public/assets/map/london.json) from raw OpenStreetMap
// extracts in .tools/osm/*.json (see .tools/fetch-osm.mjs). Data (c) OpenStreetMap contributors, ODbL 1.0.
// Usage: node scripts/build-london.mjs
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const RAW = '.tools/osm';
export const LAT0 = 51.5074;
export const LON0 = -0.1278;
export const K = 4200; // world units per degree latitude (condensed ~1:26 geography, human-scale objects)
const CS = Math.cos((LAT0 * Math.PI) / 180);
const proj = (lat, lon) => [((lon - LON0) * CS * K), -(lat - LAT0) * K];
const r1 = (v) => Math.round(v * 10) / 10;

// Road widths are in game units (~2 m each) while the map itself is condensed ~26x, so London's
// dense street grid needs slim carriageways or the streets merge into one sheet of tarmac.
const CLASSES = [
  { prefix: 'motorway', cls: 0, w: 16 },
  { prefix: 'trunk', cls: 1, w: 10 },
  { prefix: 'primary', cls: 2, w: 8 },
  { prefix: 'secondary', cls: 3, w: 6.6 },
  { prefix: 'tertiary', cls: 4, w: 5.4 },
  { prefix: 'residential', cls: 5, w: 4.4 },
];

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
for (const c of CLASSES) {
  const names = files.filter((f) => f.startsWith(c.prefix) && /\.json$/.test(f)).map((f) => f.replace('.json', ''));
  const seen = new Set();
  for (const nm of names) {
    for (const w of load(nm)) {
      if (!w.geometry || w.geometry.length < 2) continue;
      if (w.tags && (w.tags.area === 'yes' || w.tags.highway === 'proposed' || w.tags.highway === 'construction')) continue;
      const key = c.cls + ':' + w.id;
      if (seen.has(key)) continue;
      seen.add(key);
      wayCount++;
      const ids = w.nodes && w.nodes.length === w.geometry.length ? w.nodes : null;
      const pts = [];
      for (let i = 0; i < w.geometry.length; i++) {
        const p = w.geometry[i];
        let [x, z] = proj(p.lat, p.lon);
        // keep extreme terminals within world bounds
        x = Math.max(-1320, Math.min(1320, x));
        z = Math.max(-1320, Math.min(1320, z));
        let id = ids ? ids[i] : `g${Math.round(x * 100)}_${Math.round(z * 100)}`;
        // synthetic ids share endpoints with other ways at the same quantised point
        if (!ids) id = `p:${Math.round(x * 10)}:${Math.round(z * 10)}`;
        if (!nodePos.has(id)) nodePos.set(id, [x, z]);
        pts.push(id);
      }
      const nmTag = (w.tags && (w.tags.name || w.tags.ref)) || '';
      const ni = nameIdx(nmTag.slice(0, 40));
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (a === b) continue;
        const k = a < b ? a + '|' + b : b + '|' + a;
        if (!edgeMap.has(k)) edgeMap.set(k, { a, b, w: c.w, cls: c.cls, n: ni });
      }
    }
  }
}

// adjacency
const adj = new Map();
for (const e of edgeMap.values()) {
  if (!adj.has(e.a)) adj.set(e.a, []);
  if (!adj.has(e.b)) adj.set(e.b, []);
  adj.get(e.a).push(e);
  adj.get(e.b).push(e);
}

// contract degree-2 chains into polylines; keep junction/terminal nodes as chain ends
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
    if (visited.has(next)) break;
    visited.add(next);
    const nx = other(next, cur);
    ids.push(nx);
    prev = next;
    cur = nx;
  }
  return { ids, w: e0.w, cls: e0.cls, n: e0.n };
}
// start from junctions (degree != 2)
for (const [id, list] of adj) {
  if (list.length === 2) continue;
  for (const e of list) {
    if (visited.has(e)) continue;
    chains.push(walk(id, e));
  }
}
// loops left over
for (const e of edgeMap.values()) {
  if (visited.has(e)) continue;
  chains.push(walk(e.a, e));
}

// collinear simplification per chain (keep endpoints), tolerance 0.45 units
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
let droppedLen = 0;
for (const ch of chains) {
  const raw = ch.ids.map((id) => nodePos.get(id));
  rawPts += raw.length;
  const simp = dp(raw, 0.4);
  if (simp.length < 2) continue;
  // map kept points back to their osm ids so shared junctions keep one node
  const ids = [];
  let ri = 0;
  for (let i = 0; i < ch.ids.length; i++) {
    if (ri < simp.length && raw[i] === simp[ri]) {
      ids.push(ch.ids[i]);
      ri++;
    }
  }
  if (ids.length < 2) continue;
  // drop tiny stubs and dead-end alleys (pass 8): thousands of 1-2 unit fragments in the OSM
  // extracts painted overlapping tarmac and markings over each other in central London.
  let len = 0;
  for (let i = 0; i + 1 < ids.length; i++) {
    const a = nodePos.get(ids[i]), b = nodePos.get(ids[i + 1]);
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const degA = (adj.get(ids[0]) || []).length, degB = (adj.get(ids[ids.length - 1]) || []).length;
  if (ch.cls >= 3 && len < 2.4) continue;
  if (ch.cls >= 4 && len < 7 && degA <= 1 && degB <= 1) continue;
  droppedLen += len;
  void dropped; void droppedLen;
  const p = ids.map(idxOf);
  outRoads.push({ p, w: ch.w, c: ch.cls, n: ch.n });
}

// road name table (only names used)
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
// tube first, then nearest 130 stations overall
stations.sort((a, b) => a.k - b.k || (a.x * a.x + a.z * a.z) - (b.x * b.x + b.z * b.z));
const keptStations = stations.filter((s) => s.k === 0 || Math.hypot(s.x, s.z) < 620).slice(0, 150);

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

const out = {
  v: 1,
  source: 'OpenStreetMap contributors, ODbL 1.0',
  lat0: LAT0,
  lon0: LON0,
  k: K,
  node: outNodes.map((v) => Math.round(v * 2) / 2),
  road: outRoads.map((r) => ({ p: r.p, w: r.w, c: r.c, n: r.n })),
  names: nameList,
  thames,
  stations: keptStations.map((s) => [s.x, s.z, s.n, s.k]),
  bld: keptB,
};
const json = JSON.stringify(out);
writeFileSync('public/assets/map/london.json', json);
console.log(`dropped stubs ${dropped} (${droppedLen.toFixed(0)} units)`);
console.log(`ways ${wayCount} chains ${chains.length} roads ${outRoads.length} nodes ${outNodes.length / 2} (raw pts ${rawPts})`);
console.log(`names ${nameList.length} thames ways ${thames.length} stations ${keptStations.length} buildings ${keptB.length} (candidates ${blds.length})`);
console.log(`extent x ${minX.toFixed(0)}..${maxX.toFixed(0)} z ${minZ.toFixed(0)}..${maxZ.toFixed(0)} json ${(json.length / 1024).toFixed(0)} KB`);
