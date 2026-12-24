/* London world builder (pass 7). Mixed into World (see world.ts): replaces the old grid
 * city with condensed real London inside the M25 ring, built from OpenStreetMap data
 * (roads, river, stations, building footprints) plus original procedural buildings,
 * landmarks and UK street kit. Map data (c) OpenStreetMap contributors, ODbL 1.0. */
import * as THREE from 'three';
import { Color3, Mesh, MeshBuilder, StandardMaterial, Texture, TransformNode, Vector4 } from './needle';
import { makeRng, type Rng } from './rng';
import {
  DISTRICTS,
  LANDMARKS,
  LONDON_BOUND,
  LONDON_HALF,
  PARKS,
  buildingFootprints,
  districtAt,
  isOnRoad,
  nearestRoad,
  project,
  roadChains,
  signalNodesList,
  stationList,
  streetNameAt,
  graphNodePos,
  thamesWays,
  type RoadChain,
} from './londonGeo';
import { textureFromCanvas, createPuddleTexture, createLampPoolTexture } from './textures';
import { setEnvRain } from './env';
import { buildLondonLandmarks, buildLondonStreetKit } from './londonLandmarks';

const WALL_TEX_W = 11; // world units covered by one facade texture repeat
const WALL_TEX_H = 12;

/* ------------------------------ geometry accumulator ------------------------------ */

type V3 = [number, number, number];

class Geo {
  pos: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  addQuad(a: V3, b: V3, c: V3, d: V3, uvs: [number, number, number, number, number, number, number, number], facing?: V3) {
    // make the triangle order face the desired normal (defaults to up)
    const n = facing ?? ([0, 1, 0] as V3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const base = this.pos.length / 3;
    if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) {
      this.pos.push(...a, ...b, ...c, ...d);
      this.uv.push(uvs[0], uvs[1], uvs[2], uvs[3], uvs[4], uvs[5], uvs[6], uvs[7]);
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      this.pos.push(...a, ...d, ...c, ...b);
      this.uv.push(uvs[0], uvs[1], uvs[6], uvs[7], uvs[4], uvs[5], uvs[2], uvs[3]);
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  addTri(a: V3, b: V3, c: V3, uvs: [number, number, number, number, number, number], facing?: V3) {
    const n = facing ?? ([0, 1, 0] as V3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const base = this.pos.length / 3;
    if (nx * n[0] + ny * n[1] + nz * n[2] >= 0) {
      this.pos.push(...a, ...b, ...c);
      this.uv.push(uvs[0], uvs[1], uvs[2], uvs[3], uvs[4], uvs[5]);
      this.idx.push(base, base + 1, base + 2);
    } else {
      this.pos.push(...a, ...c, ...b);
      this.uv.push(uvs[0], uvs[1], uvs[4], uvs[5], uvs[2], uvs[3]);
      this.idx.push(base, base + 1, base + 2);
    }
  }
  /** Axis-aligned box from (cx, cz) footprint w x d, base y0 to y0 + h. */
  addBox(cx: number, y0: number, cz: number, w: number, h: number, d: number, wallUv = 0.2, roof = true) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    const u0 = 0, u1 = w / WALL_TEX_W, v0 = 0, v1 = h / WALL_TEX_H;
    this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [u0, v0, u1, v0, u1, v1, u0, v1], [0, 0, 1]);
    this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [u0, v0, u1, v0, u1, v1, u0, v1], [0, 0, -1]);
    const uz = d / WALL_TEX_W;
    this.addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [u0, v0, uz, v0, uz, v1, u0, v1], [1, 0, 0]);
    this.addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [u0, v0, uz, v0, uz, v1, u0, v1], [-1, 0, 0]);
    if (roof) this.addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 0]);
    void wallUv;
  }
  mesh(name: string, scene: any, mat: StandardMaterial, shadows = true): Mesh | null {
    if (!this.idx.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    const m = new Mesh(name, scene, geo);
    m.material = mat;
    m.isPickable = false;
    m.receiveShadows = shadows;
    m.freezeWorldMatrix();
    return m;
  }
}

/* ------------------------------ canvas textures ------------------------------ */

function canvasTex(scene: any, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  return textureFromCanvas(scene, c, false, 8);
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, seed = 1) {
  const r = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const v = r.chance(0.5) ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${a * r.next()})`;
    const s = 1 + r.next() * 2.2;
    g.fillRect(r.next() * w, r.next() * h, s, s);
  }
}

function roadTexture(scene: any, kind: 'street' | 'aroad' | 'motorway'): Texture {
  return canvasTex(scene, 256, 512, (g, w, h) => {
    // asphalt base
    g.fillStyle = kind === 'motorway' ? '#3a3e45' : kind === 'aroad' ? '#3d4148' : '#41454c';
    g.fillRect(0, 0, w, h);
    // tar patches and tyre wear
    const r = makeRng(kind === 'street' ? 71 : kind === 'aroad' ? 72 : 73);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${r.chance(0.5) ? '20,22,26' : '108,112,120'},${0.05 + r.next() * 0.08})`;
      g.fillRect(r.next() * w, r.next() * h, 20 + r.next() * 70, 8 + r.next() * 40);
    }
    // lighter worn wheel tracks
    const tracks = kind === 'street' ? [[0.3, 0.7]] : [[0.24, 0.42, 0.6, 0.78]];
    g.fillStyle = 'rgba(160,165,175,0.07)';
    for (const row of tracks) for (const u of row) g.fillRect(u * w - 12, 0, 24, h);
    noise(g, w, h, 1800, 0.16, 5);
    const yellow = '#e8c22a';
    const white = '#f0efe8';
    // yellow kerb lines (UK): double yellows on residential streets, a single thinner line on A-roads
    g.fillStyle = kind === 'aroad' ? 'rgba(232,194,42,0.78)' : yellow;
    if (kind === 'aroad' || kind === 'motorway') {
      for (const x of [0.04, 1 - 0.04]) g.fillRect(x * w - 1.4, 0, 2.8, h);
    } else {
      for (const x of [0.05, 0.078, 1 - 0.078, 1 - 0.05]) g.fillRect(x * w - 1.7, 0, 3.4, h);
    }
    if (kind === 'motorway') {
      // 3-lane carriageway: solid edge lines, dashed lane separators
      g.fillStyle = white;
      g.fillRect(0.115 * w - 2.5, 0, 5, h);
      g.fillRect(0.885 * w - 2.5, 0, 5, h);
      for (const u of [0.37, 0.63]) {
        for (let y = 0; y < h; y += 128) g.fillRect(u * w - 3, y, 6, 62);
      }
    } else if (kind === 'aroad') {
      g.fillStyle = white;
      g.fillRect(0.15 * w - 2, 0, 4, h);
      g.fillRect(0.85 * w - 2, 0, 4, h);
      // white centre line: dashed 4 m / 4 m (texture covers 12 m)
      for (let y = 0; y < h; y += 170) g.fillRect(w / 2 - 3.5, y, 7, 82);
    } else {
      // residential street: faint worn centre dashes only
      g.fillStyle = 'rgba(240,240,235,0.34)';
      for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 2, y + 70, 4, 44);
    }
  });
}

