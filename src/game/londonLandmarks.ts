/* Original procedural London landmarks and UK street kit for pass 7.
 * Everything here is built from primitives and canvas signs at runtime: no downloaded assets.
 * Exports: buildLondonLandmarks(W), buildLondonStreetKit(W). Both are called from londonCity.ts. */
import * as THREE from 'three';
import { Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial } from './needle';
import { roadChains, stationList } from './londonGeo';
import { project, LANDMARKS } from './londonGeo';

type MatOpts = { em?: string; sp?: number; pw?: number; alpha?: number };
const L = (id: string) => {
  const d = LANDMARKS.find((l) => l.id === id);
  return d ? project(d.lat, d.lon) : { x: 0, z: 0 };
};
function solid(W: any, cx: number, cz: number, hx: number, hz: number, h: number, name?: string) {
  if (W && typeof W.addLandmarkSolid === 'function') W.addLandmarkSolid(cx, cz, hx, hz, h, name);
}
function prop(W: any, x: number, z: number, r: number) {
  if (W && Array.isArray(W.streetColliders)) W.streetColliders.push({ x, z, r });
}

/* ------------------------------------------------------------------ */
/* Facade textures for landmark walls (tiled by the Builder.tbox helper) */
/* ------------------------------------------------------------------ */

type FacadeKind = 'gothic' | 'stone' | 'white' | 'brick' | 'glassBlue' | 'glassDark' | 'slate' | 'towerStone';