function facadeTexture(scene: any, kind: 'brick' | 'stucco' | 'glass' | 'stone'): Texture {
  return canvasTex(scene, 128, 128, (g, w, h) => {
    const r = makeRng(kind === 'brick' ? 11 : kind === 'stucco' ? 12 : kind === 'glass' ? 13 : 14);
    if (kind === 'brick') {
      g.fillStyle = '#8b4e3a';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 6) {
        g.fillStyle = 'rgba(40,20,14,0.35)';
        g.fillRect(0, y, w, 1);
        for (let x = (y / 6) % 2 ? 0 : 8; x < w; x += 16) g.fillRect(x, y, 1, 6);
      }
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(${r.chance(0.5) ? '220,140,110' : '60,28,20'},${0.1 + r.next() * 0.14})`;
        g.fillRect(r.next() * w, r.next() * h, 7 + r.next() * 8, 4);
      }
      // two white sash windows with stone lintels
      for (const wx of [16, 76]) {
        g.fillStyle = '#efe7d8';
        g.fillRect(wx - 3, 24, 40, 74);
        g.fillStyle = '#2b3a4a';
        g.fillRect(wx, 28, 34, 66);
        g.fillStyle = 'rgba(160,190,215,0.35)';
        g.fillRect(wx + 2, 30, 13, 26);
        g.fillStyle = '#efe7d8';
        g.fillRect(wx + 16, 28, 2.5, 66);
        g.fillRect(wx, 46, 34, 2.5);
        g.fillRect(wx, 62, 34, 2.5);
        g.fillStyle = '#d8cdb8';
        g.fillRect(wx - 5, 20, 44, 5);
        g.fillRect(wx - 4, 97, 42, 4);
      }
    } else if (kind === 'stucco') {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#e6dac4');
      grd.addColorStop(1, '#c9bca4');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      noise(g, w, h, 300, 0.06, 3);
      for (const wx of [14, 74]) {
        g.fillStyle = '#fbf7ee';
        g.fillRect(wx - 4, 18, 44, 84);
        g.fillStyle = '#26394d';
        g.fillRect(wx, 22, 36, 76);
        g.fillStyle = 'rgba(150,190,220,0.32)';
        g.fillRect(wx + 2, 24, 14, 30);
        g.fillStyle = '#fbf7ee';
        g.fillRect(wx + 17, 22, 2.5, 76);
        g.fillRect(wx, 44, 36, 2.5);
        g.fillRect(wx, 66, 36, 2.5);
      }
      // balcony rail
      g.fillStyle = '#22262b';
      g.fillRect(0, 106, w, 2.5);
      for (let x = 2; x < w; x += 6) g.fillRect(x, 106, 1.4, 14);
      g.fillRect(0, 119, w, 2.5);
    } else if (kind === 'glass') {
      const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const lit = r.chance(0.09);
          const grd = g.createLinearGradient(0, j * ch, 0, (j + 1) * ch);
          if (lit) {
            grd.addColorStop(0, '#ffe6b0');
            grd.addColorStop(1, '#d9a95e');
          } else {
            const t = r.next();
            grd.addColorStop(0, `rgb(${60 + t * 40},${100 + t * 45},${140 + t * 45})`);
            grd.addColorStop(1, `rgb(${25 + t * 25},${55 + t * 30},${85 + t * 35})`);
          }
          g.fillStyle = grd;
          g.fillRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
          if (!lit && r.chance(0.3)) {
            g.fillStyle = 'rgba(210,235,255,0.22)';
            g.beginPath();
            g.moveTo(i * cw + 3, j * ch + ch * 0.6);
            g.lineTo(i * cw + cw * 0.65, j * ch + 3);
            g.lineTo(i * cw + cw - 3, j * ch + 3);
            g.lineTo(i * cw + 3, j * ch + ch - 3);
            g.closePath();
            g.fill();
          }
        }
      }
      g.strokeStyle = '#1c2630';
      g.lineWidth = 4;
      for (let i = 0; i <= cols; i++) {
        g.beginPath();
        g.moveTo(i * cw, 0);
        g.lineTo(i * cw, h);
        g.stroke();
      }
      for (let j = 0; j <= rows; j++) {
        g.beginPath();
        g.moveTo(0, j * ch);
        g.lineTo(w, j * ch);
        g.stroke();
      }
    } else {
      // Portland stone office / civic block
      g.fillStyle = '#c6bba5';
      g.fillRect(0, 0, w, h);
      noise(g, w, h, 260, 0.07, 9);
      g.fillStyle = '#b0a58f';
      g.fillRect(0, 0, w, 7);
      g.fillRect(0, h - 6, w, 6);
      for (const wx of [16, 76]) {
        g.fillStyle = '#b3a891';
        g.fillRect(wx - 5, 16, 46, 90);
        g.fillStyle = '#32465c';
        g.fillRect(wx, 20, 36, 82);
        g.fillStyle = 'rgba(155,195,225,0.3)';
        g.fillRect(wx + 2, 22, 14, 34);
        g.fillStyle = '#cfc5b1';
        g.fillRect(wx + 17, 20, 2.5, 82);
        g.fillRect(wx, 42, 36, 2.5);
        g.fillRect(wx, 62, 36, 2.5);
        g.fillRect(wx, 82, 36, 2.5);
      }
      g.fillStyle = '#c2b8a4';
      g.fillRect(58, 0, 12, h);
    }
  });
}

function grassTexture(scene: any): Texture {
  return canvasTex(scene, 128, 128, (g, w, h) => {
    g.fillStyle = '#3f7a3a';
    g.fillRect(0, 0, w, h);
    const r = makeRng(31);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r.chance(0.5) ? '90,150,70' : '30,70,30'},${0.16 + r.next() * 0.2})`;
      g.fillRect(r.next() * w, r.next() * h, 2 + r.next() * 4, 2 + r.next() * 3);
    }
  });
}

const KEEP_CLEAR: Record<string, number> = {
  bigben: 15, towerbridge: 16, tower: 15, eye: 9, shard: 6, gherkin: 5, stpauls: 11, buckingham: 15,
  trafalgar: 15, piccadilly: 10, museum: 13, battersea: 18, wembley: 22, o2: 22, canarywharf: 22,
  bishopsgate: 10, albert: 8, tate: 9, stpancras: 12, belfast: 8, observatory: 7, abbeyroad: 5,
  stamford: 12, emirates: 13, spurs: 13, lords: 10, heathrow: 34, londoncity: 18, crystalpalace: 6,
  marblearch: 5, admiralty: 5, nationalgallery: 10, sciencemuseum: 9, cutty: 7, royaldocks: 14,
  palace: 8, alexandra: 12,
};

function thamesIndex(): { ways: [number, number][][]; near: (x: number, z: number, r: number) => number } {
  const ways: [number, number][][] = [];
  const grid = new Map<number, number[]>();
  const cellKey = (cx: number, cz: number) => (cx + 2048) * 4096 + (cz + 2048);
  const C = 24;
  for (const w of thamesWays()) {
    const pts: [number, number][] = [];
    for (let i = 0; i + 1 < w.length; i += 2) pts.push([w[i], w[i + 1]]);
    if (pts.length < 2) continue;
    const wi = ways.length;
    ways.push(pts);
    for (let i = 0; i + 1 < pts.length; i++) {
      const k = cellKey(Math.floor(pts[i][0] / C), Math.floor(pts[i][1] / C));
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push(wi);
    }
  }
  const near = (x: number, z: number, rad: number): number => {
    let best = 1e9;
    const r = Math.max(1, Math.ceil(rad / C));
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    const seen = new Set<number>();
    for (let ix = cx - r; ix <= cx + r; ix++) {
      for (let iz = cz - r; iz <= cz + r; iz++) {
        const l = grid.get(cellKey(ix, iz));
        if (!l) continue;
        for (const wi of l) {
          if (seen.has(wi)) continue;
          seen.add(wi);
          const pts = ways[wi];
          for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i], b = pts[i + 1];
            const dx = b[0] - a[0], dz = b[1] - a[1];
            const L2 = dx * dx + dz * dz || 1e-9;
            let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
            if (d < best) best = d;
          }
        }
      }
    }
    return best;
  };
  return { ways, near };
}

type RiverClip = (ax: number, az: number, bx: number, bz: number) => boolean;

/** Hides road ribbons that run ALONG the Thames (embankment roads) while keeping bridges and crossing roads,
 *  so the river reads as open water instead of disappearing under tarmac. */
function makeRiverClip(ways: [number, number][][]): RiverClip {
  const segs: [number, number, number, number][] = [];
  for (const w of ways) for (let i = 0; i + 1 < w.length; i++) segs.push([w[i][0], w[i][1], w[i + 1][0], w[i + 1][1]]);
  const nearSeg = (x: number, z: number): { d: number; tx: number; tz: number } => {
    let best = 1e9, tx = 0, tz = 1;
    for (const s of segs) {
      if (Math.abs(s[0] - x) > 40 && Math.abs(s[2] - x) > 40) continue;
      if (Math.abs(s[1] - z) > 40 && Math.abs(s[3] - z) > 40) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1];
      const L2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - s[0]) * dx + (z - s[1]) * dz) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - (s[0] + dx * t), z - (s[1] + dz * t));
      if (d < best) {
        best = d;
        const l = Math.sqrt(L2);
        tx = dx / l;
        tz = dz / l;
      }
    }
    return { d: best, tx, tz };
  };
  return (ax, az, bx, bz) => {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const n = nearSeg(mx, mz);
    if (n.d > 11) return false;
    const dx = bx - ax, dz = bz - az;
    const l = Math.hypot(dx, dz) || 1;
    // keep only near-perpendicular crossings (bridges); hide embankment roads and shallow diagonals
    return Math.abs((dx / l) * n.tx + (dz / l) * n.tz) > 0.35;
  };
}

function ribbonGeo(chains: RoadChain[], y: number, vScale: number, widthDelta = 0, offsetSide = 0, offsetExtra = 0, clip: RiverClip | null = null): Geo {
  const geo = new Geo();
  for (const c of chains) {
    const pts = c.pts;
    if (pts.length < 2) continue;
    const hw = c.w / 2 + widthDelta;
    let prevL: V3 | null = null;
    let prevR: V3 | null = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      // screen-left of travel in this world (east = +X, south = +Z): (dz, -dx)
      const lx = dz, lz = -dx;
      const off = offsetSide * offsetExtra;
      const cx = p.x + lx * off, cz = p.z + lz * off;
      const L: V3 = [cx + lx * hw, y, cz + lz * hw];
      const R: V3 = [cx - lx * hw, y, cz - lz * hw];
      const blocked = clip ? clip(a.x, a.z, p.x, p.z) : false;
      if (prevL && prevR && !blocked) {
        const v0 = c.cum[i - 1] / vScale;
        const v1 = c.cum[i] / vScale;
        geo.addQuad(prevL, prevR, R, L, [0, v0, 1, v0, 1, v1, 0, v1], [0, 1, 0]);
      }
      prevL = L;
      prevR = R;
    }
  }
  return geo;
}

function thamesGeo(ways: { x: number; z: number }[][], y: number, width: number, vScale: number, side = 0, extra = 0): Geo {
  const geo = new Geo();
  for (const pts of ways) {
    let prevL: V3 | null = null, prevR: V3 | null = null;
    let cum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      const lx = dz, lz = -dx;
      const cx = p.x + lx * side * extra, cz = p.z + lz * side * extra;
      // widen the river east of the City (downstream towards the estuary; game +X is west)
      const widen = Math.max(0, Math.min(1, (-p.x - 60) / 300));
      const hw = width / 2 + widen * 5;
      const L: V3 = [cx + lx * hw, y, cz + lz * hw];
      const R: V3 = [cx - lx * hw, y, cz - lz * hw];
      if (prevL && prevR) {
        const v0 = (cum - Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)) / vScale;
        const v1 = cum / vScale;
        geo.addQuad(prevL, prevR, R, L, [0, v0, 1, v0, 1, v1, 0, v1], [0, 1, 0]);
      }
      if (i > 0) cum += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      prevL = L;
      prevR = R;
    }
  }
  return geo;
}

/* ------------------------------ the mixin ------------------------------ */

export const LondonCity = {
  buildLondonWorld(this: any) {
    const q: 'high' | 'low' = this.quality;
    this.lon = {};
    this._colGrid = new Map();
    this.buildings = [];
    this.parking = [];
    this.lights = [];
    this.lightPhase = [];
    this.streetColliders = [];
    this.detailParts = [];
    this.neonMats = [];
    this.grassMats = [];
    this.lampHeads = [];
    this._thames = thamesIndex();
    this._rngL = makeRng(20261224);
    this.initLondonMaterials(q);
    this.buildLondonGround();
    this.buildLondonParks(q);
    this.buildLondonThames();
    this.buildLondonBoats();
    this.buildLondonRoads(q);
    this.buildLondonBuildings(q);
    buildLondonLandmarks(this);
    this.buildLondonStreetFurniture(q);
    buildLondonStreetKit(this);
    this.buildLondonParking();
    this.buildLondonPuddles(q);
    this.buildLondonLampPools();
    this.buildLondonSignals();
    this.pickLondonSpawn();
  },

  /* ---------- colliders ---------- */
  addColliderBox(this: any, cx: number, cz: number, hx: number, hz: number, h: number, name?: string) {
    const info: any = { minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz, h, cx, cz };
    if (name) info.name = name;
    const idx = this.buildings.length;
    this.buildings.push(info);
    const C = 14;
    const grid: Map<number, number[]> = this._colGrid;
    const x0 = Math.floor((cx - hx) / C), x1 = Math.floor((cx + hx) / C);
    const z0 = Math.floor((cz - hz) / C), z1 = Math.floor((cz + hz) / C);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = (ix + 2048) * 4096 + (iz + 2048);
        let l = grid.get(k);
        if (!l) grid.set(k, (l = []));
        l.push(idx);
      }
    }
    return info;
  },

  /** Landmark builder hook: registers a solid footprint for walking/driving collision. */
  addLandmarkSolid(this: any, cx: number, cz: number, hx: number, hz: number, h: number, name?: string) {
    return this.addColliderBox(cx, cz, hx, hz, h, name);
  },

  queryColliders(this: any, x: number, z: number, r: number): any[] {
    const C = 14;
    const grid: Map<number, number[]> = this._colGrid;
    const out: any[] = [];
    const seen = new Set<number>();
    const x0 = Math.floor((x - r) / C), x1 = Math.floor((x + r) / C);
    const z0 = Math.floor((z - r) / C), z1 = Math.floor((z + r) / C);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const l = grid.get((ix + 2048) * 4096 + (iz + 2048));
        if (!l) continue;
        for (const i of l) {
          if (seen.has(i)) continue;
          seen.add(i);
          out.push(this.buildings[i]);
        }
      }
    }
    return out;
  },

  /* ---------- materials ---------- */
  initLondonMaterials(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const L = this.lon;
    const std = (name: string, tex: Texture | null, color: [number, number, number], spec = 0.3, pow = 48, twoSided = false) => {
      const m = new StandardMaterial(name, s);
      if (tex) m.diffuseTexture = tex;
      // the PBR sun + sky fill is bright, so keep albedo down to avoid clipping / bloom wash-out
      const k = 0.8;
      m.diffuseColor = new Color3(color[0] * k, color[1] * k, color[2] * k);
      m.specularColor = new Color3(spec, spec, spec * 1.08);
      m.specularPower = pow;
      m.backFaceCulling = !twoSided;
      return m;
    };
    L.roadStreet = std('ldRoadStreet', roadTexture(s, 'street'), [1, 1, 1], 0.34, 76, true);
    L.roadA = std('ldRoadA', roadTexture(s, 'aroad'), [1, 1, 1], 0.36, 84, true);
    L.roadMotorway = std('ldRoadM25', roadTexture(s, 'motorway'), [1, 1, 1], 0.34, 80, true);
    L.pavement = std('ldPavement', this.roadTex.sidewalk, [0.88, 0.86, 0.82], 0.2, 44, true);
    L.embank = std('ldEmbank', this.roadTex.sidewalk, [0.62, 0.6, 0.56], 0.22, 40, true);
    L.grass = std('ldGrass', grassTexture(s), [0.86, 0.95, 0.82], 0.04, 12, true);
    L.land = std('ldLand', null, [0.36, 0.4, 0.34], 0.02, 10, false);
    L.country = std('ldCountry', null, [0.25, 0.37, 0.21], 0.02, 10, false);
    L.brick = std('ldBrick', facadeTexture(s, 'brick'), [1, 1, 1], 0.16, 24, false);
    L.stucco = std('ldStucco', facadeTexture(s, 'stucco'), [1, 1, 1], 0.2, 26, false);
    L.glass = std('ldGlass', facadeTexture(s, 'glass'), [1, 1, 1], 0.72, 120, false);
    L.stone = std('ldStone', facadeTexture(s, 'stone'), [1, 1, 1], 0.18, 24, false);
    L.roofFlat = std('ldRoofFlat', null, [0.24, 0.25, 0.27], 0.26, 40, false);
    L.roofSlate = std('ldRoofSlate', null, [0.22, 0.25, 0.31], 0.3, 50, false);
    L.roofTile = std('ldRoofTile', null, [0.52, 0.27, 0.19], 0.14, 24, false);
    L.chimney = std('ldChimney', null, [0.42, 0.25, 0.19], 0.1, 16, false);
    L.white = std('ldMarkWhite', null, [0.92, 0.92, 0.88], 0.12, 30, true);
    L.puddleMat = null;
    L.roadMats = [L.roadStreet, L.roadA, L.roadMotorway];
    // keep the base World materials looking right where legacy code touches them
    this.asphaltMat.diffuseColor = new Color3(0.58, 0.59, 0.62);
    this.asphaltMat.diffuseTexture = this.roadTex.road;
    // The engine mirrors X (root.scale.x = -1), which reverses triangle winding, so the river ribbon
    // must be double sided or it is culled and the Thames disappears under the city.
    this.waterMat.backFaceCulling = false;
    this.waterMat.diffuseColor = new Color3(0.1, 0.26, 0.43);
    this.waterMat.specularColor = new Color3(0.72, 0.84, 0.96);
    this.waterMat.specularPower = 190;
    void quality;
  },

  /* ---------- ground ---------- */
  buildLondonGround(this: any) {
    const s = this.scene;
    const L = this.lon;
    const country = MeshBuilder.CreateGround('ldCountry', { width: 3400, height: 3400 }, s);
    country.position.y = -0.08;
    country.material = L.country;
    country.receiveShadows = false;
    country.isPickable = false;
    country.freezeWorldMatrix();
    const urban = MeshBuilder.CreateGround('ldUrban', { width: 2300, height: 2200 }, s);
    urban.position.set(6, -0.055, 86);
    urban.material = L.land;
    urban.receiveShadows = true;
    urban.isPickable = false;
    urban.freezeWorldMatrix();
  },

  buildLondonParks(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const L = this.lon;
    const rng = makeRng(5150);
    const geo = new Geo();
    const trees: { x: number; z: number; s: number }[] = [];
    for (const pk of PARKS) {
      const c = project(pk.lat, pk.lon);
      const rx = pk.rx, rz = pk.rz;
      const seg = 26;
      const cx = c.x, cz = c.z;
      // flat ellipse fan (grass)
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        geo.addTri(
          [cx, 0.008, cz],
          [cx + Math.cos(a0) * rx, 0.008, cz + Math.sin(a0) * rz],
          [cx + Math.cos(a1) * rx, 0.008, cz + Math.sin(a1) * rz],
          [0.5, 0.5, 0.5 + Math.cos(a0) * rx * 0.04, 0.5 + Math.sin(a0) * rz * 0.04, 0.5 + Math.cos(a1) * rx * 0.04, 0.5 + Math.sin(a1) * rz * 0.04],
          [0, 1, 0],
        );
      }
      // trees
      const n = Math.max(4, Math.min(quality === 'high' ? 34 : 18, Math.round((rx * rz) / 5)));
      for (let i = 0; i < n; i++) {
        const a = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * 0.86;
        const tx = cx + Math.cos(a) * rx * r;
        const tz = cz + Math.sin(a) * rz * r;
        if (this._thames && this._thames.near(tx, tz, 10) < 6) continue;
        trees.push({ x: tx, z: tz, s: rng.range(2.1, 3.4) });
      }
    }
    const gm = geo.mesh('ldParks', s, L.grass, true);
    if (gm) gm.receiveShadows = true;
    this.buildTreeMeshes(trees, 'ldParkTrees');
  },

  /** London plane trees: trunk cylinder + clustered rounded foliage, merged by material. */
  buildTreeMeshes(this: any, trees: { x: number; z: number; s: number }[], name: string) {
    if (!trees.length) return;
    const s = this.scene;
    const trunks: Mesh[] = [];
    const leaves: Mesh[] = [];
    const rng = makeRng(9911 + trees.length);
    const leafMat = this.leafMat;
    const trunkMat = this.trunkMat;
    for (const t of trees) {
      const h = 2.6 + t.s * 0.75;
      const tr = MeshBuilder.CreateCylinder('ldTrunk', { diameterTop: 0.2 + t.s * 0.03, diameterBottom: 0.34 + t.s * 0.05, height: h, tessellation: 6 }, s);
      tr.position.set(t.x, h / 2, t.z);
      tr.material = trunkMat;
      trunks.push(tr);
      const n = 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng.range(0, 1);
        const r = i === 0 ? 0 : t.s * 0.42;
        const dia = i === 0 ? t.s * 1.85 : t.s * rng.range(1.15, 1.5);
        const b = MeshBuilder.CreateSphere('ldLeaf', { diameter: dia, segments: 6 }, s);
        b.position.set(t.x + Math.cos(a) * r, h + (i === 0 ? t.s * 0.45 : t.s * rng.range(0.1, 0.5)), t.z + Math.sin(a) * r);
        b.scaling.set(1, 0.86, 1);
        b.material = leafMat;
        leaves.push(b);
      }
    }
    for (const [arr, nm] of [[trunks, name + 'Trunks'], [leaves, name + 'Leaves']] as [Mesh[], string][]) {
      const m = Mesh.MergeMeshes(arr, true, true, undefined, false, true);
      if (m) {
        m.name = nm;
        m.isPickable = false;
        m.receiveShadows = false;
        m.freezeWorldMatrix();
      }
    }
  },

  /* ---------- river Thames ---------- */
  buildLondonThames(this: any) {
    const s = this.scene;
    const L = this.lon;
    const th = this._thames;
    const ways = th.ways.map((pts: [number, number][]) => pts.map(([x, z]) => ({ x, z })));
    const water = thamesGeo(ways, 0.016, 15, 22);
    const wm = water.mesh('ldThames', s, this.waterMat, false);
    if (wm) wm.receiveShadows = false;
    // embankment quays either side of the water
    for (const side of [-1, 1]) {
      const emb = thamesGeo(ways, 0.032, 2.4, 6, side, 8.6);
      emb.mesh('ldEmbank' + (side > 0 ? 'L' : 'R'), s, L.embank, false);
    }
  },

  /* ---------- roads ---------- */
  buildLondonRoads(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const L = this.lon;
    const chains = roadChains();
    const byCls: RoadChain[][] = [[], [], [], [], [], []];
    for (const c of chains) byCls[c.cls]?.push(c);
    const clip = makeRiverClip(this._thames.ways);
    const mk = (list: RoadChain[], y: number, vScale: number, mat: StandardMaterial, name: string) => {
      if (!list.length) return;
      const g = ribbonGeo(list, y, vScale, 0, 0, 0, clip);
      g.mesh(name, s, mat, false);
    };
    mk(byCls[0], 0.085, 16, L.roadMotorway, 'ldM25');
    mk(byCls[1], 0.075, 12, L.roadA, 'ldTrunkRoads');
    mk(byCls[2], 0.065, 12, L.roadA, 'ldPrimaryRoads');
    mk(byCls[3], 0.055, 12, L.roadA, 'ldSecondaryRoads');
    mk(byCls[4], 0.045, 10, L.roadStreet, 'ldTertiaryRoads');
    mk(byCls[5], 0.036, 10, L.roadStreet, 'ldLocalStreets');

    // pavements along the main roads and all central streets
    const pav: RoadChain[] = [];
    for (const c of chains) {
      if (c.cls === 0) continue;
      const mid = c.pts[c.pts.length >> 1];
      const d = Math.hypot(mid.x - 6, mid.z - 16);
      if (c.cls <= 3 ? d < 560 || Math.hypot(c.pts[0].x, c.pts[0].z) < 560 : d < 240) pav.push(c);
    }
    // merge both sides into one geometry each
    for (const side of [-1, 1]) {
      const g = new Geo();
      for (const c of pav) {
        const sub = ribbonGeo([c], 0.03, 6, 0.6, side, c.w / 2 + 0.7, clip);
        // append sub geometry into g
        const base = g.pos.length / 3;
        g.pos.push(...sub.pos);
        g.uv.push(...sub.uv);
        for (const i of sub.idx) g.idx.push(i + base);
      }
      g.mesh('ldPavement' + (side > 0 ? 'L' : 'R'), s, L.pavement, false);
    }
    void quality;
  },

  /* ---------- buildings ---------- */
  buildLondonBuildings(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const L = this.lon;
    const th = this._thames;
    const inPark = (x: number, z: number) => {
      for (const pk of PARKS) {
        const c = project(pk.lat, pk.lon);
        const dx = (x - c.x) / (pk.rx + 1.5), dz = (z - c.z) / (pk.rz + 1.5);
        if (dx * dx + dz * dz < 1) return true;
      }
      return false;
    };
    const lmPts = LANDMARKS.map((lm) => ({ ...project(lm.lat, lm.lon), r: KEEP_CLEAR[lm.id] ?? 6 }));
    const nearLm = (x: number, z: number, pad = 0) => {
      for (const p of lmPts) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
      return false;
    };
    const buckets = {
      brick: new Geo(),
      stucco: new Geo(),
      glass: new Geo(),
      stone: new Geo(),
      roofFlat: new Geo(),
      roofSlate: new Geo(),
      roofTile: new Geo(),
      chimney: new Geo(),
    };
    const addBuildingFootprint = (poly: { x: number; z: number }[], h: number, style: 'brick' | 'stucco' | 'glass' | 'stone', roofKind: 'flat' | 'slate' | 'tile') => {
      const g = buckets[style];
      let perim = 0;
      let area = 0;
      let cx = 0, cz = 0;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        area += a.x * b.z - b.x * a.z;
        cx += a.x;
        cz += a.z;
      }
      cx /= poly.length;
      cz /= poly.length;
      const ccw = area > 0; // sign in XZ
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        // outward normal
        let nx = ccw ? dz : -dz;
        let nz = ccw ? -dx : dx;
        if ((a.x + b.x) / 2 * nx + (a.z + b.z) / 2 * nz - (cx * nx + cz * nz) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const u0 = perim / WALL_TEX_W, u1 = (perim + len) / WALL_TEX_W;
        const v0 = 0, v1 = h / WALL_TEX_H;
        g.addQuad([a.x, 0, a.z], [b.x, 0, b.z], [b.x, h, b.z], [a.x, h, a.z], [u0, v0, u1, v0, u1, v1, u0, v1], [nx, 0, nz]);
        perim += len;
      }
      // roof: flat deck for all, plus a sloped gable for houses
      const rg = roofKind === 'flat' ? buckets.roofFlat : roofKind === 'tile' ? buckets.roofTile : buckets.roofSlate;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        rg.addTri([cx, h, cz], [a.x, h, a.z], [b.x, h, b.z], [0.5, 0.5, 0.5 + (a.x - cx) * 0.1, 0.5 + (a.z - cz) * 0.1, 0.5 + (b.x - cx) * 0.1, 0.5 + (b.z - cz) * 0.1], [0, 1, 0]);
      }
      if (roofKind !== 'flat') {
        // simple hipped/gabled cap: raise roof edges to a ridge line through the centroid
        let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
        for (const p of poly) {
          minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
        }
        const alongX = maxX - minX >= maxZ - minZ;
        const rh = Math.min(3.2, Math.max(1.4, (alongX ? maxZ - minZ : maxX - minX) * 0.42));
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i], b = poly[(i + 1) % poly.length];
          // ridge projection of each point to the centre line
          const rax = alongX ? a.x : cx, raz = alongX ? cz : a.z;
          const rbx = alongX ? b.x : cx, rbz = alongX ? cz : b.z;
          const mx = (a.x + b.x) / 2 - cx, mz = (a.z + b.z) / 2 - cz;
          const ml = Math.hypot(mx, mz) || 1;
          const outN: V3 = [-mx / ml, 0.8, -mz / ml];
          rg.addQuad([a.x, h, a.z], [b.x, h, b.z], [rbx, h + rh, rbz], [rax, h + rh, raz], [0, 0, 1, 0, 1, 0.5, 0, 0.5], outN);
        }
        if (h < 22) {
          // chimney stack
          buckets.chimney.addBox(cx + (alongX ? (maxX - minX) * 0.22 : 0), h + rh - 0.4, cz + (alongX ? 0 : (maxZ - minZ) * 0.22), 0.7, 1.6, 0.55, 0.2, true);
          buckets.chimney.addBox(cx - (alongX ? (maxX - minX) * 0.22 : 0), h + rh - 0.4, cz - (alongX ? 0 : (maxZ - minZ) * 0.22), 0.7, 1.6, 0.55, 0.2, true);
        }
      }
    };

    /* --- 1. real OSM building footprints in central London --- */
    const rng = makeRng(777);
    const used = new Set<string>();
    let osmCount = 0;
    const fp = buildingFootprints();
    let pts = 0;
    for (const b of fp) {
      if (quality === 'low' && osmCount > 3000) break;
      const poly: { x: number; z: number }[] = [];
      let cx = 0, cz = 0;
      for (let i = 0; i + 1 < b.p.length; i += 2) {
        poly.push({ x: b.p[i], z: b.p[i + 1] });
        cx += b.p[i];
        cz += b.p[i + 1];
      }
      if (poly.length < 3) continue;
      cx /= poly.length;
      cz /= poly.length;
      // keep streets clear: skip footprints whose centroid sits on a road
      const hr = nearestRoad(cx, cz, 5, 18);
      if (hr && hr.dist < hr.chain.w / 2 + 0.5) continue;
      if (th.near(cx, cz, 14) < 9.5) continue;
      // no footprint may overhang the Thames: check every corner, not just the centroid
      let wet = false;
      for (const p of poly) {
        if (th.near(p.x, p.z, 14) < 8.8) {
          wet = true;
          break;
        }
      }
      if (wet) continue;
      if (inPark(cx, cz) || nearLm(cx, cz)) continue;
      let area = 0;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], bb = poly[(i + 1) % poly.length];
        area += a.x * bb.z - bb.x * a.z;
      }
      if (Math.abs(area) < 6) continue;
      const h = b.h;
      const r = rng.next();
      const style: 'brick' | 'stucco' | 'glass' | 'stone' = h > 34 ? 'glass' : h < 20 ? (r < 0.46 ? 'brick' : r < 0.72 ? 'stucco' : 'stone') : r < 0.3 ? 'stone' : r < 0.6 ? 'glass' : r < 0.8 ? 'brick' : 'stucco';
      const roofKind = h > 26 ? 'flat' : style === 'brick' ? 'slate' : 'flat';
      addBuildingFootprint(poly, h, style, roofKind);
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      for (const p of poly) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
      }
      this.addColliderBox((minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2, (maxZ - minZ) / 2, h);
      used.add(`${Math.round(cx / 6)}_${Math.round(cz / 6)}`);
      osmCount++;
      pts += poly.length;
    }

    /* --- 2. procedural London along the roads outside the OSM core --- */
    const chains = roadChains();
    const spotFree = (x: number, z: number, r: number): boolean => {
      if (this.queryColliders(x, z, r + 0.4).length) return false;
      if (inPark(x, z) || nearLm(x, z, r)) return false;
      if (th.near(x, z, r + 7) < 7 + r) return false;
      const near = nearestRoad(x, z, 5, 18);
      if (near && near.dist < near.chain.w / 2 + 0.8) return false;
      return true;
    };
    const towers = [
      { ...project(51.5049, -0.0205), r: 30, boost: 1 }, // Canary Wharf
      { ...project(51.5155, -0.0922), r: 24, boost: 0.8 }, // City
      { ...project(51.5045, -0.0865), r: 12, boost: 0.7 }, // London Bridge
      { ...project(51.502, 0.01), r: 22, boost: 0.7 }, // Canning Town / Docklands
      { ...project(51.3762, -0.0982), r: 16, boost: 0.55 }, // Croydon
      { ...project(51.556, -0.2796), r: 14, boost: 0.45 }, // Wembley
      { ...project(51.5416, -0.0042), r: 16, boost: 0.6 }, // Stratford
      { ...project(51.4613, -0.1156), r: 12, boost: 0.4 }, // Brixton
    ];
    const townCentres = DISTRICTS.map((d) => ({ ...project(d.lat, d.lon), tier: d.tier }));
    const towerBoost = (x: number, z: number): number => {
      let b = 0;
      for (const t of towers) {
        const d = Math.hypot(x - t.x, z - t.z);
        if (d < t.r) b = Math.max(b, t.boost * (1 - d / t.r + 0.35));
      }
      return b;
    };
    const nearTown = (x: number, z: number): number => {
      let best = 0;
      for (const t of townCentres) {
        const d = Math.hypot(x - t.x, z - t.z);
        const rad = t.tier === 0 ? 34 : t.tier === 1 ? 40 : 30;
        if (d < rad) best = Math.max(best, 1 - d / rad);
      }
      return best;
    };
    const maxProc = quality === 'high' ? 2300 : 1350;
    let procCount = 0;
    const brng = makeRng(424242);
    const townRng = makeRng(1337);
    // shuffle chain order deterministically so all areas get a fair share
    const order: number[] = [];
    for (let i = 0; i < chains.length; i++) order.push(i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(townRng.next() * (i + 1));
      const t = order[i]; order[i] = order[j]; order[j] = t;
    }
    for (const ci of order) {
      if (procCount >= maxProc) break;
      const c = chains[ci];
      if (c.cls === 0 || c.len < 8) continue;
      const mid = c.pts[c.pts.length >> 1];
      if (Math.hypot(mid.x - 8, mid.z - 16) < 168) continue; // OSM core
      if (Math.abs(mid.x) > 1090 || mid.z < -890 || mid.z > 1050) continue; // inside the M25 belt
      const town = nearTown(mid.x, mid.z);
      if (town <= 0 && c.cls >= 4 && brng.next() > 0.22) continue;
      if (town <= 0 && brng.next() > 0.55) continue;
      // step along the chain, place a row of buildings on each side
      const step = c.cls <= 2 ? 12.5 : 11;
      for (let s = 4; s < c.len - 4; s += step) {
        for (const side of [-1, 1]) {
          if (procCount >= maxProc) break;
          if (town <= 0 && brng.next() > 0.5) continue;
          // point + direction at s
          let acc = 0;
          let si = 0;
          while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
          const a = c.pts[si], b = c.pts[si + 1];
          const segL = c.cum[si + 1] - c.cum[si] || 1;
          const t = (s - c.cum[si]) / segL;
          const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
          void acc;
          let dx = b.x - a.x, dz = b.z - a.z;
          const dl = Math.hypot(dx, dz) || 1;
          dx /= dl; dz /= dl;
          // left of travel = (dz, -dx); side +1 = left, -1 = right
          const nx = dz * side, nz = -dx * side;
          const tb = towerBoost(px, pz);
          const r = brng.next();
          let w: number, d: number, h: number;
          let style: 'brick' | 'stucco' | 'glass' | 'stone';
          let roofKind: 'flat' | 'slate' | 'tile' = 'flat';
          if (tb > 0.25 || (town > 0.55 && r < 0.16)) {
            // office / tower
            w = brng.range(7.5, 11.5);
            d = brng.range(7.5, 11.5);
            h = 24 + (tb + (r < 0.2 ? 0.4 : 0)) * brng.range(35, 95) + brng.range(0, 14);
            style = 'glass';
          } else {
            const inner = town > 0 || Math.hypot(px, pz) < 420;
            w = inner ? brng.range(8.5, 12.5) : brng.range(8, 10.5);
            d = inner ? brng.range(7, 9.5) : brng.range(6.5, 8.5);
            h = inner ? brng.range(11, 19) : brng.range(7.5, 10.5);
            style = r < 0.5 ? 'brick' : r < 0.78 ? 'stucco' : r < 0.9 ? 'stone' : 'glass';
            roofKind = style === 'glass' ? 'flat' : r < 0.5 ? 'slate' : 'tile';
          }
          const off = c.w / 2 + 1.35 + 1.2 + d / 2;
          const bx = px + nx * off, bz = pz + nz * off;
          if (!spotFree(bx, bz, Math.max(w, d) * 0.52)) continue;
          if (Math.abs(bx) > 1110 || bz < -900 || bz > 1060) continue;
          // rotate footprint by the road heading (keep it axis-aligned only when the road is nearly axis-aligned to avoid odd corners)
          const yaw = Math.atan2(dx, dz);
          const cy = Math.cos(yaw), sy = Math.sin(yaw);
          // local box corners (x = width across? width along the road = w, depth away = d)
          const corners: { x: number; z: number }[] = [];
          for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as const) {
            // local z along road direction, local x along normal (nx,nz)
            corners.push({ x: bx + nx * u + dx * v, z: bz + nz * u + dz * v });
          }
          addBuildingFootprint(corners, h, style, roofKind);
          this.addColliderBox(bx, bz, w * 0.5 + 0.3, d * 0.5 + 0.3, h);
          procCount++;
          void cy;
          void sy;
        }
      }
    }

    const mats: [keyof typeof buckets, StandardMaterial, string][] = [
      ['brick', L.brick, 'ldBldBrick'],
      ['stucco', L.stucco, 'ldBldStucco'],
      ['glass', L.glass, 'ldBldGlass'],
      ['stone', L.stone, 'ldBldStone'],
      ['roofFlat', L.roofFlat, 'ldRoofFlat'],
      ['roofSlate', L.roofSlate, 'ldRoofSlate'],
      ['roofTile', L.roofTile, 'ldRoofTile'],
      ['chimney', L.chimney, 'ldChimneys'],
    ];
    for (const [key, mat, nm] of mats) {
      const m = buckets[key].mesh(nm, s, mat, true);
      if (m) m.freezeWorldMatrix();
    }
    this._stats = { osm: osmCount, proc: procCount, osmPts: pts };
  },

  /* ---------- street furniture: lamps, crossings, trees, benches, bins ---------- */
  buildLondonStreetFurniture(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const L = this.lon;
    const rng = makeRng(6021);
    const chains = roadChains();
    const metal: Mesh[] = [];
    const glow: Mesh[] = [];
    const white: Mesh[] = [];
    const beacons: Mesh[] = [];
    const wood: Mesh[] = [];
    const dark: Mesh[] = [];
    const trees: { x: number; z: number; s: number }[] = [];

    const addLamp = (x: number, z: number, yaw: number, tall = true) => {
      const h = tall ? 7.6 : 5.6;
      const base = MeshBuilder.CreateCylinder('ldLampBase', { diameter: 0.34, height: 0.7, tessellation: 8 }, s);
      base.position.set(x, 0.35, z);
      base.material = this.metalMat;
      metal.push(base);
      const pole = MeshBuilder.CreateCylinder('ldLampPole', { diameterTop: 0.09, diameterBottom: 0.17, height: h, tessellation: 6 }, s);
      pole.position.set(x, h / 2 + 0.2, z);
      pole.material = this.metalMat;
      metal.push(pole);
      const arm = MeshBuilder.CreateBox('ldLampArm', { width: 0.09, height: 0.09, depth: 1.9 }, s);
      const ax = x + Math.sin(yaw) * 0.85, az = z + Math.cos(yaw) * 0.85;
      arm.position.set(ax, h + 0.2, az);
      arm.rotation.y = yaw;
      arm.material = this.metalMat;
      metal.push(arm);
      const hx = x + Math.sin(yaw) * 1.75, hz = z + Math.cos(yaw) * 1.75;
      const head = MeshBuilder.CreateBox('ldLampHead', { width: 0.32, height: 0.14, depth: 0.8 }, s);
      head.position.set(hx, h + 0.16, hz);
      head.rotation.y = yaw;
      head.material = this.metalMat;
      metal.push(head);
      const gl = MeshBuilder.CreateBox('ldLampGlow', { width: 0.26, height: 0.05, depth: 0.64 }, s);
      gl.position.set(hx, h + 0.08, hz);
      gl.rotation.y = yaw;
      gl.material = this.lampMat;
      glow.push(gl);
      this.lampHeads.push([hx, hz]);
    };

    const addZebra = (x: number, z: number, yaw: number, w: number) => {
      // stripes across the road
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      const nx = Math.cos(yaw), nz = -Math.sin(yaw);
      const stripes = Math.max(4, Math.min(9, Math.round(w / 1.1)));
      const span = w - 1.6;
      for (let i = 0; i < stripes; i++) {
        const u = -span / 2 + ((i + 0.5) * span) / stripes;
        const st = MeshBuilder.CreateBox('ldZebra', { width: 0.46, height: 0.012, depth: 2.3 }, s);
        st.position.set(x + nx * u, 0.078, z + nz * u);
        st.rotation.y = yaw;
        st.material = L.white;
        white.push(st);
      }
      // Belisha beacons either side
      for (const side of [-1, 1]) {
        const px = x + nx * side * (w / 2 + 1.1), pz = z + nz * side * (w / 2 + 1.1);
        const pole = MeshBuilder.CreateCylinder('ldBeaconPole', { diameter: 0.1, height: 3.2, tessellation: 6 }, s);
        pole.position.set(px, 1.6, pz);
        pole.material = this.metalMat;
        metal.push(pole);
        const stripe = MeshBuilder.CreateCylinder('ldBeaconBand', { diameter: 0.13, height: 0.55, tessellation: 6 }, s);
        stripe.position.set(px, 1.75, pz);
        stripe.material = L.white;
        white.push(stripe);
        const globe = MeshBuilder.CreateSphere('ldBeacon', { diameter: 0.46, segments: 8 }, s);
        globe.position.set(px, 3.35, pz);
        globe.material = this.matsYellow;
        beacons.push(globe);
      }
    };

    const addBench = (x: number, z: number, yaw: number) => {
      for (let i = 0; i < 3; i++) {
        const sl = MeshBuilder.CreateBox('ldBenchSlat', { width: 2.1, height: 0.05, depth: 0.15 }, s);
        sl.position.set(x, 0.55, z);
        sl.rotation.y = yaw;
        sl.position.x += Math.cos(yaw) * (i - 1) * 0.17;
        sl.position.z += -Math.sin(yaw) * (i - 1) * 0.17;
        sl.material = this.woodMat;
        wood.push(sl);
      }
      for (const e of [-0.85, 0.85]) {
        const leg = MeshBuilder.CreateBox('ldBenchLeg', { width: 0.45, height: 0.55, depth: 0.08 }, s);
        leg.position.set(x + Math.cos(yaw) * e, 0.28, z - Math.sin(yaw) * e);
        leg.rotation.y = yaw;
        leg.material = this.metalMat;
        metal.push(leg);
      }
      const back = MeshBuilder.CreateBox('ldBenchBack', { width: 2.1, height: 0.4, depth: 0.07 }, s);
      back.position.set(x - Math.sin(yaw) * 0.28, 0.82, z - Math.cos(yaw) * 0.28);
      back.rotation.y = yaw;
      back.material = this.woodMat;
      wood.push(back);
    };

    const addBin = (x: number, z: number) => {
      const b = MeshBuilder.CreateCylinder('ldBin', { diameter: 0.62, height: 0.95, tessellation: 8 }, s);
      b.position.set(x, 0.48, z);
      b.material = this.roofMat;
      dark.push(b);
      const rim = MeshBuilder.CreateTorus('ldBinRim', { diameter: 0.66, thickness: 0.09, tessellation: 8 }, s);
      rim.position.set(x, 0.96, z);
      rim.material = this.metalMat;
      metal.push(rim);
    };

    const central: RoadChain[] = [];
    for (const c of chains) {
      if (c.cls === 0 || c.len < 6) continue;
      const mid = c.pts[c.pts.length >> 1];
      const d = Math.hypot(mid.x - 8, mid.z - 16);
      if (d < 230 && c.cls >= 2) central.push(c);
    }
    // lamps: central streets + main roads out to ~420
    for (const c of chains) {
      if (c.cls === 0 || c.cls === 5) continue;
      const mid = c.pts[c.pts.length >> 1];
      if (Math.hypot(mid.x - 8, mid.z - 16) > 380) continue;
      const step = c.cls <= 2 ? 26 : 32;
      let side = 1;
      for (let s = 6 + rng.next() * 6; s < c.len - 4; s += step) {
        // point at s
        let si = 0;
        while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
        const a = c.pts[si], b = c.pts[si + 1];
        const segL = c.cum[si + 1] - c.cum[si] || 1;
        const t = (s - c.cum[si]) / segL;
        const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
        let dx = b.x - a.x, dz = b.z - a.z;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const nx = dz * side, nz = -dx * side;
        const off = c.w / 2 + 1.9;
        const lx = px + nx * off, lz = pz + nz * off;
        if (this.queryColliders(lx, lz, 0.4).length) continue;
        // arm reaches over the road: yaw points from pole back toward the road centre
        const yaw = Math.atan2(-nx, -nz);
        addLamp(lx, lz, yaw, c.cls <= 2);
        side = -side;
      }
    }
    // zebra crossings, benches, bins, trees on central streets
    const zrng = makeRng(8123);
    let zebras = 0;
    for (let i = 0; i < central.length && zebras < 16; i += Math.max(1, Math.floor(central.length / 26))) {
      const c = central[i];
      if (c.cls < 3 || c.len < 14) continue;
      const s = zrng.range(5, c.len - 5);
      let si = 0;
      while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
      const a = c.pts[si], b = c.pts[si + 1];
      const segL = c.cum[si + 1] - c.cum[si] || 1;
      const t = (s - c.cum[si]) / segL;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      addZebra(x, z, yaw, c.w);
      zebras++;
    }
    const maxTrees = quality === 'high' ? 150 : 90;
    let placed = 0;
    for (let i = 0; i < central.length && placed < maxTrees; i += 2) {
      const c = central[i];
      if (c.cls < 3) continue;
      for (let k = 0; k < 2 && placed < maxTrees; k++) {
        const s = zrng.range(4, Math.max(5, c.len - 4));
        let si = 0;
        while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
        const a = c.pts[si], b = c.pts[si + 1];
        const segL = c.cum[si + 1] - c.cum[si] || 1;
        const t = (s - c.cum[si]) / segL;
        const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
        let dx = b.x - a.x, dz = b.z - a.z;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const side = zrng.chance(0.5) ? 1 : -1;
        const off = c.w / 2 + 2.0;
        const tx = px + dz * side * off, tz = pz - dx * side * off;
        if (this.queryColliders(tx, tz, 0.9).length) continue;
        if (this._thames.near(tx, tz, 10) < 6.5) continue;
        const hr = nearestRoad(tx, tz, 5, 8);
        if (hr && hr.dist < hr.chain.w / 2 + 0.7) continue;
        trees.push({ x: tx, z: tz, s: zrng.range(1.7, 2.5) });
        placed++;
        if (zrng.chance(0.32)) addBench(tx + dz * side * 1.4, tz - dx * side * 1.4, Math.atan2(dx, dz));
        if (zrng.chance(0.24)) addBin(px + dz * side * (c.w / 2 + 1.7), pz - dx * side * (c.w / 2 + 1.7));
      }
    }
    this.buildTreeMeshes(trees, 'ldStreetTrees');
    const merges: [Mesh[], string, any][] = [
      [metal, 'ldStreetMetal', this.metalMat],
      [glow, 'ldStreetLampGlow', this.lampMat],
      [white, 'ldStreetWhite', L.white],
      [beacons, 'ldBeacons', this.matsYellow],
      [wood, 'ldStreetWood', this.woodMat],
      [dark, 'ldStreetDark', this.roofMat],
    ];
    for (const [arr, name, mat] of merges) {
      if (!arr.length) continue;
      const m = Mesh.MergeMeshes(arr, true, true, undefined, false, true);
      if (m) {
        m.name = name;
        m.material = mat;
        m.isPickable = false;
        m.receiveShadows = false;
        m.freezeWorldMatrix();
      }
    }
  },

  /* ---------- parking spots ---------- */
  buildLondonParking(this: any) {
    const rng = makeRng(555777);
    const chains = roadChains();
    const spots: any[] = [];
    for (const c of chains) {
      if (c.cls < 2 || c.cls === 0 || c.len < 10) continue;
      const mid = c.pts[c.pts.length >> 1];
      if (Math.hypot(mid.x - 8, mid.z - 16) > 260) continue;
      for (let s = 5; s < c.len - 5; s += 13) {
        if (!rng.chance(0.36)) continue;
        let si = 0;
        while (si < c.pts.length - 2 && c.cum[si + 1] < s) si++;
        const a = c.pts[si], b = c.pts[si + 1];
        const segL = c.cum[si + 1] - c.cum[si] || 1;
        const t = (s - c.cum[si]) / segL;
        const px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t;
        let dx = b.x - a.x, dz = b.z - a.z;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const off = c.w / 2 - 1.25;
        const x = px + dz * off, z = pz - dx * off;
        if (this.queryColliders(x, z, 1.2).length) continue;
        spots.push({ x, z, yaw: Math.atan2(dx, dz) });
      }
    }
    this.parking = spots.slice(0, 180);
  },

  pickLondonSpawn(this: any) {
    // Parliament Square, Westminster: on the pavement beside the road facing Big Ben
    const target = { x: 5, z: 27 };
    const h = nearestRoad(target.x, target.z, 4, 70);
    if (h) {
      const dx = Math.sin(h.yaw), dz = Math.cos(h.yaw);
      const lx = dz, lz = -dx;
      const off = h.chain.w / 2 + 1.5;
      this.spawn = { x: h.x + lx * off, z: h.z + lz * off };
    } else {
      this.spawn = { x: 5, z: 27 };
    }
    this.bscGarage = { x: this.spawn.x, z: this.spawn.z, yaw: 0 };
  },

  /* ---------- puddles, lamp pools, signals ---------- */
  buildLondonPuddles(this: any, quality: 'high' | 'low') {
    const s = this.scene;
    const rng = makeRng(8801);
    const mat = new StandardMaterial('ldPuddle', s);
    mat.diffuseTexture = createPuddleTexture(s);
    mat.diffuseColor = new Color3(0.17, 0.19, 0.24);
    mat.specularColor = new Color3(0.78, 0.84, 1);
    mat.specularPower = 300;
    mat.alpha = 0.42;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    this.puddleMat = mat;
    const parts: Mesh[] = [];
    const want = quality === 'high' ? 54 : 30;
    let made = 0;
    for (let tries = 0; tries < 200 && made < want; tries++) {
      const a = rng.next() * Math.PI * 2, d = rng.next() * 240;
      const h = nearestRoad(8 + Math.cos(a) * d, 16 + Math.sin(a) * d, 4, 16);
      if (!h) continue;
      const lx = Math.sin(h.yaw), lz = Math.cos(h.yaw);
      const side = rng.chance(0.5) ? 1 : -1;
      const off = side * (h.chain.w / 2 - rng.range(1.4, 2.8));
      const p = MeshBuilder.CreateGround('ldPuddle', { width: 1, height: 1 }, s);
      p.position.set(h.x + lz * off, 0.088, h.z - lx * off);
      p.rotation.y = rng.range(0, 6.28);
      const sz = rng.range(2.2, 5);
      p.scaling.set(sz * rng.range(0.8, 1.5), 1, sz * rng.range(0.5, 0.9));
      p.material = mat;
      parts.push(p);
      made++;
    }
    const m = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (m) {
      m.name = 'ldPuddles';
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
  },

  buildLondonLampPools(this: any) {
    const s = this.scene;
    const mat = new StandardMaterial('ldLampPool', s);
    mat.disableLighting = true;
    mat.alphaMode = 1;
    mat.disableDepthWrite = true;
    mat.backFaceCulling = false;
    mat.fogEnabled = true;
    mat.emissiveTexture = createLampPoolTexture(s);
    mat.emissiveColor = new Color3(0.1, 0.08, 0.05);
    mat.diffuseColor = new Color3(0, 0, 0);
    mat.specularColor = new Color3(0, 0, 0);
    this.poolMat = mat;
    if (!this.lampHeads.length) return;
    const parts: Mesh[] = [];
    for (const [lx, lz] of this.lampHeads) {
      const p = MeshBuilder.CreateGround('ldPool', { width: 10, height: 10 }, s);
      p.position.set(lx, 0.089, lz);
      p.material = mat;
      parts.push(p);
    }
    const m = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (m) {
      m.name = 'ldLampPools';
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
  },

  buildLondonSignals(this: any) {
    const s = this.scene;
    const nodes = signalNodesList();
    this._sigIndex = new Map<number, number>();
    const poles: Mesh[] = [];
    nodes.forEach((gi, idx) => {
      const p = this._geoNode(gi);
      this._sigIndex.set(gi, idx);
      const phase = (idx * 3.7) % 16;
      this.lightPhase.push(phase);
      // two poles per junction: E-W bulb and N-S bulb
      const ew = MeshBuilder.CreateSphere('ldSigEW', { diameter: 0.42, segments: 7 }, s);
      ew.position.set(p.x + 3.6, 4.9, p.z + 3.2);
      ew.material = this.matsGreen;
      const ns = MeshBuilder.CreateSphere('ldSigNS', { diameter: 0.42, segments: 7 }, s);
      ns.position.set(p.x - 3.6, 4.9, p.z - 3.2);
      ns.material = this.matsRed;
      this.lights.push({ ix: idx, iz: 0, ns, ew });
      for (const [ox, oz] of [[3.6, 3.2], [-3.6, -3.2]] as const) {
        const pole = MeshBuilder.CreateCylinder('ldSigPole', { diameter: 0.15, height: 5.0, tessellation: 6 }, s);
        pole.position.set(p.x + ox, 2.5, p.z + oz);
        pole.material = this.metalMat;
        poles.push(pole);
        const box = MeshBuilder.CreateBox('ldSigHead', { width: 0.4, height: 1.05, depth: 0.4 }, s);
        box.position.set(p.x + ox, 5.05, p.z + oz);
        box.material = this.metalMat;
        poles.push(box);
        // red + amber static lenses beside the live bulb (decorative)
        const red = MeshBuilder.CreateSphere('ldSigRed', { diameter: 0.26, segments: 6 }, s);
        red.position.set(p.x + ox, 5.42, p.z + oz);
        red.material = this.matsRed;
        poles.push(red as any);
      }
    });
    const m = Mesh.MergeMeshes(poles, true, true, undefined, false, true);
    if (m) {
      m.name = 'ldSignalPoles';
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
  },

  _geoNode(this: any, gi: number): { x: number; z: number } {
    return graphNodePos(gi);
  },

  /** Live signal state for a junction graph node and a travel direction. */
  londonSignalGreen(this: any, gi: number, dirX: number, dirZ: number): boolean {
    const idx = this._sigIndex?.get(gi);
    if (idx === undefined) return true;
    const ph = this.lightPhase[idx] % 16;
    const nsGreen = ph < 7 || ph >= 9;
    const ew = Math.abs(dirX) > Math.abs(dirZ);
    return ew ? !nsGreen : nsGreen;
  },

  londonSignalYellow(this: any, gi: number, dirX: number, dirZ: number): boolean {
    const idx = this._sigIndex?.get(gi);
    if (idx === undefined) return false;
    const ph = this.lightPhase[idx] % 16;
    const ew = Math.abs(dirX) > Math.abs(dirZ);
    return ew ? ph === 15 : ph === 7 || ph === 8;
  },

  /* ---------- per-frame update (replaces the grid city update) ---------- */
  /* ---------- boats on the Thames ---------- */

  buildLondonBoats(this: any) {
    const s = this.scene;
    const ways = thamesWays();
    // pick long reaches of the central Thames for the river bus / tour boats to sail along.
    // The river is split at every bridge, so we rank ways by how much of them lies in central London
    // and top up with the longest reaches further out when the centre is cut into short pieces.
    type Reach = { pts: { x: number; z: number }[]; len: number; central: number };
    const all: Reach[] = [];
    for (const w of ways) {
      const raw: { x: number; z: number }[] = [];
      for (let i = 0; i + 1 < w.length; i += 2) raw.push({ x: w[i], z: w[i + 1] });
      if (raw.length < 2) continue;
      // resample to roughly even 3 m steps so boats glide round bends
      const pts: { x: number; z: number }[] = [raw[0]];
      for (let i = 1; i < raw.length; i++) {
        const a = raw[i - 1], b = raw[i];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.max(1, Math.round(d / 3));
        for (let k = 1; k <= n; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      }
      let len = 0;
      let best = 0;
      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        len += d;
        const mx = (pts[i].x + pts[i - 1].x) / 2, mz = (pts[i].z + pts[i - 1].z) / 2;
        if (mx > -300 && mx < 130 && mz > -40 && mz < 95) best += d;
      }
      if (len > 24) all.push({ pts, len, central: best });
    }
    const pick: Reach[] = all.filter((r) => r.central >= 24 && r.len >= 26).sort((a, b) => b.central - a.central).slice(0, 5);
    if (pick.length < 5) {
      const rest = all.filter((r) => !pick.includes(r) && r.len >= 80).sort((a, b) => b.len - a.len);
      for (const r of rest) {
        if (pick.length >= 5) break;
        pick.push(r);
      }
    }
    const specs = [
      { hull: '#e8ecf1', top: '#1f4f9c', stripe: '#e2231a', len: 11.5, wid: 2.9 },
      { hull: '#f1efe6', top: '#b3222b', stripe: '#1f4f9c', len: 10.4, wid: 2.8 },
      { hull: '#2b3038', top: '#d8ae4a', stripe: '#e8ecf1', len: 9.6, wid: 2.6 },
      { hull: '#7a4a2a', top: '#3b3f45', stripe: '#c9a227', len: 12.0, wid: 3.0 },
      { hull: '#e8ecf1', top: '#148a5a', stripe: '#f2c230', len: 10.8, wid: 2.8 },
    ];
    const boats: any[] = [];
    const matCache: Record<string, any> = this._boatMatCache || (this._boatMatCache = {});
    for (let bi = 0; bi < pick.length; bi++) {
      const way = pick[bi];
      const sp = { ...specs[bi % specs.length] };
      // shrink the boat a little on short reaches so it fits the stretch of river it sails
      const fit = Math.min(1, Math.max(0.62, (way.len - 5) / 24));
      sp.len *= fit;
      sp.wid *= Math.min(1, 0.6 + 0.4 * fit);
      const t = new TransformNode(`ldBoat${bi}`, s);
      const parts: Mesh[] = [];
      const mk = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, ry = 0) => {
        const m = MeshBuilder.CreateBox(`boatPart${parts.length}`, { width: w, height: h, depth: d }, s);
        m.position.set(x, y, z);
        if (ry) m.rotation.y = ry;
        // one material per colour shared by every boat keeps draw calls and shader variants low
        let mat = matCache[hex];
        if (!mat) {
          mat = new StandardMaterial(`ldBoatMat_${hex.slice(1)}`, s);
          mat.diffuseColor = Color3.FromHexString(hex).scale(0.78);
          mat.specularColor = new Color3(0.35, 0.4, 0.45);
          mat.specularPower = 80;
          matCache[hex] = mat;
        }
        m.material = mat;
        m.isPickable = false;
        parts.push(m);
        return m;
      };
      const L = sp.len;
      const W = sp.wid;
      // hull, pointed bow and stern
      mk(W, 1.0, L * 0.82, 0, 0.5, -L * 0.04, sp.hull);
      const bow = MeshBuilder.CreateCylinder(`boatBow${bi}`, { diameterTop: 0.06, diameterBottom: W * 1.38, height: L * 0.2, tessellation: 4 }, s);
      bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
      bow.position.set(0, 0.5, L * 0.47);
      bow.material = parts[0].material as StandardMaterial;
      bow.isPickable = false;
      parts.push(bow);
      mk(W * 0.94, 0.34, L * 0.77, 0, 0.22, -L * 0.04, '#22262d');
      mk(W * 0.98, 0.16, L * 0.8, 0, 1.02, -L * 0.04, sp.stripe);
      // main cabin
      const cabL = L * 0.56;
      const cabW = W * 0.82;
      mk(cabW, 1.5, cabL, 0, 1.8, -L * 0.1, sp.top);
      mk(cabW + 0.05, 0.1, cabL + 0.1, 0, 2.6, -L * 0.1, sp.hull);
      // window bands
      for (const side of [-1, 1]) mk(0.05, 0.62, cabL * 0.86, side * (cabW / 2 + 0.03), 2.02, -L * 0.1, '#1c2c3c');
      mk(cabW * 0.86, 0.62, 0.05, 0, 2.02, -L * 0.1 + cabL / 2 + 0.03, '#1c2c3c');
      mk(cabW * 0.86, 0.62, 0.05, 0, 2.02, -L * 0.1 - cabL / 2 - 0.03, '#1c2c3c');
      // upper sun-deck rail + funnel
      mk(cabW * 0.6, 0.34, cabL * 0.36, 0, 2.8, -L * 0.02, sp.hull);
      mk(0.32, 0.5, 0.32, 0, 3.0, -L * 0.28, sp.stripe);
      // mast with flag
      mk(0.07, 1.3, 0.07, 0, 3.8, L * 0.12, '#d8d8d8');
      mk(0.36, 0.24, 0.03, 0.2, 4.25, L * 0.12, sp.stripe);
      const body = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
      if (!body) {
        t.dispose();
        continue;
      }
      body.parent = t;
      body.name = `ldBoatBody${bi}`;
      body.isPickable = false;
      if (this.shadow) this.shadow.addShadowCaster(body, false);
      const startS = (way.len * (0.12 + 0.19 * bi)) % Math.max(1, way.len - 6);
      boats.push({ root: t, pts: way.pts, len: way.len, s: startS, speed: 2.6 + (bi % 3) * 0.6, dir: bi % 2 === 0 ? 1 : -1, bob: bi * 1.3 });
    }
    this.boats = boats;
    this.updateLondonBoats(0);
  },

  updateLondonBoats(this: any, dt: number) {
    const boats = this.boats;
    if (!boats || !boats.length) return;
    for (const b of boats) {
      b.bob += dt;
      const span = Math.max(1, b.len - 6);
      // glide back and forth along the reach (no teleporting on the short central stretches)
      b.s += b.dir * b.speed * dt;
      if (b.s > span) {
        b.s = span;
        b.dir = -1;
      } else if (b.s < 0) {
        b.s = 0;
        b.dir = 1;
      }
      const arc = b.s + 3;
      const pts = b.pts;
      let acc = 0;
      let placed = false;
      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        if (acc + d >= arc || i === pts.length - 1) {
          const t = d > 0.001 ? Math.min(1, Math.max(0, (arc - acc) / d)) : 0;
          const x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t;
          const z = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t;
          const dx = pts[i].x - pts[i - 1].x;
          const dz = pts[i].z - pts[i - 1].z;
          let yaw = Math.atan2(dx, dz);
          if (b.dir === -1) yaw += Math.PI;
          b.root.position.set(x, 0.06 + Math.sin(b.bob * 1.4) * 0.045, z);
          b.root.rotation.set(Math.sin(b.bob * 1.1) * 0.012, yaw, Math.sin(b.bob * 0.9 + 1) * 0.02);
          placed = true;
          break;
        }
        acc += d;
      }
      if (!placed) b.root.position.set(pts[0].x, 0.06, pts[0].z);
    }
  },

  update(this: any, dt: number, night: number) {
    this.lightTick += dt;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      if (!l || !l.ns || !l.ew) continue;
      this.lightPhase[i] = (this.lightPhase[i] + dt) % 16;
      const ph = this.lightPhase[i];
      const greenNS = ph < 7 || ph >= 9;
      const yellowNS = ph === 7 || ph === 8;
      const yellowEW = ph === 15;
      if (l.ns.material !== undefined) l.ns.material = yellowNS ? this.matsYellow : greenNS ? this.matsGreen : this.matsRed;
      if (l.ew.material !== undefined) l.ew.material = yellowEW ? this.matsYellow : !greenNS && !yellowNS ? this.matsGreen : this.matsRed;
    }
    const L = this.lon;
    const flick = 1 + Math.sin(this.lightTick * 37) * 0.03;
    for (const n of this.neonMats) {
      const k = (0.35 + night * 1.5) * (0.9 + 0.1 * Math.sin(this.lightTick * 13 + n.phase)) * flick;
      n.mat.emissiveColor.set(k, k, k);
    }
    if (L) {
      // lit office windows in the glass towers show up at night
      const e = 0.12 + night * 1.05;
      L.glass.emissiveColor.set(e * 0.95, e * 0.86, e * 0.62);
      L.roofFlat.emissiveColor.set(0, 0, 0);
    }
    this.updateLondonBoats(dt);
    const sh = 0.05 + night * 0.95;
    this.shopLitMat.emissiveColor.set(0.35 + 0.95 * sh, 0.28 + 0.72 * sh, 0.18 + 0.42 * sh);
    this.lampMat.emissiveColor.set(2.0 * (0.3 + night), 1.5 * (0.3 + night), 0.85 * (0.3 + night));

    // weather + wet streets (same logic as the grid city, tuned for the London road materials)
    const cam = this.scene.activeCamera;
    const fx = cam ? cam.position.x : this.spawn.x;
    const fz = cam ? cam.position.z : this.spawn.z;
    const camY = cam ? cam.position.y : 4;
    const rain = this.weather.update(dt, night, fx, fz, camY);
    this.rain = rain;
    setEnvRain(rain);
    const wet = rain;
    if (L) {
      for (const m of L.roadMats) {
        m.specularPower = 76 + 86 * wet;
        m.diffuseColor.set(0.62 - 0.2 * wet, 0.63 - 0.2 * wet, 0.67 - 0.19 * wet);
      }
      L.pavement.specularPower = 44 + 70 * wet;
      L.pavement.diffuseColor.set(0.88 - 0.14 * wet, 0.86 - 0.14 * wet, 0.82 - 0.13 * wet);
    }
    if (this.roadCube) this.roadCube.level = 0.3 + 0.5 * wet;
    if (this.puddleMat) {
      this.puddleMat.alpha = 0.08 + 0.56 * wet + night * 0.08;
      this.puddleMat.specularPower = 220 + 100 * wet;
    }
    if (this.poolMat) {
      const pk = (0.06 + night * 0.94) * (1 + wet * 0.35);
      this.poolMat.emissiveColor.set(0.62 * pk, 0.47 * pk, 0.27 * pk);
    }
  },

  /* ---------- collision + ground (spatial hash) ---------- */
  blocked(this: any, x: number, z: number, r = 0): boolean {
    const cands = this.queryColliders(x, z, r);
    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true;
    }
    return false;
  },

  collideCircle(this: any, px: number, pz: number, r: number) {
    let x = px, z = pz, nx = 0, nz = 0, hit = false;
    const cands = this.queryColliders(x, z, r);
    for (let i = 0; i < cands.length; i++) {
      const b = cands[i];
      if (x < b.minX - r - 1 || x > b.maxX + r + 1 || z < b.minZ - r - 1 || z > b.maxZ + r + 1) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      let dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r * r) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const pen = r - d;
        dx /= d; dz /= d;
        x += dx * pen; z += dz * pen;
        nx += dx * pen; nz += dz * pen;
      } else {
        const dl = x - b.minX, dr = b.maxX - x, dn = z - b.minZ, ds = b.maxZ - z;
        const m = Math.min(dl, dr, dn, ds);
        if (m === dl) { x = b.minX - r; nx -= m + r; }
        else if (m === dr) { x = b.maxX + r; nx += m + r; }
        else if (m === dn) { z = b.minZ - r; nz -= m + r; }
        else { z = b.maxZ + r; nz += m + r; }
      }
    }
    const B = LONDON_BOUND;
    if (x > B) { nx -= x - B; x = B; hit = true; }
    else if (x < -B) { nx += -B - x; x = -B; hit = true; }
    if (z > B) { nz -= z - B; z = B; hit = true; }
    else if (z < -B) { nz += -B - z; z = -B; hit = true; }
    return { x, z, nx, nz, hit };
  },

  collideProps(this: any, px: number, pz: number, r: number) {
    let x = px, z = pz, nx = 0, nz = 0, hit = false;
    const cs = this.streetColliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
      const rr = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      hit = true;
      const d = Math.sqrt(d2);
      if (d > 1e-4) {
        const pen = rr - d;
        const ux = dx / d, uz = dz / d;
        x += ux * pen; z += uz * pen;
        nx += ux * pen; nz += uz * pen;
      } else {
        x += rr; nx += rr;
      }
    }
    return { x, z, nx, nz, hit };
  },

  groundY(this: any, _x: number, _z: number): number {
    return 0.03;
  },

  districtName(this: any, x: number, z: number): string {
    return districtAt(x, z).name;
  },

  randomParking(this: any, rng: Rng, minDistFrom?: { x: number; z: number }, minDist = 40) {
    const list = this.parking;
    if (!list.length) return { x: this.spawn.x, z: this.spawn.z, yaw: 0 };
    for (let tries = 0; tries < 50; tries++) {
      const p: any = rng.pick(list);
      if (minDistFrom) {
        if (Math.hypot(p.x - minDistFrom.x, p.z - minDistFrom.z) < minDist) continue;
      }
      return p;
    }
    return rng.pick(list);
  },
};