/** Draw one canvas tile (256 x 256, one ~6 m storey x ~6 m bay) for a landmark wall type. */
function drawFacade(kind: FacadeKind, g: CanvasRenderingContext2D, w: number, h: number) {
  let seed = 7 + kind.length * 31;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const speck = (n: number, a = 0.07) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(28,22,14,${a * rnd()})` : `rgba(255,244,220,${a * 0.7 * rnd()})`;
      g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 9, 1 + rnd() * 3);
    }
  };
  const joints = (row: number, a: string) => {
    g.strokeStyle = a;
    g.lineWidth = 1.4;
    for (let y = 0; y < h; y += row) {
      g.beginPath();
      g.moveTo(0, y + 0.5);
      g.lineTo(w, y + 0.5);
      g.stroke();
      const off = ((y / row) % 2) * 32;
      for (let x = off; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x + 0.5, y);
        g.lineTo(x + 0.5, y + row);
        g.stroke();
      }
    }
  };
  const windowPane = (
    x: number,
    y: number,
    ww: number,
    hh: number,
    arch: 'flat' | 'round' | 'point',
    surround: string,
    top: string,
    bot: string,
    bars = true,
  ) => {
    g.fillStyle = surround;
    g.fillRect(x - 6, y - 7, ww + 12, hh + 13);
    if (arch === 'round') {
      g.beginPath();
      g.arc(x + ww / 2, y, ww / 2 + 6, Math.PI, 0);
      g.closePath();
      g.fill();
    } else if (arch === 'point') {
      g.beginPath();
      g.moveTo(x - 6, y + 2);
      g.lineTo(x + ww / 2, y - 34);
      g.lineTo(x + ww + 6, y + 2);
      g.closePath();
      g.fill();
    }
    const gr = g.createLinearGradient(0, y, 0, y + hh);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bot);
    g.fillStyle = gr;
    g.fillRect(x, y, ww, hh + 4);
    if (arch === 'round') {
      g.beginPath();
      g.arc(x + ww / 2, y, ww / 2, Math.PI, 0);
      g.closePath();
      g.fill();
    } else if (arch === 'point') {
      g.beginPath();
      g.moveTo(x, y + 3);
      g.lineTo(x + ww / 2, y - 26);
      g.lineTo(x + ww, y + 3);
      g.closePath();
      g.fill();
    }
    // faint reflected-sky highlight
    g.fillStyle = 'rgba(190,220,245,0.16)';
    g.beginPath();
    g.moveTo(x + 2, y + hh * 0.55);
    g.lineTo(x + ww * 0.6, y + 3);
    g.lineTo(x + ww - 3, y + 3);
    g.lineTo(x + 2, y + hh - 4);
    g.closePath();
    g.fill();
    if (bars) {
      g.fillStyle = surround;
      g.fillRect(x + ww / 2 - 1.5, y - 22, 3, hh + 26);
      if (kind === 'stone' || kind === 'brick' || kind === 'white') {
        g.fillRect(x, y + hh * 0.34, ww, 3);
        g.fillRect(x, y + hh * 0.66, ww, 3);
      }
    }
  };

  if (kind === 'gothic') {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#a79b80');
    grd.addColorStop(1, '#93886f');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    joints(32, 'rgba(60,50,34,0.28)');
    speck(140, 0.08);
    // buttress strips between the bays and at the edges
    for (const bx of [0, 118, 238]) {
      g.fillStyle = 'rgba(70,60,42,0.34)';
      g.fillRect(bx, 0, 18, h);
      g.fillStyle = 'rgba(220,205,175,0.22)';
      g.fillRect(bx + 2, 0, 3, h);
    }
    // two tall pointed Gothic windows with tracery
    for (const wx of [32, 156]) {
      windowPane(wx, 88, 64, 158, 'point', '#bdb194', '#31445a', '#1c2a3a', false);
      g.fillStyle = '#bdb194';
      g.fillRect(wx + 30, 62, 4, 184);
      g.fillRect(wx, 150, 64, 4);
      g.beginPath();
      g.arc(wx + 32, 66, 11, 0, Math.PI * 2);
      g.strokeStyle = '#bdb194';
      g.lineWidth = 4;
      g.stroke();
    }
    // string course at floor level
    g.fillStyle = 'rgba(74,63,44,0.42)';
    g.fillRect(0, h - 10, w, 6);
    g.fillStyle = 'rgba(228,212,180,0.22)';
    g.fillRect(0, h - 4, w, 3);
  } else if (kind === 'stone' || kind === 'white') {
    const pale = kind === 'white';
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, pale ? '#b9b19d' : '#b3a992');
    grd.addColorStop(1, pale ? '#a69e8a' : '#9f957e');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    joints(pale ? 26 : 32, 'rgba(58,52,40,0.24)');
    speck(120, 0.06);
    // pilasters at the bay edges
    if (!pale) {
      for (const px of [0, 122, 242]) {
        g.fillStyle = 'rgba(58,52,40,0.2)';
        g.fillRect(px, 0, 14, h);
        g.fillStyle = 'rgba(232,222,200,0.24)';
        g.fillRect(px + 1, 0, 4, h);
      }
    }
    if (pale) {
      // small round-arched Caen stone windows with deep shadow reveals
      for (const wx of [48, 172]) windowPane(wx, 104, 36, 100, 'round', '#c2baa6', '#3a3f45', '#24282d', false);
      g.fillStyle = 'rgba(52,46,36,0.28)';
      g.fillRect(0, 26, w, 5);
    } else {
      for (const wx of [32, 156]) {
        windowPane(wx, 74, 68, 138, 'flat', '#c9bfa8', '#32475c', '#1f2e3e');
        // keystone and pediment cap
        g.fillStyle = '#cec4ac';
        g.fillRect(wx + 26, 58, 16, 16);
        g.fillRect(wx - 8, 48, 84, 8);
      }
      g.fillStyle = 'rgba(60,54,42,0.34)';
      g.fillRect(0, h - 14, w, 7);
      g.fillStyle = 'rgba(232,224,204,0.22)';
      g.fillRect(0, h - 7, w, 3);
    }
  } else if (kind === 'brick') {
    g.fillStyle = '#7d4634';
    g.fillRect(0, 0, w, h);
    // brick courses with staggered head joints
    for (let y = 0; y < h; y += 9) {
      g.fillStyle = 'rgba(40,20,14,0.3)';
      g.fillRect(0, y, w, 1.4);
      const off = ((y / 9) % 2) * 14;
      for (let x = off; x < w; x += 28) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(40,20,14,0.22)' : 'rgba(206,128,96,0.18)';
        g.fillRect(x, y, 2, 9);
        if (rnd() < 0.3) g.fillRect(x + 2, y + 1, 26, 8);
      }
    }
    speck(80, 0.06);
    // cream stone window surrounds with white sashes
    for (const wx of [32, 156]) {
      windowPane(wx, 66, 68, 152, 'flat', '#cabb9f', '#30455a', '#1e2d3c');
      g.fillStyle = '#d2c4a8';
      g.fillRect(wx - 9, 54, 86, 9);
      g.fillRect(wx - 9, 216, 86, 8);
    }
    // stone band course
    g.fillStyle = 'rgba(210,196,168,0.55)';
    g.fillRect(0, h - 8, w, 6);
  } else if (kind === 'glassBlue' || kind === 'glassDark') {
    const blue = kind === 'glassBlue';
    g.fillStyle = blue ? '#263c50' : '#1d3338';
    g.fillRect(0, 0, w, h);
    const cols = 2, rows = 2, cw = w / cols, ch = h / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = i * cw + 4, y = j * ch + 4, pw = cw - 8, ph = ch - 10;
        const grd = g.createLinearGradient(x, y, x + pw, y + ph);
        if (blue) {
          grd.addColorStop(0, j === 0 ? '#6b9cc6' : '#5a89b4');
          grd.addColorStop(1, '#3a6692');
        } else {
          grd.addColorStop(0, j === 0 ? '#4f868a' : '#427176');
          grd.addColorStop(1, '#2b545c');
        }
        g.fillStyle = grd;
        g.fillRect(x, y, pw, ph);
        // sky reflection streak (kept subtle so towers read as glass, not chevrons, from a distance)
        g.fillStyle = 'rgba(205,230,255,0.085)';
        g.beginPath();
        g.moveTo(x + 4, y + ph * 0.7);
        g.lineTo(x + pw * 0.62, y + 3);
        g.lineTo(x + pw * 0.86, y + 3);
        g.lineTo(x + 4, y + ph * 0.94);
        g.closePath();
        g.fill();
        // dark spandrel strip under each floor
        g.fillStyle = blue ? '#1a2c3c' : '#152a30';
        g.fillRect(x, y + ph - 9, pw, 9);
      }
    }
    // mullion trim highlight
    g.strokeStyle = 'rgba(170,195,215,0.25)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cw, 0);
    g.lineTo(cw, h);
    g.moveTo(0, ch);
    g.lineTo(w, ch);
    g.stroke();
  } else if (kind === 'slate') {
    g.fillStyle = '#39414e';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 26) {
      g.fillStyle = 'rgba(14,18,24,0.4)';
      g.fillRect(0, y + 22, w, 4);
      const off = ((y / 26) % 2) * 22;
      for (let x = off; x < w; x += 44) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(120,134,156,0.16)' : 'rgba(16,20,28,0.24)';
        g.fillRect(x + 2, y + 2, 40, 20);
        g.fillStyle = 'rgba(14,18,24,0.34)';
        g.fillRect(x, y, 2.5, 22);
      }
    }
  } else {
    // towerStone: buff stone with a deep round-arched recess (Tower Bridge / Tower walls)
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#b6ad97');
    grd.addColorStop(1, '#9e9580');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    joints(32, 'rgba(56,48,36,0.3)');
    speck(130, 0.08);
    // arch surround and dark recess in the middle of each tile
    g.fillStyle = '#c4bba4';
    g.fillRect(66, 96, 124, 160);
    g.beginPath();
    g.arc(128, 96, 62, Math.PI, 0);
    g.closePath();
    g.fill();
    const rg = g.createLinearGradient(0, 40, 0, h);
    rg.addColorStop(0, '#343a42');
    rg.addColorStop(1, '#1d2126');
    g.fillStyle = rg;
    g.fillRect(80, 100, 96, 156);
    g.beginPath();
    g.arc(128, 100, 48, Math.PI, 0);
    g.closePath();
    g.fill();
    // inner arch shadow edge + stone rim highlight
    g.strokeStyle = 'rgba(228,216,190,0.35)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(128, 96, 62, Math.PI, 0);
    g.stroke();
    // crenellation blocks along the top
    for (let x = 0; x < w; x += 42) {
      g.fillStyle = 'rgba(62,54,40,0.32)';
      g.fillRect(x, 0, 22, 14);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Builder: batches primitives by material and merges each batch once */
/* ------------------------------------------------------------------ */

class Builder {
  scene: any;
  private mats = new Map<string, StandardMaterial>();
  private parts = new Map<string, Mesh[]>();
  constructor(private W: any) {
    this.scene = W.scene;
  }
  mat(hex: string, o: MatOpts = {}): StandardMaterial {
    const key = `${hex}|${o.em || ''}|${o.sp ?? ''}|${o.pw ?? ''}|${o.alpha ?? ''}`;
    let m = this.mats.get(key);
    if (!m) {
      m = new StandardMaterial('lm_' + key, this.scene);
      // keep albedo below the bloom threshold: the PBR sun + sky fill is bright
      const c = Color3.FromHexString(hex);
      const k = 0.74;
      m.diffuseColor = new Color3(Math.min(0.78, c.r * k), Math.min(0.78, c.g * k), Math.min(0.78, c.b * k));
      m.specularColor = new Color3(o.sp ?? 0.16, o.sp ?? 0.16, o.sp ?? 0.16);
      m.specularPower = o.pw ?? 36;
      if (o.em) {
        const e = Color3.FromHexString(o.em);
        m.emissiveColor = new Color3(Math.min(0.85, e.r * 0.85), Math.min(0.85, e.g * 0.85), Math.min(0.85, e.b * 0.85));
      }
      if (o.alpha !== undefined) m.alpha = o.alpha;
      this.mats.set(key, m);
    }
    return m;
  }
  private push(m: Mesh, mat: StandardMaterial): Mesh {
    const k = mat.name;
    let list = this.parts.get(k);
    if (!list) this.parts.set(k, (list = []));
    m.material = mat;
    m.isPickable = false;
    list.push(m);
    return m;
  }
  private resolve(mat: StandardMaterial | string): StandardMaterial {
    return typeof mat === 'string' ? this.mat(mat) : mat;
  }
  box(mat: StandardMaterial | string, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): Mesh {
    const m = MeshBuilder.CreateBox('lmBox', { width: w, height: h, depth: d }, this.scene);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    return this.push(m, this.resolve(mat));
  }
  cyl(mat: StandardMaterial | string, dt: number, db: number, h: number, x: number, y: number, z: number, tess = 10, rx = 0, rz = 0, ry = 0): Mesh {
    const m = MeshBuilder.CreateCylinder('lmCyl', { diameterTop: dt, diameterBottom: db, height: h, tessellation: tess }, this.scene);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    return this.push(m, this.resolve(mat));
  }
  sph(mat: StandardMaterial | string, dx: number, dy: number, dz: number, x: number, y: number, z: number, seg = 8): Mesh {
    const m = MeshBuilder.CreateSphere('lmSph', { diameterX: dx, diameterY: dy, diameterZ: dz, segments: seg }, this.scene);
    m.position.set(x, y, z);
    return this.push(m, this.resolve(mat));
  }
  tor(mat: StandardMaterial | string, dia: number, th: number, x: number, y: number, z: number, tess = 16, rx = 0, ry = 0, rz = 0): Mesh {
    const m = MeshBuilder.CreateTorus('lmTor', { diameter: dia, thickness: th, tessellation: tess }, this.scene);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    return this.push(m, this.resolve(mat));
  }
  /** A square-section strut between two points. */
  strut(mat: StandardMaterial | string, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, th: number): Mesh {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz) || 0.01;
    const g = new THREE.BoxGeometry(th, th, len);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / len, dy / len, dz / len));
    const m = new Mesh('lmStrut', this.scene, g);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    m.rotationQuaternion = { x: q.x, y: q.y, z: q.z, w: q.w };
    return this.push(m, this.resolve(mat));
  }
  private texMats = new Map<string, StandardMaterial>();
  /** Shared tiled-facade material for a landmark wall kind (one draw call per kind). */
  texmat(kind: FacadeKind): StandardMaterial {
    let m = this.texMats.get(kind);
    if (!m) {
      const tex = new DynamicTexture('lmTex_' + kind, { width: 256, height: 256 }, this.scene, true);
      tex.wrapU = 1;
      tex.wrapV = 1;
      drawFacade(kind, tex.getContext(), 256, 256);
      tex.update();
      m = new StandardMaterial('lmt_' + kind, this.scene);
      m.diffuseTexture = tex;
      m.diffuseColor = new Color3(0.94, 0.94, 0.94);
      const glossy = kind === 'glassBlue' || kind === 'glassDark';
      m.specularColor = new Color3(glossy ? 0.4 : 0.1, glossy ? 0.42 : 0.1, glossy ? 0.46 : 0.11);
      m.specularPower = glossy ? 88 : 22;
      this.texMats.set(kind, m);
    }
    return m;
  }
  /**
   * Textured box: UVs tile by world size (one texture repeat every `tile` metres, window rows
   * aligned to the ground) so big walls show stonework / windows instead of flat colour.
   */
  tbox(kind: FacadeKind, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, tile = 6): Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const yG = y - h / 2;
    for (let i = 0; i < uv.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
      const face = Math.floor(i / 4);
      if (face === 0 || face === 1) uv.setXY(i, pz / tile, (py + yG) / tile);
      else if (face === 2 || face === 3) uv.setXY(i, px / tile, pz / tile);
      else uv.setXY(i, px / tile, (py + yG) / tile);
    }
    uv.needsUpdate = true;
    const m = new Mesh('lmTBox', this.scene, geo);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    return this.push(m, this.texmat(kind));
  }
  flush(prefix: string) {
    let n = 0;
    for (const [k, list] of this.parts) {
      if (!list.length) continue;
      let mat: StandardMaterial | null = null;
      // all sources in a batch share one material
      for (const m of list) {
        const mm = m.material as StandardMaterial | null;
        if (mm) {
          mat = mm;
          break;
        }
      }
      const merged = list.length === 1 ? list[0] : Mesh.MergeMeshes(list, true, true, undefined, false, true);
      if (!merged) continue;
      if (mat) merged.material = mat;
      merged.name = `${prefix}_${n++}`;
      merged.isPickable = false;
      merged.receiveShadows = true;
      merged.freezeWorldMatrix();
    }
    this.parts.clear();
  }
}

/* ------------------------------------------------------------------ */
/* Sign atlas: many opaque canvas signs in one texture and one mesh    */
/* ------------------------------------------------------------------ */

class SignAtlas {
  dyn: DynamicTexture;
  g: CanvasRenderingContext2D;
  used = 0;
  private pos: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private scene: any;
  constructor(scene: any, name: string, private cols: number, private rows: number, private cw: number, private ch: number) {
    this.scene = scene;
    const W = cols * cw;
    const H = rows * ch;
    this.dyn = new DynamicTexture(name, { width: W, height: H }, scene, true);
    this.dyn.wrapU = 0;
    this.dyn.wrapV = 0;
    this.g = this.dyn.getContext();
    this.g.fillStyle = '#10131c';
    this.g.fillRect(0, 0, W, H);
  }
  add(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): number {
    if (this.used >= this.cols * this.rows) return -1;
    const i = this.used++;
    const col = i % this.cols;
    const row = Math.floor(i / this.cols);
    const g = this.g;
    g.save();
    g.translate(col * this.cw, row * this.ch);
    g.beginPath();
    g.rect(0, 0, this.cw, this.ch);
    g.clip();
    draw(g, this.cw, this.ch);
    g.restore();
    return i;
  }
  private rawQuad(entry: number, x: number, y: number, z: number, yaw: number, w: number, h: number) {
    const col = entry % this.cols;
    const row = Math.floor(entry / this.cols);
    const u0 = (col + 0.004) / this.cols;
    const u1 = (col + 0.996) / this.cols;
    const vTop = 1 - (row + 0.004) / this.rows;
    const vBot = 1 - (row + 0.996) / this.rows;
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const px = x + nx * 0.05;
    const pz = z + nz * 0.05;
    const hw = w / 2;
    const hh = h / 2;
    const base = this.pos.length / 3;
    // bl, br, tr, tl (viewed from the front)
    this.pos.push(px - rx * hw, y - hh, pz - rz * hw, px + rx * hw, y - hh, pz + rz * hw, px + rx * hw, y + hh, pz + rz * hw, px - rx * hw, y + hh, pz - rz * hw);
    // the game renderer mirrors X, so the atlas U runs right-to-left in world space
    this.uv.push(u1, vBot, u0, vBot, u0, vTop, u1, vTop);
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Place the sign; with twoSided, a second copy faces the other way so text is never mirrored. */
  quad(entry: number, x: number, y: number, z: number, yaw: number, w: number, h: number, twoSided = true, depth = 0.1) {
    if (entry < 0) return;
    this.rawQuad(entry, x, y, z, yaw, w, h);
    if (twoSided) this.rawQuad(entry, x, y, z, yaw + Math.PI, w, h);
    void depth;
  }
  /** A sign lying at the back of a solid block face (front and optional back). */
  finish(name: string): Mesh | null {
    if (!this.used) return null;
    this.dyn.update();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    const mesh = new Mesh(name, this.scene, geo);
    const mat = new StandardMaterial(name + 'Mat', this.scene);
    mat.disableLighting = true;
    mat.diffuseTexture = this.dyn;
    mat.emissiveTexture = this.dyn;
    mat.emissiveColor = new Color3(1, 1, 1);
    mat.diffuseColor = new Color3(0, 0, 0);
    mat.specularColor = new Color3(0, 0, 0);
    mat.useEmissiveAsIllumination = true;
    mat.backFaceCulling = true;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }
}

function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, startPx: number, weight = '900', family = '"Arial Black", Impact, "Trebuchet MS", sans-serif'): number {
  let size = startPx;
  for (let i = 0; i < 24; i++) {
    g.font = `${weight} ${size}px ${family}`;
    if (g.measureText(text).width <= maxW || size < 14) break;
    size -= 2;
  }
  return size;
}

/* ------------------------------------------------------------------ */
/* Sign atlases shared by both builders                                */
/* ------------------------------------------------------------------ */

function makeStationAtlas(W: any) {
  const atlas = new SignAtlas(W.scene, 'stationAtlas', 4, 11, 360, 216);
  const entries: { x: number; z: number; name: string; cell: number }[] = [];
  for (const s of stationList()) {
    if (entries.length >= 44) break;
    const [x, z, name, kind] = s;
    const dist = Math.hypot(x, z);
    if (kind === 1 && dist > 320) continue;
    if (Math.abs(x) > 700 || Math.abs(z) > 700) continue;
    const cell = atlas.add((g, w, h) => {
      g.fillStyle = '#f1eee4';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#0b1f5c';
      g.lineWidth = 10;
      g.strokeRect(5, 5, w - 10, h - 10);
      // roundel: red ring, white centre, blue bar with the real station name
      const cx = w / 2;
      const cy = h * 0.44;
      const R = h * 0.3;
      g.strokeStyle = '#dc241f';
      g.lineWidth = R * 0.34;
      g.beginPath();
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.stroke();
      const barW = w * 0.86;
      const barH = h * 0.24;
      g.fillStyle = '#0019a8';
      g.fillRect(cx - barW / 2, cy - barH / 2, barW, barH);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fitText(g, name.toUpperCase(), barW - 18, Math.floor(barH * 0.66));
      g.fillText(name.toUpperCase(), cx, cy + 2);
      // UNDERGROUND strip
      g.fillStyle = '#0b1f5c';
      fitText(g, 'UNDERGROUND', w * 0.62, 26, '900', 'Arial, Helvetica, sans-serif');
      g.fillText('UNDERGROUND', cx, h * 0.88);
      // small kind badge
      g.fillStyle = kind === 0 ? '#dc241f' : '#f28c28';
      g.beginPath();
      g.arc(w - 34, 34, 14, 0, Math.PI * 2);
      g.fill();
    });
    if (cell >= 0) entries.push({ x, z, name, cell });
  }
  return { atlas, entries };
}

function makeAdAtlas(W: any) {
  const atlas = new SignAtlas(W.scene, 'adAtlas', 2, 2, 512, 256);
  const ads: { text: string; sub: string; bg: string; fg: string; accent: string }[] = [
    { text: 'GVH', sub: 'GREAT VEHICLE HEIST', bg: '#160b2e', fg: '#ffffff', accent: '#ff3d8b' },
    { text: 'NEON FM', sub: '103.9  ·  LONDON', bg: '#0b2540', fg: '#e9f7ff', accent: '#39d9ff' },
    { text: 'SUNSET MOTORS', sub: 'CARS · CREDIT · NO QUESTIONS', bg: '#3a1208', fg: '#ffe9c7', accent: '#ffb347' },
    { text: 'VISIT LONDON', sub: 'THE CITY IS YOURS', bg: '#052b22', fg: '#eafff7', accent: '#45ff9e' },
  ];
  const cells = ads.map((a) =>
    atlas.add((g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, a.bg);
      gr.addColorStop(1, '#05070d');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = a.accent;
      g.lineWidth = 10;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = a.fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fitText(g, a.text, w - 70, 104);
      g.fillText(a.text, w / 2, h * 0.43);
      g.fillStyle = a.accent;
      fitText(g, a.sub, w - 90, 30, '700', 'Arial, Helvetica, sans-serif');
      g.fillText(a.sub, w / 2, h * 0.76);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? a.accent : a.fg;
        g.globalAlpha = 0.5;
        g.fillRect(28 + i * (w - 56) / 5, 24, 16, 6);
      }
      g.globalAlpha = 1;
    }),
  );
  return { atlas, cells };
}

function makePlaqueAtlas(W: any) {
  const atlas = new SignAtlas(W.scene, 'plaqueAtlas', 4, 5, 512, 128);
  const texts = [
    'PALACE OF WESTMINSTER',
    'BUCKINGHAM PALACE',
    'TOWER OF LONDON',
    'TOWER BRIDGE',
    "ST PAUL'S CATHEDRAL",
    'BRITISH MUSEUM',
    'TRAFALGAR SQUARE',
    'PICCADILLY CIRCUS',
    'WEMBLEY STADIUM',
    'THE O2',
    'BATTERSEA POWER STATION',
    'CANARY WHARF',
    'ROYAL ALBERT HALL',
    'TATE MODERN',
    'ST PANCRAS',
    'LONDON EYE',
  ];
  const cells: Record<string, number> = {};
  for (const t of texts) {
    const c = atlas.add((g, w, h) => {
      g.fillStyle = '#10182a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 8;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#f4e2b0';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      fitText(g, t, w - 60, 62);
      g.fillText(t, w / 2, h / 2 + 3);
    });
    cells[t] = c;
  }
  return { atlas, cells };
}

/* ------------------------------------------------------------------ */
/* Landmark builders                                                   */
/* ------------------------------------------------------------------ */

const CREAM = '#d9c8a2';
const WHITE = '#efece2';
const STONE = '#cdc4b0';
const PORTLAND = '#d6cfbf';
const BRICK = '#9a4a36';
const BRICK_D = '#6e3a2c';
const SLATE = '#3c4250';
const GLASS_B = '#7fb2d4';
const GLASS_D = '#2d4358';
const GLASS_G = '#3f6b5b';
const STEEL = '#b7bfc9';
const DARK = '#252a33';
const RED = '#c8102e';
const GOLD = '#d8ae4a';

function buildBigBen(b: Builder, W: any) {
  const p = L('bigben');
  const x = p.x;
  const z = p.z;
  const cream = b.mat(CREAM, { sp: 0.12, pw: 22 });
  const creamD = b.mat('#bfae88', { sp: 0.1, pw: 18 });
  const dark = b.mat('#2b3038');
  // Pass 8: the tower and Palace wing moved off the Thames centreline so the river runs open
  // past Westminster. The tower sits on the bank side of its map point (tx) and the palace wing
  // is a compact block of three gothic bays hugging the bank instead of a 30-unit wall in the water.
  const tx = x + 4.0;
  // Elizabeth Tower (scaled ~0.66 of real 96 m to fit the condensed map)
  b.box(cream, 7, 3, 7, tx, 1.5, z);
  b.tbox('gothic', 5.6, 30, 5.6, tx, 18, z, 0, 0, 0, 5);
  b.box(creamD, 6.4, 8.6, 6.4, tx, 37.5, z);
  // clock faces on four sides
  const faceMat = b.mat('#f7f1dc', { em: '#8a7f5c', sp: 0, pw: 4 });
  const hand = b.mat('#17181c');
  const sides: [number, number, number][] = [
    [0, 1, 3.28],
    [0, -1, -3.28],
    [1, 0, 3.28],
    [-1, 0, -3.28],
  ];
  for (const [sx, sz, off] of sides) {
    const fx = tx + sx * off;
    const fz = z + sz * off;
    if (sx !== 0) b.cyl(faceMat, 4.6, 4.6, 0.22, fx, 37.8, fz, 18, 0, Math.PI / 2);
    else b.cyl(faceMat, 4.6, 4.6, 0.22, fx, 37.8, fz, 18, Math.PI / 2, 0);
    // hour markers + hands so the dial reads as a clock up close
    for (let m = 0; m < 12; m++) {
      const ang = (m / 12) * Math.PI * 2;
      const mx = Math.cos(ang) * 1.75, my = Math.sin(ang) * 1.75;
      if (sx !== 0) b.box(hand, 0.1, 0.42, 0.06, fx + sx * 0.15, 37.8 + my, fz + mx, 0, 0, 0);
      else b.box(hand, 0.42, 0.1, 0.06, fx + mx, 37.8 + my, fz + sz * 0.15, 0, 0, 0);
    }
    if (sx !== 0) b.box(hand, 0.26, 1.6, 0.1, fx + sx * 0.16, 38.3, fz, 0, 0, 0.5);
    else b.box(hand, 1.6, 0.26, 0.1, fx, 38.3, fz + sz * 0.16, 0, 0, 0.5);
  }
  // corner pinnacles, belfry and spire
  for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
    b.box(creamD, 1.0, 3.4, 1.0, tx + ox, 43.6, z + oz);
    b.cyl(creamD, 0.05, 0.9, 2.6, tx + ox, 46.6, z + oz, 6);
  }
  b.box(creamD, 5.0, 4.2, 5.0, tx, 43.8, z);
  b.cyl(cream, 3.8, 5.2, 4.4, tx, 48.2, z, 4, 0, 0, Math.PI / 4);
  b.cyl(SLATE, 0.08, 3.4, 9.0, tx, 54.6, z, 4, 0, 0, Math.PI / 4);
  b.cyl(GOLD, 0.16, 0.16, 9.0, tx, 54.6, z, 4);
  b.sph(GOLD, 1.1, 1.1, 1.1, tx, 59.4, z, 6);
  solid(W, tx, z, 3.4, 3.4, 58, 'Big Ben');
  // Palace of Westminster: compact gothic wing of two bays stepping along the bank, each bay
  // shifted slightly away from the water as the river bends, plus a slimmer Victoria Tower.
  const bays: [number, number, number][] = [
    [x + 4.7, z + 7.1, 5.6],
    [x + 5.7, z + 13.4, 5.4],
  ];
  for (const [wx, wz, ww] of bays) {
    b.tbox('gothic', ww, 14, ww, wx, 7, wz, 0, 0, 0, 5);
    b.box(creamD, ww + 0.6, 0.7, ww + 0.6, wx, 14.3, wz);
    b.box(creamD, ww - 1.6, 0.7, ww - 1.6, wx, 14.9, wz);
    // stone pinnacles along the roofline
    for (let k = -1; k <= 1; k++) {
      b.box(creamD, 0.55, 2.0, 0.55, wx - ww / 2 + 0.5, 15.4, wz + k * 1.8);
      b.box(creamD, 0.55, 2.0, 0.55, wx + ww / 2 - 0.5, 15.4, wz + k * 1.8);
    }
    // tall gothic window recesses on the front face
    for (const ox of [-1.4, 0.05, 1.5]) b.tbox('gothic', 1.1, 6.5, 0.12, wx + ox, 8.4, wz - ww / 2 - 0.03, 0, 0, 0, 3.4);
    solid(W, wx, wz, ww / 2 + 0.2, ww / 2 + 0.2, 14, 'Palace of Westminster');
  }
  // Victoria Tower further along the bank (slimmer, stepped back from the water)
  const vx = x + 6.6;
  const vz = z + 20.6;
  b.tbox('gothic', 6.2, 26, 6.2, vx, 13, vz, 0, 0, 0, 5);
  b.box(creamD, 7.0, 0.9, 7.0, vx, 26.4, vz);
  for (const [ox, oz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
    b.box(creamD, 1.25, 4.2, 1.25, vx + ox, 28.8, vz + oz);
    b.cyl(creamD, 0.05, 1.1, 2.6, vx + ox, 32.1, vz + oz, 6);
  }
  b.cyl(STEEL, 0.16, 0.16, 9.5, vx, 35.2, vz, 5);
  b.box('#1e3a8a', 2.2, 1.3, 0.08, vx + 1.2, 38.6, vz);
  solid(W, vx, vz, 3.2, 3.2, 28, 'Victoria Tower');
}

function buildTowerBridge(b: Builder, W: any) {
  const p = L('towerbridge');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(STONE, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#b5ab95', { sp: 0.1, pw: 18 });
  const blue = b.mat('#2e7fb5', { sp: 0.4, pw: 48 });
  const road = b.mat('#363b44', { sp: 0.2, pw: 30 });
  const slate = b.mat(SLATE);
  for (const dz of [-9, 9]) {
    const tz = z + dz;
    b.tbox('towerStone', 7.4, 2.2, 5.6, x, 1.1, tz, 0, 0, 0, 4.8);
    b.tbox('towerStone', 5.0, 24, 4.4, x, 14, tz, 0, 0, 0, 4.8);
    b.box(stoneD, 5.6, 1.0, 5.0, x, 20, tz);
    for (const [ox, oz] of [[-2.4, -2.0], [2.4, -2.0], [-2.4, 2.0], [2.4, 2.0]]) {
      b.box(stoneD, 1.15, 30, 1.15, x + ox, 16.6, tz + oz);
      b.cyl(slate, 0.06, 1.0, 3.6, x + ox, 33.4, tz + oz, 4);
    }
    b.box(stone, 3.4, 5.2, 3.0, x, 29.4, tz);
    b.cyl(slate, 0.1, 3.6, 7.0, x, 35.5, tz, 4);
    b.cyl(GOLD, 0.1, 0.1, 2.4, x, 40.2, tz, 4);
    // blue steel bands on the towers
    b.box(blue, 5.3, 0.7, 0.5, x, 21.5, tz + 2.3);
    b.box(blue, 5.3, 0.7, 0.5, x, 21.5, tz - 2.3);
  }
  // high-level walkways
  b.box(stone, 2.6, 1.8, 19, x, 24.6, z);
  b.box(blue, 2.8, 0.5, 19.4, x, 23.5, z);
  b.box(stoneD, 3.0, 0.4, 19.4, x, 25.7, z);
  // road deck and approaches
  b.box(road, 5.4, 0.7, 44, x, 4.0, z);
  b.box(blue, 0.5, 0.5, 44, x - 2.9, 4.6, z);
  b.box(blue, 0.5, 0.5, 44, x + 2.9, 4.6, z);
  for (const dz of [-1, 1]) {
    // suspension chains: sweep from the tower tops to the shore abutments
    for (const sx of [-2.6, 2.6]) {
      const ax = x + sx;
      b.strut(blue, ax, 20.5, z + dz * 11.2, ax, 6.4, z + dz * 17.5, 0.55);
      b.strut(blue, ax, 6.4, z + dz * 17.5, ax, 4.6, z + dz * 23.5, 0.55);
      b.strut(blue, ax, 6.4, z + dz * 17.5, ax, 4.5, z + dz * 13.0, 0.3);
      // vertical hangers
      for (const t of [0.3, 0.55, 0.78]) {
        const zy = z + dz * (11.2 + 6.3 * t);
        const yy = 20.5 - 14.1 * Math.pow(t, 0.8);
        b.cyl(blue, 0.1, 0.1, Math.max(0.4, yy - 4.3), ax, (yy + 4.3) / 2, zy, 4);
      }
    }
  }
  // abutment towers on the banks
  for (const dz of [-24.5, 24.5]) b.tbox('towerStone', 7, 5.0, 4.2, x, 2.5, z + dz, 0, 0, 0, 4.8);
  solid(W, x, z - 9, 3.6, 2.6, 20, 'Tower Bridge');
  solid(W, x, z + 9, 3.6, 2.6, 20, 'Tower Bridge');
}

function buildTowerOfLondon(b: Builder, W: any) {
  const p = L('tower');
  const x = p.x;
  const z = p.z - 1.5;
  const stone = b.mat(STONE, { sp: 0.1, pw: 20 });
  const white = b.mat(WHITE, { sp: 0.12, pw: 24 });
  const roof = b.mat('#4a4f5c');
  // curtain wall with corner towers
  const wall = 26;
  b.tbox('towerStone', wall, 5.2, 1.4, x, 2.6, z - wall / 2, 0, 0, 0, 5.2);
  b.tbox('towerStone', wall, 5.2, 1.4, x, 2.6, z + wall / 2, 0, 0, 0, 5.2);
  b.tbox('towerStone', 1.4, 5.2, wall, x - wall / 2, 2.6, z, 0, 0, 0, 5.2);
  b.tbox('towerStone', 1.4, 5.2, wall, x + wall / 2, 2.6, z, 0, 0, 0, 5.2);
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.cyl(stone, 3.6, 3.8, 6.4, x + ox * (wall / 2), 3.2, z + oz * (wall / 2), 8);
    b.cyl(roof, 0.1, 3.9, 2.4, x + ox * (wall / 2), 7.6, z + oz * (wall / 2), 8);
  }
  // White Tower keep with four turrets
  b.tbox('white', 11, 15, 11, x, 7.5, z, 0, 0, 0, 5.5);
  b.box(stone, 11.8, 0.8, 11.8, x, 15.2, z);
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.tbox('white', 2.2, 19.5, 2.2, x + ox * 4.9, 9.75, z + oz * 4.9, 0, 0, 0, 5.5);
    b.cyl(roof, 0.05, 2.2, 3.2, x + ox * 4.9, 21.1, z + oz * 4.9, 4);
  }
  b.box('#2f6b43', 22, 0.18, 22, x, 0.1, z);
  solid(W, x, z, 13.5, 13.5, 15, 'Tower of London');
}

function buildLondonEye(b: Builder, W: any) {
  const p = L('eye');
  const x = p.x;
  const z = p.z + 1;
  const white = b.mat('#eef2f5', { sp: 0.5, pw: 64 });
  const steel = b.mat(STEEL, { sp: 0.6, pw: 70 });
  const glass = b.mat('#9fc6de', { sp: 0.7, pw: 90, em: '#0d2233' });
  const R = 30;
  const cy = 34;
  // rim (two rings)
  b.tor(white, R * 2, 1.1, x, cy, z, 36, Math.PI / 2, 0, 0);
  b.tor(steel, R * 2 - 3.2, 0.45, x, cy, z, 36, Math.PI / 2, 0, 0);
  // hub
  b.cyl(steel, 2.6, 2.6, 3.4, x, cy, z, 12, Math.PI / 2, 0, 0);
  // spokes + capsules
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const sx = Math.sin(a);
    const sy = Math.cos(a);
    b.cyl(white, 0.16, 0.16, R - 1.2, x + sx * (R / 2), cy + sy * (R / 2), z, 4, 0, -a, 0);
    if (i % 1 === 0) {
      b.sph(glass, 2.6, 1.9, 2.0, x + sx * (R + 1.3), cy + sy * (R + 1.3), z, 6);
    }
  }
  // A-frame legs on the south side
  for (const sx of [-5.5, 5.5]) {
    b.strut(white, x + sx * 0.35, cy - 1.0, z + 0.8, x + sx, 0.2, z + 9, 1.0);
    b.strut(white, x + sx * 0.35, cy - 1.0, z - 0.8, x + sx, 0.2, z + 9, 1.0);
    b.box(steel, 2.4, 1.0, 3.2, x + sx, 0.5, z + 9);
  }
  // boarding platform
  b.box(steel, 10, 0.5, 4, x, 0.6, z + 5.5);
  b.cyl(steel, 0.35, 0.35, 7, x, 3.8, z + 5.5, 6);
  solid(W, x, z + 8, 7, 4.5, 10, 'London Eye');
}

function buildShard(b: Builder, W: any) {
  const p = L('shard');
  const x = p.x;
  const z = p.z;
  const glass = b.mat('#5d8fb4', { sp: 0.9, pw: 120, em: '#12283a' });
  const glassD = b.mat('#3f6d90', { sp: 0.85, pw: 110, em: '#0d2032' });
  const white = b.mat('#e8eef3', { sp: 0.5, pw: 60 });
  // faint horizontal floor bands so the glass shards read as a storeyed tower, not a pale slab
  const bandC = b.mat('#2c4f6b', { sp: 0.5, pw: 50, em: '#0a1826' });
  const diaAt = (y: number): number => {
    if (y <= 62.2) return 15.5 - (y - 1.2) * (4.5 / 61);
    if (y <= 112.2) return 11 - (y - 62.2) * (6.4 / 50);
    return 4.6 - (y - 112.2) * (4.1 / 44);
  };
  for (let y = 6; y <= 150; y += 5.5) b.tor(bandC, diaAt(y) + 0.12, 0.26, x, y, z, 16, 0, 0, 0);
  b.box('#3a4049', 14, 1.2, 14, x, 0.6, z);
  // eight sloping glass shards
  b.cyl(glass, 11, 15.5, 62, x, 32.2, z, 8, 0, 0, Math.PI / 8);
  b.cyl(glassD, 4.6, 11, 50, x, 88.2, z, 8, 0, 0, Math.PI / 8);
  b.cyl(glass, 0.5, 4.6, 44, x, 135.2, z, 8, 0, 0, Math.PI / 8);
  // exposed steel splinters at the top
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    b.strut(white, x + Math.sin(a) * 2.2, 132, z + Math.cos(a) * 2.2, x + Math.sin(a) * 0.7, 160 - i * 3, z + Math.cos(a) * 0.7, 0.4);
  }
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.strut(white, x + ox * 7.6, 1.2, z + oz * 7.6, x + ox * 2.2, 128, z + oz * 2.2, 0.34);
  }
  solid(W, x, z, 8, 8, 60, 'The Shard');
}

function buildGherkin(b: Builder, W: any) {
  const p = L('gherkin');
  const x = p.x;
  const z = p.z;
  const glass = b.mat(GLASS_G, { sp: 0.8, pw: 90, em: '#0d2019' });
  const band = b.mat('#96b8a8', { sp: 0.6, pw: 70, em: '#22352c' });
  const profile = [6.2, 7.8, 9.2, 10.2, 10.8, 10.9, 10.5, 9.6, 8.2, 6.2, 3.6, 1.2];
  const step = 9.6;
  for (let i = 0; i < profile.length; i++) {
    const r = profile[i];
    const y = 1 + step * i + step / 2;
    b.cyl(glass, r, r + (i < 6 ? 0.4 : -0.2), step + 0.15, x, y, z, 14);
    if (i > 0) b.tor(band, r * 2 + 0.25, 0.38, x, 1 + step * i, z, 16);
  }
  // diagonal lattice: spiral bands of short struts
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (let i = 1; i < profile.length - 1; i += 2) {
      const r0 = profile[i] * 0.98;
      const r1 = profile[i + 1] * 0.98;
      const a2 = a + 0.42;
      b.strut(band, x + Math.cos(a) * r0, 1 + step * i, z + Math.sin(a) * r0, x + Math.cos(a2) * r1, 1 + step * (i + 1), z + Math.sin(a2) * r1, 0.24);
    }
  }
  b.cyl(band, 1.2, 2.2, 1.2, x, 1 + step * profile.length + 0.4, z, 10);
  solid(W, x, z, 10.5, 10.5, 80, 'The Gherkin');
}

function buildStPauls(b: Builder, W: any) {
  const p = L('stpauls');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bcb4a3', { sp: 0.1, pw: 20 });
  const lead = b.mat('#aab3ba', { sp: 0.35, pw: 46 });
  const gold = b.mat(GOLD, { sp: 0.7, pw: 80, em: '#4a3608' });
  // nave and transepts
  b.tbox('stone', 26, 12, 11, x - 3, 6, z, 0, 0, 0, 6);
  b.tbox('stone', 11, 12, 20, x - 1, 6, z, 0, 0, 0, 6);
  b.box(stoneD, 27, 0.6, 12, x - 3, 12.3, z);
  // west front with two towers
  for (const dz of [-4.4, 4.4]) {
    b.tbox('stone', 4.6, 22, 4.6, x - 16, 11, z + dz, 0, 0, 0, 6);
    b.box(stoneD, 5.2, 0.7, 5.2, x - 16, 22.3, z + dz);
    b.cyl(stone, 2.4, 2.8, 3.2, x - 16, 24.2, z + dz, 8);
    b.cyl(lead, 0.3, 2.2, 3.4, x - 16, 27.4, z + dz, 8);
  }
  b.tbox('stone', 4, 13, 7, x - 16, 6.5, z, 0, 0, 0, 6);
  for (let i = -4; i <= 4; i++) {
    b.cyl(stoneD, 0.7, 0.8, 9.5, x - 17.6, 4.9, z + i * 1.45, 8);
  }
  // drum, peristyle, dome, lantern
  b.cyl(stone, 15.5, 15.8, 12, x + 1, 18, z, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.cyl(stoneD, 0.8, 0.9, 11, x + 1 + Math.cos(a) * 8.6, 18, z + Math.sin(a) * 8.6, 6);
  }
  b.cyl(stoneD, 16.6, 16.6, 1.2, x + 1, 24.6, z, 16);
  b.sph(lead, 16.5, 15.5, 16.5, x + 1, 29.5, z, 16);
  b.cyl(stone, 4.4, 4.8, 6.5, x + 1, 39.2, z, 10);
  b.tor(gold, 4.2, 0.4, x + 1, 41.2, z, 12);
  b.cyl(lead, 1.0, 1.8, 3, x + 1, 43.8, z, 8);
  b.sph(gold, 2.0, 2.0, 2.0, x + 1, 46.4, z, 8);
  b.box(gold, 0.26, 2.4, 0.26, x + 1, 48.4, z);
  b.box(gold, 1.2, 0.26, 0.26, x + 1, 48.6, z);
  solid(W, x - 3, z, 15.5, 6.5, 13, "St Paul's Cathedral");
}

function buildBuckingham(b: Builder, W: any) {
  const p = L('buckingham');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bcb4a3', { sp: 0.1, pw: 20 });
  const gold = b.mat(GOLD, { sp: 0.75, pw: 80, em: '#3a2a06' });
  const iron = b.mat('#1b1d21', { sp: 0.4, pw: 40 });
  const slate = b.mat('#606774');
  // main east-facing block: long along Z, facing +X (east)
  b.tbox('stone', 10, 12, 32, x - 2, 6, z, 0, 0, 0, 6);
  b.box(stoneD, 10.8, 0.9, 33, x - 2, 12.4, z);
  b.box(stoneD, 11, 1.1, 13, x - 2, 13.3, z);
  // centre portico on the east front
  for (let i = -3; i <= 3; i++) b.cyl(stone, 1.0, 1.15, 10.5, x + 3.4, 5.4, z + i * 1.35, 8);
  b.box(stoneD, 3.6, 0.8, 10.4, x + 3.5, 12.3, z);
  b.box(stone, 2.6, 1.2, 10.8, x + 3.2, 13.3, z);
  // sentry boxes with guards in red tunics either side of the forecourt
  const tunic = b.mat('#b01a2c', { sp: 0.2, pw: 30 });
  const bearskin = b.mat('#17181c', { sp: 0.2, pw: 20 });
  for (const gz of [-10.5, 10.5]) {
    const sbx = x + 6.8;
    b.box(stoneD, 1.5, 2.7, 1.5, sbx, 1.35, z + gz);
    b.box(stoneD, 1.8, 0.3, 1.8, sbx, 2.8, z + gz);
    b.box(tunic, 0.62, 1.2, 0.5, sbx, 1.3, z + gz + 1.0);
    b.box(bearskin, 0.46, 0.42, 0.44, sbx, 2.15, z + gz + 1.0);
    b.cyl(bearskin, 0.34, 0.36, 0.7, sbx, 2.5, z + gz + 1.0, 6);
  }
  // roof balustrade and flag
  b.cyl(iron, 0.14, 0.14, 8, x - 2, 17.4, z, 5);
  b.box('#e7c636', 3.0, 1.8, 0.08, x - 0.4, 20.2, z);
  solid(W, x - 2, z, 5.6, 16.4, 13, 'Buckingham Palace');
  // railings and gates in front (east)
  for (const off of [-14, 14]) {
    b.box(stone, 1.8, 3.2, 1.8, x + 8.4, 1.6, z + off);
    b.tor(gold, 1.5, 0.25, x + 8.4, 3.6, z + off, 10);
  }
  for (let i = -13; i <= 13; i++) {
    b.cyl(iron, 0.11, 0.11, 3.0, x + 8.4, 1.5, z + i * 1.04, 4);
  }
  b.box(iron, 0.12, 0.16, 27, x + 8.4, 2.7, z);
  b.box(iron, 0.12, 0.16, 27, x + 8.4, 0.9, z);
  // Victoria Memorial
  const mx = x + 17;
  b.cyl(white(b), 9, 9.6, 1.2, mx, 0.6, z, 16);
  b.cyl(white(b), 4.6, 5.2, 1.4, mx, 1.9, z, 12);
  b.box(white(b), 3.2, 5.0, 3.2, mx, 5.0, z);
  b.cyl(white(b), 1.5, 1.8, 4.2, mx, 9.6, z, 8);
  b.sph(gold, 2.4, 3.0, 2.0, mx, 13.0, z, 8);
  b.box(gold, 4.6, 0.4, 0.5, mx, 13.6, z, 0, 0, 0.25);
  solid(W, mx, z, 4.6, 4.6, 4, 'Victoria Memorial');
}
function white(b: Builder) {
  return b.mat(WHITE, { sp: 0.14, pw: 26 });
}

function buildTrafalgar(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('trafalgar');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bdb5a2', { sp: 0.1, pw: 18 });
  const water = b.mat('#3f86b0', { sp: 0.8, pw: 120, em: '#0c2233' });
  const dark = b.mat('#1d2027', { sp: 0.3, pw: 30 });
  // square paving and steps down from the north terrace
  b.box('#c9c1af', 18, 0.22, 19, x - 0.5, 0.11, z + 2.0);
  b.box('#b8b0a0', 18.6, 0.3, 1.4, x - 0.5, 0.15, z + 11.4);
  // two fountains
  for (const ox of [-4.6, 4.6]) {
    b.tor(stoneD, 4.6, 0.9, x + ox, 0.55, z + 1.5, 14);
    b.cyl(water, 3.8, 3.8, 0.25, x + ox, 0.5, z + 1.5, 14);
    b.cyl(stone, 0.8, 1.2, 1.6, x + ox, 1.2, z + 1.5, 8);
    b.sph(b.mat('#bfe3f5', { sp: 0.8, pw: 90, em: '#284a5c' }), 1.6, 1.8, 1.6, x + ox, 2.4, z + 1.5, 6);
  }
  // Nelson's Column: base, plinth, fluted shaft, capital, statue
  const cx = x + 0.5;
  const cz = z - 2.4;
  b.box(stone, 4.4, 1.1, 4.4, cx, 0.75, cz);
  b.box(stoneD, 3.4, 3.6, 3.4, cx, 3.0, cz);
  b.box(stone, 2.6, 1.0, 2.6, cx, 5.2, cz);
  b.cyl(stone, 1.85, 2.15, 28, cx, 19.7, cz, 12);
  b.cyl(stoneD, 3.0, 2.1, 1.5, cx, 34.4, cz, 12);
  b.box(stoneD, 2.8, 0.7, 2.8, cx, 35.5, cz);
  b.cyl(dark, 0.85, 1.15, 3.4, cx, 37.4, cz, 8);
  b.sph(dark, 0.9, 0.95, 0.9, cx, 39.4, cz, 6);
  b.cyl(dark, 0.28, 0.42, 1.6, cx, 38.4, cz + 0.1, 5, 0.4, 0, 0);
  // four bronze lions on plinths
  for (const [ox, oz] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) {
    b.box(stoneD, 2.0, 1.1, 2.6, cx + ox, 0.6, cz + oz);
    b.box(dark, 1.1, 0.95, 2.0, cx + ox, 1.65, cz + oz);
    b.sph(dark, 0.95, 0.95, 1.0, cx + ox, 2.2, cz + oz - 0.75, 6);
  }
  solid(W, cx, cz, 2.4, 2.4, 8, "Nelson's Column");
  // National Gallery backdrop on the north side
  const gz = z - 9.6;
  const gx = x - 0.4;
  b.tbox('stone', 26, 9.5, 5, gx, 4.75, gz - 1.5, 0, 0, 0, 5.6);
  b.box(stoneD, 26.8, 0.7, 5.8, gx, 9.7, gz - 1.5);
  for (let i = -4; i <= 4; i++) b.cyl(stone, 0.85, 0.95, 8.2, gx + i * 1.25, 4.2, gz + 1.5, 8);
  b.box(stoneD, 11.4, 0.8, 1.8, gx, 8.6, gz + 1.6);
  b.cyl(stoneD, 3.2, 3.8, 3.2, gx, 11.2, gz - 1.5, 8);
  b.sph(b.mat('#9aa9b3', { sp: 0.3, pw: 40 }), 3.8, 2.4, 3.8, gx, 12.8, gz - 1.5, 8);
  solid(W, gx, gz - 1.5, 13.4, 3.0, 11, 'National Gallery');
  // name plaque on the gallery parapet, facing the open square
  b.box(stoneD, 9.6, 1.8, 0.7, gx, 11.0, gz + 0.55);
  plaque.atlas.quad(plaque.cells['TRAFALGAR SQUARE'], gx, 11.0, gz + 0.96, 0, 8.2, 1.3, true);
}

function buildPiccadilly(b: Builder, W: any, ads: { atlas: SignAtlas; cells: number[] }) {
  const p = L('piccadilly');
  const x = p.x;
  const z = p.z;
  const stone = b.mat('#b7a98f', { sp: 0.12, pw: 22 });
  const stoneD = b.mat('#8c8270', { sp: 0.1, pw: 18 });
  const dark = b.mat('#22262e', { sp: 0.3, pw: 30 });
  const glass = b.mat('#7aa3c2', { sp: 0.85, pw: 100, em: '#132433' });
  // curved corner block (three angled wings around the circus)
  b.tbox('stone', 9, 17, 10, x - 5.5, 8.5, z - 6.5, 0.32, 0, 0, 5.6);
  b.box(stoneD, 9.8, 0.9, 10.8, x - 5.5, 17.4, z - 6.5, 0.32);
  b.tbox('stone', 8, 13, 10, x - 10, 6.5, z + 1.0, -0.4, 0, 0, 5.6);
  b.tbox('stone', 6, 11, 9, x - 1.0, 5.5, z - 12, 0.05, 0, 0, 5.6);
  b.box(dark, 10.4, 4.6, 8.2, x - 2.4, 8.8, z - 4.8, 0.62);
  // big advertising screens wrapped around the corner (atlas quads)
  ads.atlas.quad(ads.cells[0], x - 1.8, 11.8, z - 1.5, 0.62 - Math.PI, 8.2, 4.1, false);
  ads.atlas.quad(ads.cells[1], x - 4.2, 8.0, z + 1.2, 0.62 - 1.15, 7.0, 3.5, false);
  ads.atlas.quad(ads.cells[2], x - 8.2, 10.4, z - 1.2, 0.62 - 2.1, 7.4, 3.7, false);
  ads.atlas.quad(ads.cells[3], x + 1.6, 6.4, z - 6.6, 0.62 - 0.25, 6.4, 3.2, false);
  // lower level shop glazing
  b.box(b.mat('#e9c46a', { em: '#6b4d16' }), 8, 2.4, 0.3, x - 4.4, 2.2, z - 1.4, 0.62);
  // Eros statue on its plinth in the middle of the circus
  const ex = x + 2.2;
  const ez = z + 2.6;
  b.cyl(stoneD, 4.4, 5.0, 0.7, ex, 0.35, ez, 12);
  b.cyl(stone, 2.0, 2.4, 2.8, ex, 2.1, ez, 10);
  b.sph(stone, 2.6, 0.8, 2.6, ex, 3.6, ez, 10);
  b.cyl(dark, 0.5, 0.7, 2.2, ex, 5.0, ez, 6, 0.25, 0.2, 0);
  b.sph(dark, 0.9, 0.95, 0.9, ex - 0.1, 6.3, ez + 0.15, 6);
  b.box(dark, 2.0, 0.9, 0.14, ex - 0.55, 6.6, ez + 0.1, 0, 0, 0.6);
  solid(W, x - 5.5, z - 6.5, 6.5, 7.5, 17, 'Piccadilly Circus');
  solid(W, ex, ez, 1.8, 1.8, 3, 'Eros');
}

function buildMuseum(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('museum');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#beb6a4', { sp: 0.1, pw: 18 });
  const glass = b.mat('#84b4cf', { sp: 0.8, pw: 100, em: '#17303f' });
  // main quad building
  b.tbox('stone', 26, 11, 20, x, 5.5, z - 4, 0, 0, 0, 6);
  b.box(stoneD, 27, 0.8, 21, x, 11.3, z - 4);
  // Greek revival portico at the south front
  const fz = z + 6.6;
  b.box(stone, 15, 1.2, 6, x, 0.6, fz + 0.6);
  b.box(stoneD, 16, 1.0, 6.8, x, 2.4, fz + 0.5);
  for (let i = -4; i <= 4; i++) b.cyl(stone, 1.05, 1.2, 10, x + i * 1.65, 7.4, fz + 2.6, 10);
  b.box(stone, 16, 1.1, 3.2, x, 13.0, fz + 2.2);
  b.box(stoneD, 16.4, 1.0, 3.4, x, 14.1, fz + 2.2);
  // pediment: stepped triangle built from shrinking boxes
  for (let i = 0; i < 4; i++) b.box(stoneD, 15 - i * 3.4, 0.9, 1.2, x, 14.8 + i * 0.85, fz + 3.0);
  // glass lattice roof over the Great Court
  b.cyl(glass, 15, 16, 2.2, x, 12.6, z - 3, 12);
  b.sph(glass, 15, 7.5, 15, x, 13.2, z - 3, 12);
  for (let i = -1; i <= 1; i++) b.tor(stoneD, 15.2, 0.25, x, 13.4 + i * 1.4, z - 3, 12);
  solid(W, x, z - 4, 13.4, 10.4, 12, 'British Museum');
  b.box(stoneD, 8.6, 1.6, 0.6, x, 12.2, fz + 3.1);
  plaque.atlas.quad(plaque.cells['BRITISH MUSEUM'], x, 12.2, fz + 3.45, 0, 8.0, 1.2, true);
}

function buildBattersea(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('battersea');
  const x = p.x;
  const z = p.z;
  const brick = b.mat(BRICK, { sp: 0.08, pw: 16 });
  const brickD = b.mat('#7c3a2a', { sp: 0.08, pw: 14 });
  const whiteM = b.mat('#e9e7e0', { sp: 0.25, pw: 36 });
  const dark = b.mat('#3a3e46');
  // brick cathedral of power
  b.tbox('brick', 34, 15, 20, x, 7.5, z, 0, 0, 0, 6);
  b.tbox('brick', 20, 10, 16, x, 5, z + 1, 0, 0, 0, 6);
  b.box(brickD, 35, 0.8, 21, x, 15.3, z);
  b.box(brickD, 21, 0.6, 17, x, 10.2, z + 1);
  // brick pilasters break up the long river front
  for (let i = -3; i <= 3; i++) b.box(brickD, 1.1, 15, 0.5, x + i * 4.8, 7.5, z - 10.12);
  for (const ox of [-16.6, 16.6]) for (const oz of [-6, 6]) b.box(brickD, 1.8, 14, 4.0, x + ox, 8, z + oz);
  // four white chimneys
  for (const [ox, oz] of [[-13, -7], [13, -7], [-13, 7], [13, 7]]) {
    b.cyl(brickD, 4.6, 5.4, 4.5, x + ox, 17.0, z + oz, 12);
    b.cyl(whiteM, 3.3, 3.6, 24, x + ox, 31.2, z + oz, 12);
    b.cyl(brickD, 3.9, 3.6, 1.0, x + ox, 43.6, z + oz, 12);
  }
  solid(W, x, z, 17.6, 10.8, 15, 'Battersea Power Station');
  plaque.atlas.quad(plaque.cells['BATTERSEA POWER STATION'], x, 15.8, z + 10.2, 0, 9.5, 1.4, true);
}

function buildWembley(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('wembley');
  const x = p.x;
  const z = p.z;
  const whiteM = b.mat('#eef0f2', { sp: 0.4, pw: 60 });
  const steel = b.mat(STEEL, { sp: 0.55, pw: 70 });
  const red = b.mat('#c0182c', { sp: 0.2, pw: 30 });
  const roof = b.mat('#cfd6dc', { sp: 0.5, pw: 60 });
  // stadium bowl
  b.cyl(steel, 46, 38, 13, x, 6.5, z, 24);
  b.cyl(red, 42, 35, 3.2, x, 14.8, z, 24);
  b.cyl(roof, 47, 45, 2.4, x, 17.4, z, 24);
  b.cyl(b.mat('#2f7a45', { sp: 0.1, pw: 10 }), 30, 30, 0.4, x, 13.6, z, 20);
  // the arch: tall white parabola over the roof
  const pts: [number, number][] = [];
  const half = 38;
  for (let i = 0; i <= 12; i++) {
    const t = -1 + (i / 12) * 2;
    pts.push([x + t * half, 16 + (1 - t * t) * 46]);
  }
  for (let i = 0; i < 12; i++) b.strut(whiteM, pts[i][0], pts[i][1], z + 3, pts[i + 1][0], pts[i + 1][1], z + 3, 1.6);
  const pts2 = pts.map(([px, py]) => [px - 3, py] as [number, number]);
  for (let i = 0; i < 12; i++) b.strut('#d7dde3', pts2[i][0], pts2[i][1], z - 3, pts2[i + 1][0], pts2[i + 1][1], z - 3, 1.2);
  for (let i = 2; i <= 10; i += 2) b.strut(steel, pts[i][0], pts[i][1], z + 3, pts2[i][0], pts2[i][1], z - 3, 0.6);
  solid(W, x, z, 22, 22, 14, 'Wembley Stadium');
  plaque.atlas.quad(plaque.cells['WEMBLEY STADIUM'], x, 11.5, z + 20.5, 0, 12, 1.8, true);
}

function buildO2(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('o2');
  const x = p.x;
  const z = p.z;
  const tent = b.mat('#e9dbb0', { sp: 0.25, pw: 40 });
  const dome = b.mat('#e7c44b', { sp: 0.3, pw: 40 });
  const yellow = b.mat('#f2c230', { sp: 0.4, pw: 50, em: '#3a2c05' });
  const whiteM = b.mat('#f3f1ea', { sp: 0.3, pw: 40 });
  b.cyl(whiteM, 50, 52, 1.0, x, 0.5, z, 24);
  b.cyl(tent, 40, 48, 12, x, 6.5, z, 24);
  b.sph(dome, 42, 19, 42, x, 11.4, z, 16);
  // twelve yellow masts and the canopy ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bx = x + Math.cos(a) * 25.5;
    const bz = z + Math.sin(a) * 25.5;
    const tx = x + Math.cos(a) * 29;
    const tz = z + Math.sin(a) * 29;
    b.strut(yellow, bx, 1, bz, tx, 33, tz, 1.0);
    b.cyl(yellow, 0.2, 0.5, 2.4, tx, 34.2, tz, 5);
    b.strut(whiteM, tx, 31.5, tz, x + Math.cos(a) * 13, 17.6, z + Math.sin(a) * 13, 0.3);
  }
  solid(W, x, z, 23, 23, 14, 'The O2');
  plaque.atlas.quad(plaque.cells['THE O2'], x, 9.5, z + 26.5, 0, 8, 1.3, true);
}

function buildCanaryWharf(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('canarywharf');
  const x = p.x;
  const z = p.z;
  const glass = b.mat(GLASS_B, { sp: 0.85, pw: 110, em: '#12283a' });
  const glassD = b.mat('#4f7c9e', { sp: 0.8, pw: 100, em: '#0e2131' });
  const steel = b.mat(STEEL, { sp: 0.6, pw: 70 });
  const beacon = b.mat('#ff3b3b', { em: '#ff2020', sp: 0, pw: 4 });
  // One Canada Square with its pyramid roof
  b.tbox('glassBlue', 13, 112, 13, x, 56, z, 0, 0, 0, 6);
  b.box(steel, 14, 1.2, 14, x, 112.6, z);
  b.cyl(glassD, 0.4, 13, 11, x, 118.6, z, 4, 0, 0, Math.PI / 4);
  b.cyl(steel, 0.2, 0.2, 9, x, 128, z, 4);
  b.sph(beacon, 0.9, 0.9, 0.9, x, 132.6, z, 5);
  // surrounding towers
  const towers: [number, number, number, number, number][] = [
    [-18, -8, 10, 78, 10],
    [16, -6, 11, 64, 10],
    [14, 14, 9, 56, 9],
    [-15, 13, 10, 70, 10],
    [-28, 5, 8, 48, 8],
    [28, 6, 9, 52, 9],
  ];
  let ti = 0;
  for (const [ox, oz, w, h, d] of towers) {
    b.tbox(ti++ % 2 ? 'glassDark' : 'glassBlue', w, h, d, x + ox, h / 2, z + oz, 0, 0, 0, 6);
    b.box(steel, w + 0.8, 0.8, d + 0.8, x + ox, h + 0.4, z + oz);
    b.sph(beacon, 0.7, 0.7, 0.7, x + ox, h + 1.8, z + oz, 5);
  }
  solid(W, x, z, 7, 7, 110, 'One Canada Square');
  plaque.atlas.quad(plaque.cells['CANARY WHARF'], x, 4.6, z + 18, Math.PI / 2, 10, 1.5, true);
}

function buildCityCluster(b: Builder, W: any) {
  const p = L('bishopsgate');
  const x = p.x;
  const z = p.z;
  const glass = b.mat('#8fb6d1', { sp: 0.85, pw: 110, em: '#13293b' });
  const glassD = b.mat('#5c88a8', { sp: 0.8, pw: 100, em: '#0f2231' });
  const steel = b.mat(STEEL, { sp: 0.6, pw: 70 });
  // 22 Bishopsgate: tall tapering glass tower
  b.tbox('glassBlue', 13, 88, 13, x, 44, z, 0, 0, 0, 6);
  b.tbox('glassDark', 11.4, 34, 11.4, x, 105, z, 0, 0, 0, 6);
  b.box(steel, 12.2, 1.0, 12.2, x, 122.4, z);
  b.sph(b.mat('#ff3b3b', { em: '#ff2020', sp: 0, pw: 4 }), 0.9, 0.9, 0.9, x, 124, z, 5);
  // Walkie Talkie: flares out toward the roof
  const wx = x + 15;
  const wz = z + 13;
  for (let i = 0; i < 8; i++) {
    const w = 8 + i * 0.85;
    b.tbox(i % 2 ? 'glassBlue' : 'glassDark', w, 11, 7.6 + i * 0.55, wx + i * 0.25, 5.5 + i * 11, wz, 0, 0, 0, 6);
  }
  b.box(glass, 15.4, 1.2, 12.6, wx + 2.2, 89.6, wz);
  // Cheesegrater: wedge leaning away
  const cx = x + 8;
  const cz = z - 15;
  b.tbox('glassBlue', 9.5, 40, 8.5, cx, 20, cz, 0, 0, 0, 6);
  b.tbox('glassDark', 7.6, 28, 7.8, cx + 0.8, 53.5, cz, 0, 0, 0, 6);
  b.tbox('glassBlue', 5.2, 14, 7.0, cx + 1.6, 74.4, cz, 0, 0, 0, 6);
  b.strut(steel, cx + 4.2, 0.5, cz - 3.4, cx + 2.9, 82, cz - 3.4, 0.8);
  b.strut(steel, cx + 4.2, 0.5, cz + 3.4, cx + 2.9, 82, cz + 3.4, 0.8);
  solid(W, x, z, 7, 7, 100, '22 Bishopsgate');
  void glassD;
}

function buildAlbertHall(b: Builder, W: any) {
  const p = L('albert');
  const x = p.x;
  const z = p.z;
  const terra = b.mat('#a4533a', { sp: 0.1, pw: 18 });
  const cream = b.mat(CREAM, { sp: 0.1, pw: 20 });
  const copper = b.mat('#6ba391', { sp: 0.4, pw: 50 });
  const glass = b.mat('#9db7c4', { sp: 0.7, pw: 80, em: '#1c2c35' });
  b.cyl(terra, 21, 22, 11, x, 5.5, z, 24);
  b.cyl(cream, 22, 22.6, 1.0, x, 11.4, z, 24);
  b.cyl(cream, 19.6, 20.2, 1.6, x, 12.6, z, 24);
  b.sph(copper, 19, 10, 19, x, 12.8, z, 16);
  b.cyl(glass, 5.2, 6.0, 2.6, x, 18.0, z, 12);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b.box(cream, 0.9, 10, 0.5, x + Math.cos(a) * 11.2, 5.5, z + Math.sin(a) * 11.2, -a);
  }
  solid(W, x, z, 11.4, 11.4, 12, 'Royal Albert Hall');
}

function buildTate(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('tate');
  const x = p.x;
  const z = p.z;
  const brick = b.mat('#8b5a44', { sp: 0.08, pw: 16 });
  const brickD = b.mat('#6f4636', { sp: 0.08, pw: 14 });
  const glass = b.mat('#9fc3da', { sp: 0.8, pw: 90, em: '#152a3a' });
  b.tbox('brick', 21, 12, 10, x - 4, 6, z, 0, 0, 0, 6);
  b.box(brickD, 22, 0.7, 11, x - 4, 12.3, z);
  // central chimney tower with the glowing turbine hall roof behind
  b.tbox('brick', 5.4, 34, 5.4, x + 5, 17, z, 0, 0, 0, 6);
  b.box(brickD, 6.2, 1.0, 6.2, x + 5, 34.4, z);
  b.box(brickD, 1.6, 2.2, 1.6, x + 5, 36, z);
  b.box(glass, 16, 3.0, 7, x - 6, 13.8, z);
  b.box(brickD, 16, 0.5, 0.8, x - 6, 15.3, z);
  solid(W, x - 4, z, 10.6, 5.2, 12, 'Tate Modern');
  plaque.atlas.quad(plaque.cells['TATE MODERN'], x - 4, 11.2, z + 5.3, 0, 7, 1.2, true);
}

function buildStPancras(b: Builder, W: any, plaque: { atlas: SignAtlas; cells: Record<string, number> }) {
  const p = L('stpancras');
  const x = p.x;
  const z = p.z;
  const brick = b.mat('#a04a36', { sp: 0.08, pw: 16 });
  const brickD = b.mat('#7d3628', { sp: 0.08, pw: 14 });
  const slate = b.mat('#3d4350', { sp: 0.2, pw: 26 });
  const glass = b.mat('#7ea9c4', { sp: 0.75, pw: 80, em: '#14293a' });
  const gold = b.mat(GOLD, { sp: 0.6, pw: 60 });
  // hotel front
  b.tbox('brick', 30, 15, 8, x - 4, 7.5, z, 0, 0, 0, 6);
  b.box(brickD, 30.8, 0.8, 8.8, x - 4, 15.4, z);
  b.box(slate, 30.4, 2.6, 6, x - 4, 17.0, z);
  // clock tower at the west end
  const tx = x - 17.5;
  b.tbox('brick', 6.2, 40, 6.2, tx, 20, z, 0, 0, 0, 6);
  b.box(brickD, 6.8, 0.8, 6.8, tx, 40.3, z);
  for (const [ox, oz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
    b.box(brick, 1.4, 4.4, 1.4, tx + ox, 42.6, z + oz);
    b.cyl(slate, 0.05, 1.2, 2.8, tx + ox, 46.0, z + oz, 4);
  }
  b.cyl(slate, 0.2, 5.6, 8, tx, 46.6, z, 4);
  b.sph(gold, 0.9, 0.9, 0.9, tx, 50.9, z, 5);
  b.cyl(b.mat('#f5edd8', { em: '#8a7f5c' }), 2.8, 2.8, 0.22, tx, 34.5, z + 3.2, 14, Math.PI / 2, 0);
  b.box('#1b1d21', 0.2, 1.2, 0.1, tx, 34.9, z + 3.34);
  // arched train shed
  b.box(slate, 24, 4.2, 12, x - 1, 13.2, z - 8.5);
  b.cyl(slate, 11.6, 11.6, 24, x - 1, 15.2, z - 8.5, 14, 0, Math.PI / 2, 0);
  solid(W, x - 4, z, 15.4, 4.4, 15, 'St Pancras');
  solid(W, tx, z, 3.4, 3.4, 40, 'St Pancras Clock Tower');
  plaque.atlas.quad(plaque.cells['ST PANCRAS'], x - 4, 12.6, z + 4.3, 0, 9, 1.4, true);
}

function buildBelfast(b: Builder, W: any) {
  const p = L('belfast');
  const x = p.x;
  const z = p.z;
  const hull = b.mat('#5b6570', { sp: 0.35, pw: 40 });
  const deck = b.mat('#8b939c', { sp: 0.3, pw: 30 });
  const dark = b.mat('#2d333b', { sp: 0.3, pw: 30 });
  // ship aligned east-west on the Thames
  b.cyl(hull, 3.6, 4.6, 22, x, 0.6, z, 10, 0, Math.PI / 2, 0);
  b.box(deck, 20, 0.5, 4.0, x, 1.4, z);
  b.box(hull, 8, 3.4, 3.0, x - 1, 3.1, z);
  b.box(hull, 4.4, 2.6, 2.4, x + 3, 5.6, z);
  b.box(deck, 6, 0.6, 2.8, x - 1, 5.0, z);
  for (const ox of [-6.5, -2.0]) {
    b.cyl(deck, 1.7, 1.8, 1.3, x + ox, 2.4, z + 1.3, 8, Math.PI / 2, 0, 0);
    b.cyl(dark, 0.32, 0.38, 3.6, x + ox, 2.8, z + 2.0, 6, Math.PI / 2, 0, 0);
  }
  b.cyl(deck, 0.28, 0.36, 13, x - 4, 8.4, z, 6);
  b.cyl(deck, 0.22, 0.3, 10, x + 4, 7.0, z, 6);
  b.box(deck, 2.6, 0.2, 0.2, x - 4, 10.6, z);
  b.box(dark, 0.14, 4.6, 0.14, x - 4, 4.2, z + 1.0);
  void W;
}

function buildObservatory(b: Builder, W: any) {
  const p = L('observatory');
  const x = p.x;
  const z = p.z;
  const brick = b.mat('#9c5a44', { sp: 0.08, pw: 16 });
  const cream = b.mat(CREAM, { sp: 0.1, pw: 20 });
  const copper = b.mat('#c0392b', { sp: 0.3, pw: 40 });
  const dark = b.mat('#2a2e36');
  b.box(brick, 9, 6, 7, x - 3, 3, z);
  b.box(cream, 9.6, 0.5, 7.6, x - 3, 6.2, z);
  // octagonal dome
  b.cyl(brick, 4.6, 4.8, 5.5, x + 4.5, 2.75, z, 8);
  b.sph(dark, 5.2, 4.4, 5.2, x + 4.5, 5.6, z, 10);
  b.cyl(dark, 0.9, 0.9, 2.4, x + 4.5, 7.2, z, 6, Math.PI / 2 - 0.5, 0, 0);
  // red time ball on its mast
  b.cyl(dark, 0.16, 0.2, 11, x - 6.5, 5.5, z + 2.5, 5);
  b.sph(copper, 1.5, 1.5, 1.5, x - 6.5, 9.4, z + 2.5, 8);
  b.box('#3c5a45', 12, 0.2, 9, x - 2, 0.1, z + 3);
  solid(W, x - 1, z, 6.5, 3.8, 6, 'Royal Observatory Greenwich');
}

function buildAbbeyRoad(b: Builder, W: any) {
  const p = L('abbeyroad');
  const x = p.x;
  const z = p.z;
  const whiteM = b.mat('#efece1', { sp: 0.15, pw: 26 });
  const dark = b.mat('#2f3a45', { sp: 0.4, pw: 50 });
  const slate = b.mat(SLATE);
  b.box(whiteM, 16, 8.5, 8, x, 4.25, z);
  b.box(whiteM, 17, 0.7, 8.8, x, 8.7, z);
  b.box(slate, 17, 2.2, 7, x, 10.0, z);
  for (const ox of [-4.4, 4.4]) {
    b.box(whiteM, 4.6, 9.6, 8.4, x + ox, 4.8, z);
    b.box(slate, 5.0, 1.6, 7.4, x + ox, 10.4, z);
    for (let i = -1; i <= 1; i++) b.box(dark, 1.0, 1.9, 0.16, x + ox + i * 1.3, 5.8, z + 4.18);
  }
  for (let i = -3; i <= 3; i++) b.cyl(whiteM, 0.4, 0.46, 5.4, x - 3 + i, 2.7, z + 4.7, 7);
  b.box(whiteM, 8.4, 0.7, 1.4, x, 5.7, z + 4.7);
  b.box(dark, 1.6, 2.6, 0.2, x, 1.3, z + 4.06);
  // zebra crossing on the road in front
  const road = b.mat('#3a3f48', { sp: 0.2, pw: 30 });
  const paint = b.mat('#f3f2ee', { sp: 0.1, pw: 20 });
  b.box(road, 16, 0.16, 5.4, x, 0.02, z + 9.6);
  for (let i = -3; i <= 3; i++) b.box(paint, 0.8, 0.05, 4.2, x + i * 2.0, 0.14, z + 9.6);
  solid(W, x, z, 8.5, 4.4, 9, 'Abbey Road Studios');
}

function buildStadium(b: Builder, W: any, id: string, seat: string, size: number) {
  const p = L(id);
  const x = p.x;
  const z = p.z;
  const steel = b.mat('#c9ced6', { sp: 0.45, pw: 50 });
  const seats = b.mat(seat, { sp: 0.15, pw: 24 });
  const roof = b.mat('#e3e7ea', { sp: 0.4, pw: 50 });
  const grass = b.mat('#2f7a45', { sp: 0.08, pw: 10 });
  const r = size;
  b.cyl(steel, r * 2.02, r * 1.7, r * 0.42, x, r * 0.21, z, 20);
  b.cyl(seats, r * 1.86, r * 1.6, r * 0.14, x, r * 0.45, z, 20);
  b.tor(roof, r * 2.06, r * 0.16, x, r * 0.48, z, 20);
  b.cyl(grass, r * 1.24, r * 1.24, 0.3, x, 0.25, z, 16);
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const fx = x + ox * r * 0.86;
    const fz = z + oz * r * 0.86;
    b.cyl(steel, 0.5, 0.65, r * 1.1, fx, r * 0.55, fz, 6);
    b.box(roof, r * 0.34, r * 0.1, r * 0.14, fx, r * 1.12, fz);
  }
  solid(W, x, z, r * 0.9, r * 0.9, r * 0.45, id);
}

function buildAirport(b: Builder, W: any, id: string, big: boolean) {
  const p = L(id);
  const x = p.x;
  const z = p.z;
  const tarmac = b.mat('#33373f', { sp: 0.15, pw: 24 });
  const paint = b.mat('#f1efe8', { sp: 0.1, pw: 18 });
  const whiteM = b.mat('#eef0f1', { sp: 0.3, pw: 40 });
  const glass = b.mat('#6f9ab8', { sp: 0.8, pw: 90, em: '#13283a' });
  const blue = b.mat('#1f4f9a', { sp: 0.3, pw: 36 });
  const red = b.mat('#c8102e', { sp: 0.3, pw: 36 });
  const len = big ? 120 : 54;
  // two parallel runways and taxiway
  for (const dz of big ? [-9, 9] : [0]) {
    b.box(tarmac, len, 0.22, 4.2, x, 0.12, z + dz, 0.16);
    b.box(tarmac, len, 0.22, 4.2, x + 3, 0.1, z + dz + (big ? 0 : 0), 0.16);
    for (let i = 0; i < Math.floor(len / 10); i++) {
      const t = -len / 2 + 5 + i * 10;
      const rx = x + Math.cos(0.16) * t;
      const rz = z + dz + Math.sin(0.16) * t;
      b.box(paint, 4.4, 0.06, 0.3, rx, 0.27, rz, 0.16);
    }
  }
  // terminal and control tower
  const tx = x - (big ? 10 : 4);
  const tz = z + (big ? 22 : 10);
  b.box('#dfe3e6', big ? 34 : 18, big ? 7 : 5, big ? 10 : 7, tx, big ? 3.5 : 2.5, tz, 0.16);
  b.box(glass, big ? 32 : 16, big ? 2.6 : 2.0, 0.3, tx, big ? 4.4 : 3.2, tz + (big ? 5.1 : 3.6), 0.16);
  b.box('#c9ced4', big ? 36 : 20, 0.5, big ? 12 : 8.6, tx, big ? 7.3 : 5.2, tz, 0.16);
  b.cyl(whiteM, 1.6, 2.2, big ? 24 : 15, tx + (big ? 22 : 12), big ? 12 : 7.5, tz, 8);
  b.cyl(glass, 4.2, 3.2, 2.6, tx + (big ? 22 : 12), big ? 25 : 16, tz, 10);
  b.cyl(whiteM, 1.1, 1.1, 9, tx + 22, 12.5, tz + 0, 5);
  // aircraft
  const plane = (ax: number, az: number, yaw: number, colour: string) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const wr = (lx: number, lz: number) => [ax + lx * c - lz * s, az + lx * s + lz * c] as [number, number];
    let [fx, fz] = wr(0, 0);
    b.cyl(whiteM, 1.7, 1.7, 12, fx, 2.1, fz, 8, Math.PI / 2, 0, yaw);
    [fx, fz] = wr(-0.6, 0);
    b.box(b.mat(colour, { sp: 0.4, pw: 50 }), 1.9, 0.18, 4.6, fx, 2.5, fz, yaw);
    [fx, fz] = wr(5.6, -0.4);
    b.box(whiteM, 1.6, 2.6, 0.2, fx, 3.1, fz, yaw);
    [fx, fz] = wr(3, 1.2);
    b.cyl(whiteM, 1.0, 0.9, 1.6, fx, 1.55, fz, 6, Math.PI / 2, 0, yaw);
    [fx, fz] = wr(-3.6, 0.9);
    b.cyl(whiteM, 1.0, 0.9, 1.6, fx, 1.55, fz, 6, Math.PI / 2, 0, yaw);
  };
  const n = big ? 6 : 2;
  for (let i = 0; i < n; i++) {
    const ax = x - (big ? 36 : 16) + i * (big ? 13 : 11);
    const az = z + (big ? 15 : 5) + (i % 2) * 2.5;
    plane(ax, az, 0.16 + Math.PI / 2, i % 3 === 0 ? '#c8102e' : i % 3 === 1 ? '#1f4f9a' : '#e7b637');
  }
  void blue;
  void red;
  if (big) solid(W, tx, tz, 17, 5.4, 7, 'Heathrow Airport');
  else solid(W, tx, tz, 9.4, 3.8, 5, 'London City Airport');
}

function buildCrystalPalaceTower(b: Builder, W: any) {
  const p = L('crystalpalace');
  const x = p.x;
  const z = p.z;
  const red = b.mat('#c8302a', { sp: 0.3, pw: 36 });
  const whiteM = b.mat('#eef0f2', { sp: 0.3, pw: 36 });
  b.box('#b8b2a4', 6, 1.4, 6, x, 0.7, z);
  let y = 1.4;
  for (let i = 0; i < 10; i++) {
    const h = 11;
    const db = 3.2 - i * 0.26;
    const dt = Math.max(0.5, db - 0.26);
    b.cyl(i % 2 ? whiteM : red, dt, db, h, x, y + h / 2, z, 4, 0, 0, Math.PI / 4);
    for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.strut(whiteM, x + ox * db * 0.5, y + 1, z + oz * db * 0.5, x + ox * dt * 0.5, y + h - 1, z + oz * dt * 0.5, 0.18);
    y += h;
  }
  b.cyl(whiteM, 0.2, 0.7, 14, x, y + 7, z, 5);
  solid(W, x, z, 2.2, 2.2, 8, 'Crystal Palace Transmitter');
}

function buildMarbleArch(b: Builder, W: any) {
  const p = L('marblearch');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bdb5a2', { sp: 0.1, pw: 18 });
  const dark = b.mat('#1e2026');
  b.box(stone, 13, 13, 4.4, x, 6.5, z);
  b.box(stoneD, 14, 1.0, 5.2, x, 13.4, z);
  // central archway cut: dark inset
  b.box(dark, 4.2, 8.2, 0.3, x, 4.1, z - 2.24);
  b.box(dark, 4.2, 8.2, 0.3, x, 4.1, z + 2.24);
  b.cyl(dark, 4.2, 4.2, 0.3, x, 8.2, z, 14, Math.PI / 2, 0);
  // side smaller arches
  for (const ox of [-4.2, 4.2]) {
    b.box(dark, 1.7, 5.4, 0.3, x + ox, 2.7, z - 2.24);
    b.box(dark, 1.7, 5.4, 0.3, x + ox, 2.7, z + 2.24);
  }
  for (let i = -2; i <= 2; i++) b.box(stoneD, 0.7, 3.2, 0.7, x + i * 2.6, 15.0, z);
  for (let i = -1; i <= 1; i++) b.box(stoneD, 1.8, 2.4, 0.9, x + i * 1.6, 17.2, z);
  solid(W, x, z, 6.8, 2.6, 14, 'Marble Arch');
}

function buildAdmiraltyArch(b: Builder, W: any) {
  // sits at the south-west edge of Trafalgar Square so the square itself stays open
  const tp = L('trafalgar');
  const x = tp.x - 6.4;
  const z = tp.z + 15.8;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bdb5a2', { sp: 0.1, pw: 18 });
  const dark = b.mat('#1e2026');
  b.tbox('stone', 15.6, 9.2, 3.6, x, 4.6, z, 0, 0, 0, 5.6);
  b.box(stoneD, 16.6, 0.9, 4.4, x, 9.6, z);
  b.box(stoneD, 7, 1.2, 4.0, x, 10.5, z);
  for (const ox of [-5.0, 0, 5.0]) {
    b.box(dark, 2.5, 6.4, 0.3, x + ox, 3.2, z - 1.86);
    b.box(dark, 2.5, 6.4, 0.3, x + ox, 3.2, z + 1.86);
    b.cyl(stoneD, 2.8, 2.8, 0.34, x + ox, 6.4, z, 12, Math.PI / 2, 0, 0);
  }
  for (const ox of [-7.2, 7.2]) b.cyl(stone, 0.7, 0.8, 8.0, x + ox, 4.0, z + 1.9, 8);
  solid(W, x, z, 8.0, 2.0, 10, 'Admiralty Arch');
}

function buildScienceMuseum(b: Builder, W: any) {
  const p = L('sciencemuseum');
  const x = p.x;
  const z = p.z;
  const stone = b.mat(PORTLAND, { sp: 0.12, pw: 24 });
  const stoneD = b.mat('#bdb5a2', { sp: 0.1, pw: 18 });
  const glass = b.mat('#7ea9c4', { sp: 0.75, pw: 80, em: '#142a3b' });
  b.tbox('stone', 26, 10, 10, x, 5, z, 0, 0, 0, 6);
  b.box(stoneD, 27, 0.7, 11, x, 10.3, z);
  b.tbox('brick', 6, 24, 6, x + 8, 12, z - 0.5, 0, 0, 0, 6);
  b.box(stoneD, 6.8, 0.9, 6.8, x + 8, 24.3, z - 0.5);
  b.sph(b.mat('#6ba391', { sp: 0.4, pw: 50 }), 6, 5, 6, x + 8, 26.4, z - 0.5, 10);
  solid(W, x, z, 13.4, 5.4, 10, 'Science Museum');
}

function buildCuttySark(b: Builder, W: any) {
  const p = L('cutty');
  const x = p.x;
  const z = p.z;
  const hull = b.mat('#1f2329', { sp: 0.4, pw: 50 });
  const stripe = b.mat('#d8a23a', { sp: 0.3, pw: 40 });
  const whiteM = b.mat('#ece9df', { sp: 0.2, pw: 30 });
  const wood = b.mat('#8a6a44', { sp: 0.1, pw: 20 });
  b.cyl(hull, 2.8, 3.6, 16, x, 1.0, z, 10, 0, Math.PI / 2, 0);
  b.box(stripe, 15, 0.35, 3.5, x, 1.9, z);
  b.box(wood, 12, 0.4, 2.6, x, 2.2, z);
  for (const ox of [-4, 0, 4]) {
    b.cyl(wood, 0.25, 0.4, 17, x + ox, 10.6, z, 6);
    b.box(whiteM, 4.4, 0.22, 0.22, x + ox, 8.4, z);
    b.box(whiteM, 5.6, 0.22, 0.22, x + ox, 12.2, z);
    b.box('#e8e2d2', 4.0, 1.4, 1.2, x + ox, 9.0, z);
  }
  b.box(wood, 9, 0.22, 0.22, x, 4.4, z, 0, 0, 0.3);
  b.box(wood, 2, 0.2, 0.2, x - 9, 3.8, z, 0, 0, 1.1);
  solid(W, x, z, 7, 2.2, 3, 'Cutty Sark');
}

function buildAlexandraPalace(b: Builder, W: any) {
  const p = L('alexandra');
  const x = p.x;
  const z = p.z;
  const brick = b.mat('#b06a4c', { sp: 0.08, pw: 16 });
  const brickD = b.mat('#8a4f38');
  const slate = b.mat(SLATE);
  const steel = b.mat(STEEL, { sp: 0.5, pw: 60 });
  b.tbox('brick', 28, 10, 9, x, 5, z, 0, 0, 0, 6);
  b.box(brickD, 29, 0.8, 10, x, 10.3, z);
  for (const ox of [-8, 8]) {
    b.tbox('brick', 6, 15, 7, x + ox, 7.5, z, 0, 0, 0, 6);
    b.cyl(slate, 0.2, 6, 6, x + ox, 18, z + 0, 4, 0, 0, Math.PI / 4);
  }
  b.tbox('brick', 10, 12, 10, x, 6, z - 4, 0, 0, 0, 6);
  // the BBC transmission mast
  b.cyl(steel, 0.5, 1.1, 60, x + 2, 42, z - 4, 6);
  for (let i = 0; i < 4; i++) b.box(steel, 2.2, 0.3, 0.3, x + 2, 22 + i * 11, z - 4);
  solid(W, x, z, 15, 5.2, 10, 'Alexandra Palace');
}

function buildRoyalDocks(b: Builder, W: any) {
  const p = L('royaldocks');
  const x = p.x;
  const z = p.z;
  const brick = b.mat('#8b5a44', { sp: 0.08, pw: 16 });
  const roof = b.mat(SLATE);
  const steel = b.mat('#e2b33c', { sp: 0.4, pw: 50 });
  for (let i = 0; i < 3; i++) {
    b.tbox('brick', 10, 9, 18, x + i * 13, 4.5, z - 4, 0, 0, 0, 6);
    b.cyl(roof, 10.4, 10.4, 18, x + i * 13, 9.4, z - 4, 8, Math.PI / 2, Math.PI / 2, 0);
  }
  for (const ox of [-6, 10]) {
    b.strut(steel, x + ox, 1, z + 10, x + ox, 24, z + 8, 0.8);
    b.strut(steel, x + ox, 1, z + 15, x + ox, 24, z + 8, 0.8);
    b.strut(steel, x + ox, 24, z + 8, x + ox + 14, 19, z + 8, 0.5);
    b.box(steel, 1.0, 1.0, 1.0, x + ox, 24, z + 8);
  }
  solid(W, x + 13, z - 4, 19, 10, 9, 'Royal Docks');
}

/* ------------------------------------------------------------------ */
/* Public: landmarks                                                   */
/* ------------------------------------------------------------------ */

export function buildLondonLandmarks(W: any): void {
  const b = new Builder(W);
  const plaque = makePlaqueAtlas(W);
  const ads = makeAdAtlas(W);

  buildBigBen(b, W);
  buildTowerBridge(b, W);
  buildTowerOfLondon(b, W);
  buildLondonEye(b, W);
  buildShard(b, W);
  buildGherkin(b, W);
  buildStPauls(b, W);
  buildBuckingham(b, W);
  buildTrafalgar(b, W, plaque);
  buildPiccadilly(b, W, ads);
  buildMuseum(b, W, plaque);
  buildBattersea(b, W, plaque);
  buildWembley(b, W, plaque);
  buildO2(b, W, plaque);
  buildCanaryWharf(b, W, plaque);
  buildCityCluster(b, W);
  buildAlbertHall(b, W);
  buildTate(b, W, plaque);
  buildStPancras(b, W, plaque);
  buildBelfast(b, W);
  buildObservatory(b, W);
  buildAbbeyRoad(b, W);
  buildStadium(b, W, 'stamford', '#1f5fbf', 12);
  buildStadium(b, W, 'emirates', '#d3202a', 13);
  buildStadium(b, W, 'spurs', '#e9edf2', 14);
  buildStadium(b, W, 'lords', '#1d3f7a', 9);
  buildAirport(b, W, 'heathrow', true);
  buildAirport(b, W, 'londoncity', false);
  buildCrystalPalaceTower(b, W);
  buildMarbleArch(b, W);
  buildAdmiraltyArch(b, W);
  buildScienceMuseum(b, W);
  buildCuttySark(b, W);
  buildAlexandraPalace(b, W);
  buildRoyalDocks(b, W);

  // plaques
  const P = (t: string, x: number, y: number, z: number, yaw: number, w = 9) => plaque.atlas.quad(plaque.cells[t], x, y, z, yaw, w, w * 0.25, true);
  const bb = L('bigben');
  P('PALACE OF WESTMINSTER', bb.x + 5.7, 9.4, bb.z + 16.1, 0, 9.5);
  const bk = L('buckingham');
  P('BUCKINGHAM PALACE', bk.x + 3.5, 15.2, bk.z - 10, Math.PI / 2, 9);
  const tw = L('towerbridge');
  P('TOWER BRIDGE', tw.x + 3.8, 12.5, tw.z + 6, Math.PI / 2, 8);
  const tl = L('tower');
  P('TOWER OF LONDON', tl.x, 10.4, tl.z + 15.5, 0, 9);
  const sp = L('stpauls');
  P("ST PAUL'S CATHEDRAL", sp.x - 17.9, 15.0, sp.z, -Math.PI / 2, 9);
  const pc = L('piccadilly');
  P('PICCADILLY CIRCUS', pc.x + 2.2, 8.4, pc.z + 4.8, 0, 9);
  const ey = L('eye');
  P('LONDON EYE', ey.x, 8.5, ey.z + 9.5, 0, 8);
  const al = L('albert');
  P('ROYAL ALBERT HALL', al.x + 11.6, 8.6, al.z, Math.PI / 2, 9);
  const cw = L('canarywharf');
  void cw;
  const o2 = L('o2');
  void o2;

  b.flush('lm');
  plaque.atlas.finish('landmarkPlaques');
  ads.atlas.finish('landmarkAds');
}

/* ------------------------------------------------------------------ */
/* Public: UK street kit                                               */
/* ------------------------------------------------------------------ */

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildLondonStreetKit(W: any): void {
  const b = new Builder(W);
  const rnd = lcg(20261224);
  const chains = roadChains();

  const red = b.mat('#c8102e', { sp: 0.35, pw: 46 });
  const redD = b.mat('#8f0c20', { sp: 0.3, pw: 36 });
  const glass = b.mat('#22384a', { sp: 0.7, pw: 80, em: '#0d1c28' });
  const dark = b.mat('#1d2027', { sp: 0.3, pw: 30 });
  const metal = b.mat('#9aa3ad', { sp: 0.5, pw: 54 });
  const whiteM = b.mat('#f1efe8', { sp: 0.25, pw: 34 });
  const gold = b.mat(GOLD, { sp: 0.7, pw: 70, em: '#3a2a06' });

  // pick central street points
  const central: { x: number; z: number; yaw: number; w: number; cls: number }[] = [];
  for (const c of chains) {
    if (c.cls < 2 || c.cls > 5) continue;
    if (c.len < 5) continue;
    for (let i = 0; i < c.pts.length - 1; i++) {
      const a = c.pts[i];
      const b2 = c.pts[i + 1];
      const mx = (a.x + b2.x) / 2;
      const mz = (a.z + b2.z) / 2;
      const d = Math.hypot(mx, mz);
      if (d > 250) continue;
      central.push({ x: mx, z: mz, yaw: Math.atan2(b2.x - a.x, b2.z - a.z), w: c.w, cls: c.cls });
    }
  }
  // deterministic shuffle
  for (let i = central.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [central[i], central[j]] = [central[j], central[i]];
  }
  const pickRoadSide = (idx: number, side: number, off: number) => {
    const p = central[idx % Math.max(1, central.length)];
    const nx = Math.cos(p.yaw);
    const nz = -Math.sin(p.yaw);
    return { x: p.x + nx * side * (p.w / 2 + off), z: p.z + nz * side * (p.w / 2 + off), yaw: p.yaw, w: p.w };
  };

  /* ---- red telephone boxes ---- */
  let boxes = 0;
  for (let i = 0; i < central.length && boxes < 28; i += 7) {
    const p = central[i];
    if (Math.hypot(p.x, p.z) > 195) continue;
    const side = boxes % 2 ? 1 : -1;
    const s = pickRoadSide(i, side, 2.0);
    if (W.blocked && W.blocked(s.x, s.z, 0.8)) continue;
    // rotated so the door faces the road
    const ry = s.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    boxes++;
    // base, body, roof dome, crown
    b.box(redD, 1.15, 0.22, 1.15, s.x, 0.11, s.z, ry);
    b.box(red, 1.02, 2.25, 1.02, s.x, 1.35, s.z, ry);
    b.box(redD, 1.12, 0.16, 1.12, s.x, 2.55, s.z, ry);
    b.sph(red, 1.0, 0.5, 1.0, s.x, 2.62, s.z, 6);
    b.box(red, 0.32, 0.26, 0.32, s.x, 2.9, s.z, ry);
    // glazing on three sides + door side (dark glass panels)
    const c = Math.cos(ry);
    const sn = Math.sin(ry);
    for (let face = 0; face < 4; face++) {
      const a = ry + (face * Math.PI) / 2;
      const fx = Math.sin(a) * 0.52;
      const fz = Math.cos(a) * 0.52;
      b.box(glass, 0.74, 1.5, 0.05, s.x + fx * c + fz * sn, 1.5, s.z + fz * c - fx * sn, a);
      if (face === 0) b.box(whiteM, 0.78, 0.24, 0.06, s.x + fx, 2.34, s.z + fz, a);
    }
    prop(W, s.x, s.z, 0.75);
  }

  /* ---- pillar post boxes ---- */
  const postAt: [number, number, number][] = [];
  let posts = 0;
  for (let i = 3; i < central.length && posts < 60; i += 11) {
    const p = central[i];
    const d = Math.hypot(p.x, p.z);
    if (d > 430) continue;
    const side = posts % 2 ? 1 : -1;
    const s = pickRoadSide(i, side, 1.8);
    if (W.blocked && W.blocked(s.x, s.z, 0.7)) continue;
    posts++;
    const m = posts % 17 === 0 ? gold : red;
    b.cyl(dark, 1.05, 1.1, 0.22, s.x, 0.11, s.z, 10);
    b.cyl(m, 0.92, 0.95, 1.35, s.x, 0.9, s.z, 12);
    b.tor(m, 0.98, 0.12, s.x, 1.58, s.z, 12);
    b.sph(m, 1.0, 0.62, 1.0, s.x, 1.62, s.z, 8);
    b.cyl(m, 0.3, 0.42, 0.26, s.x, 1.94, s.z, 8);
    b.box(whiteM, 0.5, 0.3, 0.06, s.x, 1.2, s.z + 0.47);
    b.box(dark, 0.42, 0.1, 0.08, s.x, 1.42, s.z + 0.48);
    postAt.push([s.x, s.z, 0.55]);
    prop(W, s.x, s.z, 0.55);
  }

  /* ---- bus stops and shelters ---- */
  let bus = 0;
  for (let i = 5; i < central.length && bus < 22; i += 13) {
    const p = central[i];
    if (Math.hypot(p.x, p.z) > 260 || p.cls > 4) continue;
    const side = bus % 2 ? 1 : -1;
    const s = pickRoadSide(i, side, 2.2);
    if (W.blocked && W.blocked(s.x, s.z, 1.2)) continue;
    bus++;
    const ry = s.yaw;
    // pole + flag (London bus stop flag: white disc with red roundel ring)
    b.cyl(metal, 0.11, 0.14, 3.5, s.x, 1.75, s.z, 6);
    b.box(dark, 0.9, 0.95, 0.14, s.x, 3.4, s.z, ry);
    b.cyl(whiteM, 0.72, 0.72, 0.05, s.x, 3.4, s.z, 12, Math.PI / 2, 0, ry);
    b.tor(red, 0.7, 0.12, s.x, 3.4, s.z, 12, Math.PI / 2, 0, ry);
    b.box(red, 0.74, 0.18, 0.09, s.x, 3.4, s.z, ry);
    // shelter on every second stop
    if (bus % 2 === 0) {
      const nx = Math.cos(ry);
      const nz = -Math.sin(ry);
      const ox = -nx * side * 0.9;
      const oz = -nz * side * 0.9;
      for (const l of [-1.9, 1.9]) b.box(metal, 0.1, 2.5, 0.1, s.x + ox + Math.sin(ry) * l, 1.25, s.z + oz + Math.cos(ry) * l);
      b.box(dark, 1.6, 0.1, 4.4, s.x + ox, 2.56, s.z + oz, ry);
      b.box(glass, 0.07, 2.0, 4.0, s.x + ox - nx * side * -0.72, 1.35, s.z + oz - nz * side * -0.72, ry);
      b.box(metal, 0.42, 0.08, 3.2, s.x + ox - nx * side * -0.35, 0.55, s.z + oz - nz * side * -0.35, ry);
      prop(W, s.x + ox, s.z + oz, 1.1);
    } else prop(W, s.x, s.z, 0.4);
  }

  /* ---- Underground roundel totems at real stations ---- */
  const stations = makeStationAtlas(W);
  const placed: { x: number; z: number }[] = [];
  for (const s of stations.entries) {
    const { x, z, cell } = s;
    // skip stations that are too close together after projection or too far out
    if (Math.hypot(x, z) > 560) continue;
    if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) continue;
    if (W.blocked && W.blocked(x, z, 2.2)) continue;
    placed.push({ x, z });
    const yaw = 0.35;
    // totem: dark frame, silver posts, red roundel finial
    // thin backing so the station-name atlas quads (offset 0.05 m) sit just in front of it
    b.box(dark, 3.9, 2.5, 0.075, x, 4.55, z, yaw);
    b.box('#e9e6dc', 3.62, 2.2, 0.06, x, 4.55, z, yaw);
    b.cyl(metal, 0.24, 0.28, 4.1, x - 1.35, 2.05, z, 8);
    b.cyl(metal, 0.24, 0.28, 4.1, x + 1.35, 2.05, z, 8);
    b.cyl(dark, 0.5, 0.6, 0.25, x - 1.35, 0.12, z, 8);
    b.cyl(dark, 0.5, 0.6, 0.25, x + 1.35, 0.12, z, 8);
    // finial roundel: red ring + blue bar above the sign
    b.tor(red, 1.5, 0.26, x, 6.65, z, 18, Math.PI / 2, yaw, 0);
    b.box(b.mat('#0019a8', { sp: 0.3, pw: 36 }), 1.55, 0.42, 0.14, x, 6.65, z, yaw);
    b.cyl(metal, 0.14, 0.14, 0.8, x, 5.95, z, 6);
    // the station name board (atlas quad, front + back)
    stations.atlas.quad(cell, x, 4.55, z, yaw, 3.4, 2.04, true);
    prop(W, x, z, 0.9);
    // station entrance canopy for the first few central stops
    if (placed.length <= 9) {
      const cy = yaw;
      b.box(dark, 4.2, 0.28, 2.3, x + 2.8, 3.25, z, cy);
      for (const l of [-1.9, 1.9]) b.cyl(metal, 0.12, 0.14, 3.2, x + 2.8 + Math.sin(cy) * l, 1.6, z + Math.cos(cy) * l, 6);
      b.box(glass, 3.9, 0.1, 2.0, x + 2.8, 3.05, z, cy);
    }
  }
  void postAt;

  b.flush('kit');
  stations.atlas.finish('stationSigns');
}
