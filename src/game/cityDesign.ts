/* Designed city districts and the outer highway loop, mixed into World (see world.ts). */
import * as THREE from 'three';
import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector4 } from './needle';
import { CITY_EDGE, HIGHWAY_IN, HIGHWAY_OUT, LANE, N, P, HALF, clamp } from './constants';
import { asGameTexture, textureVariant } from './assets';
import { createNeonTexture, createShopSignTexture } from './textures';

type Kind = 'brick' | 'concrete' | 'glass' | 'warehouse';

function faceUVBox(w: number, h: number, d: number, cxz: number, cy: number): Vector4[] {
  const rx = w / cxz;
  const rz = d / cxz;
  const ry = h / cy;
  return [
    new Vector4(0, 0, rx, ry),
    new Vector4(0, 0, rx, ry),
    new Vector4(0, 0, rz, ry),
    new Vector4(0, 0, rz, ry),
    new Vector4(0.004, 0.004, 0.02, 0.02),
    new Vector4(0.004, 0.004, 0.02, 0.02),
  ];
}

function gableGeo(w: number, d: number, h: number): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  const v = [
    -hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd, 0, h, -hd, 0, h, hd,
  ];
  const idx = [0, 3, 5, 0, 5, 4, 2, 1, 4, 2, 4, 5, 1, 0, 4, 3, 2, 5];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function pbr(W: any, name: string, tex: string, rep: number, color: Color3, specPow = 40, metal = 0.05) {
  const s = W.scene;
  const m = new StandardMaterial(name, s);
  const set = textureVariant(tex, rep, rep);
  if (set) {
    m.diffuseTexture = asGameTexture(set.map);
    m.normalTexture = asGameTexture(set.normalMap);
    m.roughnessTexture = asGameTexture(set.roughnessMap);
    m.normalScale = 0.8;
    m.metalnessFactor = metal;
  }
  m.diffuseColor = color;
  m.specularColor = new Color3(0.28, 0.28, 0.32);
  m.specularPower = specPow;
  return m;
}

function addCityBox(W: any, cx: number, cz: number, w: number, d: number, h: number, mat: StandardMaterial, opts: { detail?: boolean; sign?: boolean; name?: string; baseY?: number; register?: boolean } = {}) {
  const s = W.scene;
  const mesh = MeshBuilder.CreateBox('cityBld', { width: w, height: h, depth: d, wrap: true, faceUV: faceUVBox(w, h, d, 12.8, 13.6) }, s);
  const baseY = opts.baseY ?? 0.14;
  mesh.position.set(cx, baseY + h / 2, cz);
  mesh.material = mat;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  W.buildingParts.push(mesh);
  const reg = opts.register !== false;
  if (opts.detail) W.addBuildingDetails(cx, cz, w, d, h, W.rng.int(0, 5), W.rng);
  if (opts.sign) W.addSign(cx, cz, w, d, h, W.rng);
  if (reg) {
    const info = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, h: baseY - 0.14 + h, cx, cz } as any;
    if (opts.name) info.name = opts.name;
    W.buildings.push(info);
  }
}

function windowsOn(W: any, cx: number, cz: number, w: number, d: number, h: number, floors: number, mat: StandardMaterial) {
  const s = W.scene;
  const lit = W.pbr && W.pbr.windowLit ? W.pbr.windowLit : mat;
  const seed = Math.abs(Math.round(cx * 3 + cz * 7));
  const y0 = 4.2;
  const step = (h - y0 - 1.4) / Math.max(1, floors);
  for (let f = 0; f < floors; f++) {
    const y = 0.14 + y0 + f * step;
    const colsX = Math.max(1, Math.floor(w / 4.2));
    for (let c = 0; c < colsX; c++) {
      const x = cx - w / 2 + ((c + 0.5) * w) / colsX;
      for (const sz of [-1, 1]) {
        const m = MeshBuilder.CreateBox('win', { width: 1.7, height: 1.5, depth: 0.12 }, s);
        m.position.set(x, y + 0.75, cz + sz * (d / 2 + 0.06));
        m.material = ((seed + f * 5 + c * 3 + (sz > 0 ? 1 : 0)) % 4 === 0) ? lit : mat;
        m.isPickable = false;
        W.detailParts.push(m);
      }
    }
    const colsZ = Math.max(1, Math.floor(d / 4.2));
    for (let c = 0; c < colsZ; c++) {
      const z = cz - d / 2 + ((c + 0.5) * d) / colsZ;
      for (const sx of [-1, 1]) {
        const m = MeshBuilder.CreateBox('win', { width: 0.12, height: 1.5, depth: 1.7 }, s);
        m.position.set(cx + sx * (w / 2 + 0.06), y + 0.75, z);
        m.material = ((seed + f * 7 + c * 3 + (sx > 0 ? 2 : 0)) % 5 === 0) ? lit : mat;
        m.isPickable = false;
        W.detailParts.push(m);
      }
    }
  }
}

function addTree(W: any, x: number, z: number, y: number, rng: any, palm = false) {
  if (palm) {
    W.palmParts(W.detailParts, x, z, y, rng.range(6.5, 9.5));
    return;
  }
  const s = W.scene;
  const trunk = MeshBuilder.CreateCylinder('treeTrunk', { diameterTop: 0.28, diameterBottom: 0.42, height: 3.2, tessellation: 8 }, s);
  trunk.position.set(x, y + 1.6, z);
  trunk.material = W.trunkMat;
  trunk.isPickable = false;
  W.detailParts.push(trunk);
  const r = rng.range(1.7, 2.6);
  const crown = MeshBuilder.CreateSphere('treeCrown', { diameter: r * 2, segments: 8 }, s);
  crown.position.set(x, y + 3.4 + r * 0.45, z);
  crown.scaling.set(1, 1.15, 1);
  crown.material = W.leafMat;
  crown.isPickable = false;
  W.detailParts.push(crown);
}

function addHouse(W: any, cx: number, cz: number, w: number, d: number, rng: any) {
  const h = rng.range(4.6, 6.2);
  addCityBox(W, cx, cz, w, d, h, W.pbr.brick, { name: 'house' });
  windowsOn(W, cx, cz, w, d, h, 1, W.pbr.window);
  const roof = new Mesh('houseRoof', W.scene, gableGeo(w + 0.7, d + 0.7, rng.range(2.4, 3.4)));
  roof.position.set(cx, 0.14 + h, cz);
  roof.material = W.roofMat;
  roof.isPickable = false;
  W.detailParts.push(roof);
  // front door and a small porch slab
  const door = MeshBuilder.CreateBox('houseDoor', { width: 1.2, height: 2.1, depth: 0.14 }, W.scene);
  door.position.set(cx, 0.14 + 1.05, cz + d / 2 + 0.07);
  door.material = W.woodMat;
  door.isPickable = false;
  W.detailParts.push(door);
  // hedge strip around the lawn
  const hedge = MeshBuilder.CreateBox('hedge', { width: w + 4, height: 0.8, depth: 0.7 }, W.scene);
  hedge.position.set(cx, 0.5, cz + d / 2 + 3.2);
  hedge.material = W.leafMat;
  hedge.isPickable = false;
  W.detailParts.push(hedge);
  addTree(W, cx + w / 2 + 2.6, cz + rng.range(-3, 3), 0.14, rng, rng.chance(0.3));
}


/* ------------------------------------------------------------------ */
/* Pass 2 city detail helpers (all parts are merged by material)       */
/* ------------------------------------------------------------------ */

const SHOP_SIGNS: [string, string][] = [
  ['CAFE', '#ffd166'],
  ['PIZZA', '#ff6b4a'],
  ['MARKET', '#45ff8e'],
  ['BOOKS', '#7db3ff'],
  ['BAR', '#ff4fa3'],
  ['BAKERY', '#ffb347'],
  ['CLEANERS', '#4de3ff'],
  ['RECORDS', '#b388ff'],
];

const shopSignMats = new Map<string, StandardMaterial>();
function shopSignMat(W: any, text: string, color: string): StandardMaterial {
  const key = text + '|' + color;
  let mat = shopSignMats.get(key);
  if (mat) return mat;
  const s = W.scene;
  const tex = createShopSignTexture(s, text, color);
  mat = new StandardMaterial('shopSign_' + text, s);
  mat.emissiveTexture = tex as any;
  mat.diffuseColor = new Color3(0, 0, 0);
  mat.specularColor = new Color3(0, 0, 0);
  mat.emissiveColor = new Color3(1.15, 1.15, 1.15);
  mat.useAlphaFromDiffuseTexture = false;
  mat.useEmissiveAsIllumination = true;
  mat.disableLighting = true;
  mat.backFaceCulling = false;
  shopSignMats.set(key, mat);
  return mat;
}

/** Flat shop sign pushed into the merged detail mesh (one draw call per unique sign texture). */
function addShopSign(W: any, cx: number, cz: number, w: number, d: number, side: 'north' | 'south' | 'west' | 'east', text: string, color: string, y: number, maxW: number) {
  const mat = shopSignMat(W, text, color);
  const texW = 64 * text.length + 160;
  const texH = 176;
  const pw = Math.min(maxW, text.length * 0.62 + 1.9);
  const ph = Math.min(1.6, pw * (texH / texW));
  const plane = MeshBuilder.CreatePlane('shopSign', { width: pw, height: ph }, W.scene);
  // the whole scene is mirrored on X, so mirror the plane back to keep the letters readable
  plane.scaling.x = -1;
  plane.material = mat;
  plane.isPickable = false;
  const yPos = y + ph / 2;
  const lip = 0.95;
  if (side === 'north') {
    plane.position.set(cx, yPos, cz - d / 2 - lip);
  } else if (side === 'south') {
    plane.position.set(cx, yPos, cz + d / 2 + lip);
    plane.rotation.y = Math.PI;
  } else if (side === 'west') {
    plane.position.set(cx - w / 2 - lip, yPos, cz);
    plane.rotation.y = -Math.PI / 2;
  } else {
    plane.position.set(cx + w / 2 + lip, yPos, cz);
    plane.rotation.y = Math.PI / 2;
  }
  W.detailParts.push(plane);
}

/** Street clutter along the city grid sidewalks plus manhole covers on the roadway. */
function addStreetClutter(W: any) {
  const s = W.scene;
  const pbr = W.pbr;
  const rng = W.rng;
  const parts = W.detailParts;
  const Y = 0.14;
  if (!W.streetColliders) W.streetColliders = [];
  const col = (x: number, z: number, r: number) => {
    W.streetColliders.push({ x, z, r });
  };
  const add = (_name: string, m: any, x: number, y: number, z: number, mat: any) => {
    m.position.set(x, y, z);
    m.material = mat;
    m.isPickable = false;
    parts.push(m);
    return m;
  };
  const bin = (x: number, z: number) => {
    add('clBinBody', MeshBuilder.CreateCylinder('clBin', { diameter: 0.58, height: 0.92, tessellation: 10 }, s), x, Y + 0.46, z, pbr.containers[2]);
    add('clBinLid', MeshBuilder.CreateCylinder('clBinLid', { diameterTop: 0.5, diameterBottom: 0.66, height: 0.14, tessellation: 10 }, s), x, Y + 0.98, z, W.metalMat);
    col(x, z, 0.42);
  };
  const hydrant = (x: number, z: number) => {
    add('clHydrant', MeshBuilder.CreateCylinder('clHyd', { diameter: 0.3, height: 0.72, tessellation: 8 }, s), x, Y + 0.36, z, W.matsRed);
    add('clHydCap', MeshBuilder.CreateCylinder('clHydCap', { diameterTop: 0.16, diameterBottom: 0.34, height: 0.2, tessellation: 8 }, s), x, Y + 0.8, z, W.matsRed);
    add('clHydArm', MeshBuilder.CreateBox('clHydArm', { width: 0.62, height: 0.15, depth: 0.16 }, s), x, Y + 0.52, z, W.matsRed);
    col(x, z, 0.3);
  };
  const bollard = (x: number, z: number, alongX: boolean) => {
    for (let i = -1; i <= 1; i++) {
      const bx = x + (alongX ? i * 1.3 : 0);
      const bz = z + (alongX ? 0 : i * 1.3);
      add('clBollard', MeshBuilder.CreateCylinder('clBol', { diameterTop: 0.16, diameterBottom: 0.22, height: 0.82, tessellation: 8 }, s), bx, Y + 0.41, bz, W.metalMat);
      col(bx, bz, 0.18);
    }
  };
  const bench = (x: number, z: number, alongX: boolean) => {
    add('clBenchSeat', MeshBuilder.CreateBox('clSeat', { width: alongX ? 1.9 : 0.62, height: 0.1, depth: alongX ? 0.62 : 1.9 }, s), x, Y + 0.48, z, W.woodMat);
    add('clBenchBack', MeshBuilder.CreateBox('clBack', { width: alongX ? 1.9 : 0.12, height: 0.52, depth: alongX ? 0.12 : 1.9 }, s), x + (alongX ? 0 : 0.3), Y + 0.82, z + (alongX ? 0.3 : 0), W.woodMat);
    add('clBenchLegA', MeshBuilder.CreateBox('clLeg', { width: alongX ? 0.12 : 0.56, height: 0.44, depth: alongX ? 0.56 : 0.12 }, s), x + (alongX ? 0.65 : 0), Y + 0.22, z + (alongX ? 0 : 0.65), W.metalMat);
    add('clBenchLegB', MeshBuilder.CreateBox('clLeg', { width: alongX ? 0.12 : 0.56, height: 0.44, depth: alongX ? 0.56 : 0.12 }, s), x - (alongX ? 0.65 : 0), Y + 0.22, z - (alongX ? 0 : 0.65), W.metalMat);
    col(x, z, alongX ? 1.0 : 0.55);
  };
  const planter = (x: number, z: number) => {
    add('clPlanter', MeshBuilder.CreateBox('clPlanter', { width: 1.5, height: 0.62, depth: 1.5 }, s), x, Y + 0.31, z, pbr.concrete);
    add('clPlanterBush', MeshBuilder.CreateBox('clBush', { width: 1.28, height: 0.55, depth: 1.28 }, s), x, Y + 0.86, z, W.leafMat);
    // small street tree growing out of the planter
    add('clPlanterTrunk', MeshBuilder.CreateCylinder('clPTree', { diameterTop: 0.16, diameterBottom: 0.26, height: 2.9, tessellation: 8 }, s), x, Y + 2.4, z, W.trunkMat);
    add('clPlanterCrownA', MeshBuilder.CreateSphere('clPCrownA', { diameter: 2.5, segments: 8 }, s), x, Y + 4.5, z, W.leafMat);
    add('clPlanterCrownB', MeshBuilder.CreateSphere('clPCrownB', { diameter: 1.7, segments: 8 }, s), x + 0.55, Y + 4.0, z - 0.35, W.leafMat);
    col(x, z, 0.9);
  };
  const roadSign = (x: number, z: number, alongX: boolean, green: boolean) => {
    add('clSignPole', MeshBuilder.CreateCylinder('clSignPole', { diameter: 0.13, height: 3.1, tessellation: 6 }, s), x, Y + 1.55, z, W.metalMat);
    add('clSignPlate', MeshBuilder.CreateBox('clSignPlate', { width: alongX ? 0.14 : 1.5, height: 0.55, depth: alongX ? 1.5 : 0.14 }, s), x, Y + 2.85, z, green ? pbr.signGreen : pbr.laneWhite);
    col(x, z, 0.22);
  };
  const busStop = (x: number, z: number, alongX: boolean) => {
    const w = alongX ? 5.4 : 2.2;
    const d = alongX ? 2.2 : 5.4;
    add('clStopRoof', MeshBuilder.CreateBox('clStopRoof', { width: w, height: 0.14, depth: d }, s), x, Y + 2.62, z, W.metalMat);
    const bw = alongX ? 5.2 : 0.1;
    const bd = alongX ? 0.1 : 5.2;
    add('clStopBack', MeshBuilder.CreateBox('clStopBack', { width: bw, height: 1.9, depth: bd }, s), x + (alongX ? 0 : 1.0), Y + 1.42, z + (alongX ? 1.0 : 0), pbr.glass);
    for (const k of [-1, 1]) {
      add('clStopPost', MeshBuilder.CreateBox('clStopPost', { width: 0.12, height: 2.55, depth: 0.12 }, s), x + (alongX ? k * 2.5 : 1.0), Y + 1.28, z + (alongX ? 1.0 : k * 2.5), W.metalMat);
    }
    add('clStopSeat', MeshBuilder.CreateBox('clStopSeat', { width: alongX ? 3.2 : 0.5, height: 0.1, depth: alongX ? 0.5 : 3.2 }, s), x, Y + 0.5, z + (alongX ? 0.6 : 0), W.woodMat);
    add('clStopAd', MeshBuilder.CreateBox('clStopAd', { width: alongX ? 0.9 : 0.14, height: 1.6, depth: alongX ? 0.14 : 0.9 }, s), x - (alongX ? 2.4 : 0), Y + 1.35, z - (alongX ? 0 : 2.4), W.matsYellow);
    col(x, z + (alongX ? 0.9 : 0), 0.35);
    col(x + (alongX ? -2.4 : 1.0), z + (alongX ? 1.0 : -2.4), 0.35);
  };
  const lamp = (x: number, z: number, dx: number, dz: number) => {
    add('clLampPole', MeshBuilder.CreateCylinder('clLampPole', { diameter: 0.2, height: 7.4, tessellation: 6 }, s), x, Y + 3.7, z, W.metalMat);
    add('clLampArm', MeshBuilder.CreateBox('clLampArm', { width: dx ? 2.2 : 0.16, height: 0.16, depth: dz ? 2.2 : 0.16 }, s), x - dx * 1.0, Y + 7.35, z - dz * 1.0, W.metalMat);
    add('clLampHead', MeshBuilder.CreateBox('clLampHead', { width: dx ? 1.0 : 0.42, height: 0.16, depth: dz ? 1.0 : 0.42 }, s), x - dx * 1.9, Y + 7.22, z - dz * 1.9, W.lampMat);
    col(x, z, 0.26);
  };
  const manhole = (x: number, z: number) => {
    add('clManhole', MeshBuilder.CreateCylinder('clManhole', { diameter: 0.95, height: 0.035, tessellation: 12 }, s), x, 0.055, z, W.metalMat);
  };

  const off = 10.2; // 2.2 m onto the sidewalk from the road edge
  for (let k = 0; k < N + 1; k++) {
    const c = k * P - HALF;
    for (let j = 0; j < N; j++) {
      const a = j * P - HALF + 12;
      const b = a + P - 24;
      // road running along Z at x = c (both sidewalks)
      for (const side of [-1, 1]) {
        const sx = c + side * off;
        if (Math.abs(sx) > HALF - 4) continue;
        for (let i = 0; i < 5; i++) {
          const z = a + ((i + 0.5) * (b - a)) / 5;
          const kind = (k * 3 + j * 5 + i * 2 + (side > 0 ? 1 : 0)) % 10;
          if (kind === 0) bin(sx, z);
          else if (kind === 1) hydrant(sx + side * 0.3, z);
          else if (kind === 2) bench(sx + side * 0.35, z, false);
          else if (kind === 3) planter(sx + side * 0.5, z);
          else if (kind === 6) lamp(sx + side * 0.2, z, side, 0);
          else if (kind === 7) roadSign(sx, z, false, i % 2 === 0);
          else if (kind === 8 && i === 2) busStop(sx + side * 0.3, z, false);
          else if (kind === 9) bollard(sx + side * 0.2, z - 2.2, false);
          if ((k + j + i) % 4 === 0) manhole(c + (i % 2 ? 3.6 : -3.6), z + 2);
        }
      }
      // road running along X at z = c (both sidewalks)
      for (const side of [-1, 1]) {
        const sz = c + side * off;
        if (Math.abs(sz) > HALF - 4) continue;
        for (let i = 0; i < 5; i++) {
          const x = a + ((i + 0.5) * (b - a)) / 5;
          const kind = (k * 7 + j * 3 + i * 4 + (side > 0 ? 2 : 0)) % 10;
          if (kind === 0) bin(x, sz);
          else if (kind === 1) hydrant(x, sz + side * 0.3);
          else if (kind === 2) bench(x, sz + side * 0.35, true);
          else if (kind === 3) planter(x, sz + side * 0.5);
          else if (kind === 6) lamp(x, sz + side * 0.2, 0, side);
          else if (kind === 7) roadSign(x, sz, true, i % 2 === 0);
          else if (kind === 8 && i === 2) busStop(x, sz + side * 0.3, true);
          else if (kind === 9) bollard(x - 2.2, sz + side * 0.2, true);
          if ((k + j + i) % 4 === 1) manhole(x + 3, c + (i % 2 ? 3.4 : -3.4));
        }
      }
    }
  }
  void rng;
}

export const CityDesign = {
  pbr: null as any,

  initCityAssets(this: any, _quality: 'high' | 'low') {
    const s = this.scene;
    // real CSS/CC0 PBR textures on the street surface materials
    const road = textureVariant('asphalt', 4, 4);
    if (road) {
      for (const m of [this.asphaltMat, this.junctionMat]) {
        m.diffuseTexture = asGameTexture(road.map);
        m.normalTexture = asGameTexture(road.normalMap);
        m.roughnessTexture = asGameTexture(road.roughnessMap);
        m.diffuseColor = new Color3(0.56, 0.57, 0.62);
        m.normalScale = 0.8;
        m.metalnessFactor = 0.02;
        m.specularPower = 64;
      }
    }
    const pave = textureVariant('pavement', 1, 1);
    if (pave) {
      this.sidewalkMat.diffuseTexture = asGameTexture(pave.map);
      this.sidewalkMat.normalTexture = asGameTexture(pave.normalMap);
      this.sidewalkMat.roughnessTexture = asGameTexture(pave.roughnessMap);
      this.sidewalkMat.diffuseColor = new Color3(0.74, 0.73, 0.72);
      this.sidewalkMat.normalScale = 0.7;
      this.sidewalkMat.specularPower = 44;
    }
    const conc = textureVariant('concrete', 160, 160);
    if (conc) {
      this.groundMat.diffuseTexture = asGameTexture(conc.map);
      this.groundMat.normalTexture = asGameTexture(conc.normalMap);
      this.groundMat.roughnessTexture = asGameTexture(conc.roughnessMap);
      this.groundMat.diffuseColor = new Color3(0.42, 0.44, 0.48);
      this.groundMat.specularPower = 40;
    }
    const brick = pbr(this, 'cityBrick', 'brick', 4, new Color3(0.92, 0.86, 0.82), 30);
    const concrete = pbr(this, 'cityConcrete', 'concrete', 3, new Color3(0.78, 0.79, 0.82), 34);
    const warehouse = pbr(this, 'cityWarehouse', 'concrete', 5, new Color3(0.62, 0.66, 0.7), 28, 0.2);
    warehouse.emissiveColor = new Color3(0.05, 0.055, 0.065);
    // glass tower: dark blue PBR glass with strong sky reflection (no CC0 tile was available)
    const glass = new StandardMaterial('cityGlass', s);
    glass.diffuseColor = new Color3(0.1, 0.16, 0.25);
    glass.specularColor = new Color3(0.85, 0.93, 1);
    glass.specularPower = 260;
    glass.alpha = 1;
    glass.backFaceCulling = true;
    glass.emissiveColor = new Color3(0.035, 0.06, 0.11);
    const windowMat = new StandardMaterial('cityWindow', s);
    windowMat.diffuseColor = new Color3(0.13, 0.2, 0.3);
    windowMat.specularColor = new Color3(0.75, 0.85, 1);
    windowMat.specularPower = 180;
    windowMat.emissiveColor = new Color3(0.045, 0.065, 0.095);
    const windowLit = new StandardMaterial('cityWindowLit', s);
    windowLit.diffuseColor = new Color3(0.95, 0.72, 0.38);
    windowLit.emissiveColor = new Color3(0.62, 0.42, 0.18);
    windowLit.specularColor = new Color3(0.4, 0.4, 0.4);
    const grass = new StandardMaterial('cityGrass', s);
    grass.diffuseColor = new Color3(0.055, 0.14, 0.075);
    grass.specularColor = new Color3(0.015, 0.03, 0.02);
    grass.specularPower = 12;
    const containers: StandardMaterial[] = [];
    for (const hex of ['#8b2b22', '#1d4b7a', '#2c6b3a', '#b56a1c', '#6b6f78', '#7a3a63']) {
      const m = new StandardMaterial('container_' + hex, s);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.2, 0.2, 0.22);
      m.specularPower = 40;
      containers.push(m);
    }
    const laneWhite = new StandardMaterial('laneWhite', s);
    laneWhite.diffuseColor = new Color3(0.82, 0.82, 0.78);
    laneWhite.specularColor = new Color3(0.1, 0.1, 0.1);
    const laneYellow = new StandardMaterial('laneYellow', s);
    laneYellow.diffuseColor = new Color3(0.86, 0.66, 0.12);
    const signGreen = new StandardMaterial('hwSign', s);
    signGreen.diffuseColor = new Color3(0.05, 0.32, 0.2);
    signGreen.emissiveColor = new Color3(0.02, 0.12, 0.08);
    this.pbr = { brick, concrete, glass, warehouse, window: windowMat, windowLit, grass, containers, laneWhite, laneYellow, signGreen };
    this.cityWindows = { window: windowMat, windowLit };
    for (const m of [glass, windowMat]) this.reflectiveMats.push(m);
  },

  districtOfBlock(bx: number, bz: number): string {
    const down = (bx === 2 || bx === 3) && (bz === 2 || bz === 3);
    if (down) return 'downtown';
    if (bz === 1 && bx >= 1 && bx <= 4) return 'highstreet';
    if ((bx === 0 || bx === 1) && bz >= 3) return 'suburbs';
    if (bx >= 4 && bz >= 4) return 'docks';
    if (bx === 2 && bz === 4) return 'park';
    return 'midtown';
  },

  districtName(this: any, x: number, z: number): string {
    const bx = clamp(Math.floor((x + HALF) / P), 0, N - 1);
    const bz = clamp(Math.floor((z + HALF) / P), 0, N - 1);
    const d = this.districtOfBlock(bx, bz);
    return d === 'downtown' ? 'Downtown' : d === 'highstreet' ? 'High Street' : d === 'suburbs' ? 'Palm Suburbs' : d === 'docks' ? 'Harbor Docks' : d === 'park' ? 'Central Park' : 'Midtown';
  },

  buildDistrictBlock(this: any, district: string, bx: number, bz: number, x0: number, z0: number): boolean {
    const W = this;
    const rng = W.rng;
    const base = 15;
    const bx0 = x0 + base;
    const bz0 = z0 + base;
    const size = 104 - 6 - 6; // 92 usable
    const pbr = W.pbr;
    if (!pbr) return false;
    if (district === 'downtown') {
      if (bx === 3 && bz === 3) {
        // keep the Hotel Sunset landmark and the open spawn corner
        W.addBuilding(bx0 + 20, bz0 + 20, 40, 40, 52, 1, 'hotel');
        W.addBladeSign(bx0 + 20, bz0 + 20, 40, 40, 52, 'SUNSET', '#ff4fa3', 'west');
        W.addBladeSign(bx0 + 20, bz0 + 20, 40, 40, 52, 'HOTEL', '#39d9ff', 'north');
        this.addTower(bx0 + 68, bz0 + 24, 40, 40, rng.range(120, 165));
        this.addTower(bx0 + 24, bz0 + 68, 42, 42, rng.range(95, 140));
        this.addTower(bx0 + 70, bz0 + 70, 36, 36, rng.range(85, 125));
        return true;
      }
      const spots: [number, number][] = [[bx0 + 28, bz0 + 26], [bx0 + 66, bz0 + 28], [bx0 + 26, bz0 + 68], [bx0 + 68, bz0 + 68]];
      const n = rng.chance(0.55) ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const [tx, tz] = spots[i];
        const tw = rng.range(34, 44);
        this.addTower(tx, tz, tw, tw, rng.range(85, 165));
      }
      // low street-level podium shop on the spare quadrant
      if (n === 3) {
        const [tx, tz] = spots[3];
        addCityBox(W, tx, tz, 46, 44, rng.range(14, 22), pbr.concrete, { detail: true, sign: true });
      }
      return true;
    }
    if (district === 'highstreet') {
      // two rows of narrow shops facing the High Street lane, with signs and awnings
      let signIdx = (bx * 3 + bz * 5) % SHOP_SIGNS.length;
      for (let row = 0; row < 2; row++) {
        let x = bx0;
        const zc = row === 0 ? bz0 + 12 : bz0 + 74;
        const depth = 26;
        const face: 'north' | 'south' = row === 0 ? 'south' : 'north';
        const frontZ = row === 0 ? zc + depth / 2 : zc - depth / 2;
        const faceDir = row === 0 ? 1 : -1;
        while (x < bx0 + size - 8) {
          let w = rng.range(15, 24);
          if (x + w > bx0 + size) w = bx0 + size - x;
          if (w < 9) break;
          const h = row === 0 ? rng.range(10, 20) : rng.range(12, 28);
          const mats = [pbr.brick, pbr.concrete, pbr.brick];
          const sw = w - 0.8;
          const cx = x + w / 2;
          addCityBox(W, cx, zc, sw, depth, h, mats[rng.int(0, 2)], { detail: true, sign: false, name: 'shop' });
          if (h > 14) windowsOn(W, cx, zc, sw, depth, h, Math.floor((h - 6) / 4), pbr.window);
          // shopfront: dark fascia, glazing and door at street level
          const fascia = MeshBuilder.CreateBox('hsFascia', { width: sw, height: 1.1, depth: 0.35 }, W.scene);
          fascia.position.set(cx, 4.0, frontZ + faceDir * 0.16);
          fascia.material = W.trimMat;
          fascia.isPickable = false;
          W.detailParts.push(fascia);
          // awning over the pavement (tilted, colour from the palette)
          const aw = MeshBuilder.CreateBox('awning', { width: sw * 0.8, height: 0.16, depth: 2.5 }, W.scene);
          aw.position.set(cx, 3.55, frontZ + faceDir * 1.35);
          aw.rotation.x = faceDir * 0.2;
          aw.material = W.awningMats[(signIdx + row) % W.awningMats.length] ?? pbr.concrete;
          aw.isPickable = false;
          W.detailParts.push(aw);
          // lit shop sign above the fascia
          const [text, color] = SHOP_SIGNS[signIdx % SHOP_SIGNS.length];
          addShopSign(W, cx, zc, sw, depth, face, text, color, 4.95, sw * 0.82);
          signIdx++;
          x += w;
        }
      }
      // asphalt lane between the two shop rows, with a yellow centre line and kerbs
      const lane = MeshBuilder.CreateBox('hsLane', { width: size, height: 0.05, depth: 14 }, W.scene);
      lane.position.set(bx0 + size / 2, 0.165, bz0 + 43);
      lane.material = W.asphaltMat;
      lane.receiveShadows = true;
      lane.isPickable = false;
      W.detailParts.push(lane);
      for (const lz of [bz0 + 36.15, bz0 + 49.85]) {
        const lk = MeshBuilder.CreateBox('hsKerb', { width: size, height: 0.16, depth: 0.3 }, W.scene);
        lk.position.set(bx0 + size / 2, 0.22, lz);
        lk.material = W.curbMat;
        lk.isPickable = false;
        W.detailParts.push(lk);
      }
      for (let dx = 3; dx < size - 2; dx += 7) {
        const dl = MeshBuilder.CreateBox('hsDash', { width: 3.2, height: 0.02, depth: 0.18 }, W.scene);
        dl.position.set(bx0 + dx, 0.2, bz0 + 43);
        dl.material = pbr.laneYellow;
        dl.isPickable = false;
        W.detailParts.push(dl);
      }
      // pavement clutter along the lane: bins, planters and benches
      for (let i = 0; i < 6; i++) {
        const px = bx0 + 8 + i * 15.5;
        const side = i % 2 === 0 ? -1 : 1;
        const pz = bz0 + 43 + side * 9.6;
        if (i % 3 === 0) {
          const pl = MeshBuilder.CreateBox('hsPlanter', { width: 1.6, height: 0.7, depth: 1.6 }, W.scene);
          pl.position.set(px, 0.5, pz);
          pl.material = pbr.concrete;
          W.detailParts.push(pl);
          const bush = MeshBuilder.CreateBox('hsBush', { width: 1.35, height: 0.55, depth: 1.35 }, W.scene);
          bush.position.set(px, 1.08, pz);
          bush.material = W.leafMat;
          W.detailParts.push(bush);
        } else if (i % 3 === 1) {
          const bn = MeshBuilder.CreateCylinder('hsBin', { diameter: 0.58, height: 0.9, tessellation: 10 }, W.scene);
          bn.position.set(px, 0.6, pz);
          bn.material = W.metalMat;
          W.detailParts.push(bn);
        } else {
          const bn = MeshBuilder.CreateBox('hsBench', { width: 1.9, height: 0.12, depth: 0.6 }, W.scene);
          bn.position.set(px, 0.6, pz);
          bn.material = W.woodMat;
          W.detailParts.push(bn);
        }
      }
      return true;
    }
    if (district === 'suburbs') {
      // four detached houses with gardens and trees per block
      const q: [number, number][] = [[bx0 + 22, bz0 + 22], [bx0 + 70, bz0 + 22], [bx0 + 22, bz0 + 70], [bx0 + 70, bz0 + 70]];
      for (const [hx, hz] of q) {
        const w = rng.range(12, 16);
        const d = rng.range(10, 14);
        addHouse(W, hx, hz, w, d, rng);
      }
      // small green lawn strips on the street edge
      for (let k = 0; k < 5; k++) addTree(W, bx0 + rng.range(4, size - 4), bz0 + rng.range(4, size - 4), 0.14, rng, rng.chance(0.25));
      return true;
    }
    if (district === 'docks') {
      // warehouses, stacked containers, oil tanks and a gantry crane
      const wh = rng.range(14, 20);
      addCityBox(W, bx0 + 26, bz0 + 24, 44, 34, wh, pbr.warehouse, { name: 'warehouse', detail: false });
      addCityBox(W, bx0 + 72, bz0 + 28, 30, 30, rng.range(10, 15), pbr.warehouse, { name: 'warehouse' });
      for (let i = 0; i < 3; i++) {
        const tank = MeshBuilder.CreateCylinder('oilTank', { diameter: 9, height: 9, tessellation: 16 }, W.scene);
        tank.position.set(bx0 + 16 + i * 13, 4.64, bz0 + 66);
        tank.material = pbr.concrete;
        tank.isPickable = false;
        W.detailParts.push(tank);
        W.buildings.push({ minX: bx0 + 16 + i * 13 - 4.5, maxX: bx0 + 16 + i * 13 + 4.5, minZ: bz0 + 61.5, maxZ: bz0 + 70.5, h: 9, cx: bx0 + 16 + i * 13, cz: bz0 + 66 });
      }
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const stack = rng.int(1, 3);
          for (let k = 0; k < stack; k++) {
            const c = MeshBuilder.CreateBox('container', { width: 6.1, height: 2.6, depth: 2.5 }, W.scene);
            const cxp = bx0 + 56 + row * 7.2;
            const czp = bz0 + 56 + col * 4.2;
            c.position.set(cxp, 0.14 + 1.3 + k * 2.65, czp);
            c.material = pbr.containers[rng.int(0, pbr.containers.length - 1)];
            c.isPickable = false;
            c.rotation.y = Math.PI / 2;
            W.detailParts.push(c);
            W.buildings.push({ minX: cxp - 1.4, maxX: cxp + 1.4, minZ: czp - 3.1, maxZ: czp + 3.1, h: 2.6 + k * 2.65, cx: cxp, cz: czp });
          }
        }
      }
      // container row facing the street
      for (let col = 0; col < 4; col++) {
        const stack = rng.int(1, 2);
        for (let k = 0; k < stack; k++) {
          const c = MeshBuilder.CreateBox('container', { width: 6.1, height: 2.6, depth: 2.5 }, W.scene);
          const cxp = bx0 + 14;
          const czp = bz0 + 47 + col * 4.2;
          c.position.set(cxp, 0.14 + 1.3 + k * 2.65, czp);
          c.material = pbr.containers[rng.int(0, pbr.containers.length - 1)];
          c.isPickable = false;
          c.rotation.y = Math.PI / 2;
          W.detailParts.push(c);
          W.buildings.push({ minX: cxp - 1.4, maxX: cxp + 1.4, minZ: czp - 3.1, maxZ: czp + 3.1, h: 2.6 + k * 2.65, cx: cxp, cz: czp });
        }
      }
      // gantry crane: two legs, a cross beam and a hoist line
      const cy = 15;
      const cxr = bx0 + 52;
      const czr = bz0 + 16;
      for (const sx of [-1, 1]) {
        const leg = MeshBuilder.CreateBox('craneLeg', { width: 1.2, height: cy, depth: 1.2 }, W.scene);
        leg.position.set(cxr + sx * 13, 0.14 + cy / 2, czr);
        leg.material = W.metalMat;
        W.detailParts.push(leg);
      }
      const beam = MeshBuilder.CreateBox('craneBeam', { width: 32, height: 1.4, depth: 1.6 }, W.scene);
      beam.position.set(cxr, 0.14 + cy + 0.4, czr);
      beam.material = pbr.laneYellow;
      W.detailParts.push(beam);
      const hoist = MeshBuilder.CreateBox('craneHoist', { width: 0.5, height: 5, depth: 0.5 }, W.scene);
      hoist.position.set(cxr + 3, 0.14 + cy - 2.2, czr);
      hoist.material = W.metalMat;
      W.detailParts.push(hoist);
      return true;
    }
    if (district === 'park') {
      this.buildCityPark(x0 + P / 2, z0 + P / 2);
      return true;
    }
    // midtown: brick and concrete mid-rise blocks
    const h1 = rng.range(18, 48);
    addCityBox(W, bx0 + 28, bz0 + 28, 46, 46, h1, rng.chance(0.5) ? pbr.brick : pbr.concrete, { detail: true, sign: true });
    windowsOn(W, bx0 + 28, bz0 + 28, 46, 46, h1, Math.max(1, Math.floor((h1 - 5) / 4.5)), pbr.window);
    const h2 = rng.range(14, 42);
    addCityBox(W, bx0 + 70, bz0 + 66, 42, 42, h2, rng.chance(0.5) ? pbr.concrete : pbr.glass, { detail: h2 < 30, sign: h2 < 30 });
    if (h2 >= 30) windowsOn(W, bx0 + 70, bz0 + 66, 42, 42, h2, Math.floor((h2 - 5) / 4.5), pbr.window);
    return true;
  },

  addTower(this: any, cx: number, cz: number, w: number, d: number, h: number) {
    const W = this;
    const s = W.scene;
    const pbr = W.pbr;
    const parts = W.detailParts;
    const h1 = Math.min(30, h * 0.22);
    const h2 = h * 0.44;
    const h3 = Math.max(8, h - h1 - h2 - 6);
    const yP = 0.14;
    const box = (mat: any, bw: number, bh: number, bd: number, x: number, y: number, z: number) => {
      const m = MeshBuilder.CreateBox('twPart', { width: bw, height: bh, depth: bd }, s);
      m.position.set(x, y, z);
      m.material = mat;
      m.isPickable = false;
      parts.push(m);
    };
    // concrete podium (collision footprint) with a glazed shopfront band and pier mullions
    addCityBox(W, cx, cz, w, d, h1, pbr.concrete, { name: 'tower' });
    const glassBandH = Math.min(4.4, h1 - 2.4);
    if (glassBandH > 1.5) {
      const gy = yP + 1.15 + glassBandH / 2;
      box(pbr.glass, w * 0.86, glassBandH, 0.18, cx, gy, cz + d / 2 + 0.1);
      box(pbr.glass, w * 0.86, glassBandH, 0.18, cx, gy, cz - d / 2 - 0.1);
      box(pbr.glass, 0.18, glassBandH, d * 0.86, cx + w / 2 + 0.1, gy, cz);
      box(pbr.glass, 0.18, glassBandH, d * 0.86, cx - w / 2 - 0.1, gy, cz);
      const piers = Math.max(3, Math.round(w / 5.5));
      for (let i = 0; i <= piers; i++) {
        const t = -w * 0.43 + (i * w * 0.86) / piers;
        for (const sz of [-1, 1]) box(W.metalMat, 0.45, glassBandH + 0.5, 0.34, cx + t, gy, cz + sz * (d / 2 + 0.16));
        const tz = -d * 0.43 + (i * d * 0.86) / piers;
        for (const sx of [-1, 1]) box(W.metalMat, 0.34, glassBandH + 0.5, 0.45, cx + sx * (w / 2 + 0.16), gy, cz + tz);
      }
      box(W.metalMat, w + 1.4, 0.35, d + 1.4, cx, yP + 1.15 + glassBandH + 0.3, cz);
    }

    // glass shaft (set back) with floor bands, mullions and lit interior panels
    const sw = w * 0.82;
    const sd = d * 0.82;
    addCityBox(W, cx, cz, sw, sd, h2, pbr.glass, { baseY: yP + h1, register: false });
    const floorH = 3.7 + ((Math.round(cx * 7 + cz * 3) & 3) * 0.35);
    const floors = Math.max(3, Math.floor(h2 / floorH));
    const seed = Math.abs(Math.round(cx * 13 + cz * 7 + h));
    const mullX = Math.max(3, Math.round(sw / 4.6));
    for (let i = 0; i <= mullX; i++) {
      const t = -sw / 2 + (i * sw) / mullX;
      for (const szn of [-1, 1]) box(W.metalMat, 0.36, h2, 0.28, cx + t, yP + h1 + h2 / 2, cz + szn * (sd / 2 + 0.12));
    }
    const mullZ = Math.max(3, Math.round(sd / 4.6));
    for (let i = 0; i <= mullZ; i++) {
      const t = -sd / 2 + (i * sd) / mullZ;
      for (const sxn of [-1, 1]) box(W.metalMat, 0.28, h2, 0.36, cx + sxn * (sw / 2 + 0.12), yP + h1 + h2 / 2, cz + t);
    }
    for (let f = 0; f < floors; f++) {
      const yb = yP + h1 + f * floorH;
      const bandMat = f % 4 === 3 ? W.metalMat : pbr.concrete;
      box(bandMat, sw + 0.55, 0.5, sd + 0.55, cx, yb + 0.25, cz);
      box(W.metalMat, sw + 0.62, 0.14, sd + 0.62, cx, yb + 0.56, cz);
      const panelH = Math.min(2.5, floorH - 0.95);
      if (panelH < 1.1) continue;
      for (let i = 0; i < mullX; i++) {
        const t = -sw / 2 + ((i + 0.5) * sw) / mullX;
        for (const szn of [-1, 1]) {
          const lit = (seed + f * 5 + i * 3 + (szn > 0 ? 2 : 0)) % 9 === 0;
          box(lit ? pbr.windowLit : pbr.window, (sw / mullX) * 0.72, panelH, 0.1, cx + t, yb + 0.62 + panelH / 2, cz + szn * (sd / 2 + 0.06));
        }
      }
      for (let i = 0; i < mullZ; i++) {
        const t = -sd / 2 + ((i + 0.5) * sd) / mullZ;
        for (const sxn of [-1, 1]) {
          const lit = (seed + f * 7 + i * 3 + (sxn > 0 ? 3 : 1)) % 10 === 0;
          box(lit ? pbr.windowLit : pbr.window, 0.1, panelH, (sd / mullZ) * 0.72, cx + sxn * (sw / 2 + 0.06), yb + 0.62 + panelH / 2, cz + t);
        }
      }
    }

    // upper tier + crown: tighter inset, corner fins, lit corner windows
    const uw = w * 0.58;
    const ud = d * 0.58;
    const yU = yP + h1 + h2;
    addCityBox(W, cx, cz, uw, ud, h3, pbr.glass, { baseY: yU, register: false });
    const uFloors = Math.max(2, Math.floor(h3 / floorH));
    for (let f = 1; f <= uFloors; f++) {
      const y = yU + (h3 * f) / (uFloors + 0.3);
      box(f % 3 === 0 ? W.metalMat : pbr.concrete, uw + 0.4, 0.42, ud + 0.4, cx, y, cz);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(W.metalMat, 0.5, h3, 0.5, cx + sx * (uw / 2 + 0.1), yU + h3 / 2, cz + sz * (ud / 2 + 0.1));
      }
    }
    for (let f = 0; f < uFloors; f++) {
      const y = yU + ((f + 0.5) * h3) / (uFloors + 0.3);
      for (const szn of [-1, 1]) {
        const lit = (seed + f * 11 + 3) % 5 === 0;
        box(lit ? pbr.windowLit : pbr.window, uw * 0.5, Math.min(2.3, h3 / uFloors - 1), 0.1, cx, y, cz + szn * (ud / 2 + 0.06));
      }
    }
    const crown = MeshBuilder.CreateBox('towerCrown', { width: uw + 1.2, height: 1.2, depth: ud + 1.2 }, s);
    crown.position.set(cx, yU + h3 + 0.6, cz);
    crown.material = W.metalMat;
    parts.push(crown);
    const spire = MeshBuilder.CreateCylinder('spire', { diameterTop: 0.12, diameterBottom: 0.5, height: 12, tessellation: 6 }, s);
    spire.position.set(cx, yU + h3 + 7, cz);
    spire.material = W.metalMat;
    parts.push(spire);
    const beacon = MeshBuilder.CreateSphere('beacon', { diameter: 0.8, segments: 6 }, s);
    beacon.position.set(cx, yP + h + 13, cz);
    beacon.material = W.matsRed;
    parts.push(beacon);
  },

  buildCityPark(this: any, cx: number, cz: number) {
    const W = this;
    const s = W.scene;
    const rng = W.rng;
    const pbr = W.pbr;
    // lawn instead of bare paving
    const lawn = MeshBuilder.CreateBox('parkLawn', { width: 92, height: 0.16, depth: 92 }, s);
    lawn.position.set(cx, 0.22, cz);
    lawn.material = pbr.grass;
    lawn.receiveShadows = true;
    lawn.isPickable = false;
    W.detailParts.push(lawn);
    // cross paths
    for (const [w, d] of [[8, 92], [92, 8]] as const) {
      const path = MeshBuilder.CreateBox('parkPath', { width: w, height: 0.08, depth: d }, s);
      path.position.set(cx, 0.31, cz);
      path.material = W.sidewalkMat;
      path.isPickable = false;
      W.detailParts.push(path);
    }
    // pond with stone rim
    const rim = MeshBuilder.CreateTorus('pondRim', { diameter: 20, thickness: 1.2, tessellation: 24 }, s);
    rim.position.set(cx + 22, 0.42, cz + 20);
    rim.material = W.sidewalkMat;
    rim.isPickable = false;
    W.detailParts.push(rim);
    const pond = MeshBuilder.CreateCylinder('pond', { diameter: 19, height: 0.12, tessellation: 24 }, s);
    pond.position.set(cx + 22, 0.38, cz + 20);
    pond.material = W.waterMat;
    pond.isPickable = false;
    W.detailParts.push(pond);
    // fountain in the centre
    const ring = MeshBuilder.CreateTorus('fountain', { diameter: 9, thickness: 0.9, tessellation: 20 }, s);
    ring.position.set(cx, 0.75, cz);
    ring.material = W.sidewalkMat;
    ring.isPickable = false;
    W.detailParts.push(ring);
    const pool = MeshBuilder.CreateCylinder('pool', { diameter: 8, height: 0.15, tessellation: 20 }, s);
    pool.position.set(cx, 0.62, cz);
    pool.material = W.waterMat;
    pool.isPickable = false;
    W.detailParts.push(pool);
    // trees around the edge and beside the paths
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = 30 + (i % 4) * 4;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (Math.abs(x - cx) < 6 || Math.abs(z - cz) < 6) continue;
      addTree(W, x, z, 0.14, rng, i % 3 === 0);
    }
    // benches and lamps along the main path
    for (let i = -2; i <= 2; i++) {
      for (const sx of [-1, 1]) {
        const bench = MeshBuilder.CreateBox('bench', { width: 0.7, height: 0.14, depth: 2.2 }, s);
        bench.position.set(cx + sx * 5.6, 0.72, cz + i * 15);
        bench.material = W.woodMat;
        W.detailParts.push(bench);
      }
    }
    // small gazebo on the west side
    const gz = { x: cx - 26, z: cz - 24 };
    const base = MeshBuilder.CreateCylinder('gazeboBase', { diameter: 9, height: 0.4, tessellation: 8 }, s);
    base.position.set(gz.x, 0.45, gz.z);
    base.material = W.sidewalkMat;
    W.detailParts.push(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const post = MeshBuilder.CreateCylinder('gazeboPost', { diameter: 0.26, height: 3.2, tessellation: 6 }, s);
      post.position.set(gz.x + Math.cos(a) * 3.7, 2.2, gz.z + Math.sin(a) * 3.7);
      post.material = W.trimMat;
      W.detailParts.push(post);
    }
    const roof = MeshBuilder.CreateCylinder('gazeboRoof', { diameterTop: 0.2, diameterBottom: 9.6, height: 2.4, tessellation: 8 }, s);
    roof.position.set(gz.x, 4.9, gz.z);
    roof.material = W.roofMat;
    W.detailParts.push(roof);
    // low park wall (collision only on the corner posts so visitors can walk in)
    W.buildings.push({ minX: gz.x - 4.5, maxX: gz.x + 4.5, minZ: gz.z - 4.5, maxZ: gz.z + 4.5, h: 5, cx: gz.x, cz: gz.z });
  },

  buildHighway(this: any) {
    const W = this;
    const s = W.scene;
    const pbr = W.pbr;
    if (!pbr) return;
    const inner = HIGHWAY_IN;
    const outer = HIGHWAY_OUT;
    const mid = (inner + outer) / 2;
    const width = outer - inner;
    const y = 0.03;
    // embankment / causeway under the ring
    const addStrip = (name: string, x: number, z: number, w: number, d: number, mat: any, su: number, sv: number, yy = y) => {
      const m = MeshBuilder.CreateGround(name, { width: w, height: d }, s);
      m.position.set(x, yy, z);
      m.material = mat;
      m.receiveShadows = true;
      m.isPickable = false;
      W.tileGroundUV(m, su, sv);
      return m;
    };
    const len = outer * 2;
    // concrete base slab under the ring (shows as a sea wall from the side)
    for (const [x, z, w, d] of [[0, -mid, len, width], [0, mid, len, width], [-mid, 0, width, len - width * 2], [mid, 0, width, len - width * 2]] as const) {
      const base = MeshBuilder.CreateBox('hwBase', { width: w, height: 0.7, depth: d }, s);
      base.position.set(x, -0.32, z);
      base.material = pbr.concrete;
      base.isPickable = false;
      W.detailParts.push(base);
    }
    // road surface
    addStrip('hwN', 0, -mid, len, width, W.asphaltMat, len / 4, width / 4);
    addStrip('hwS', 0, mid, len, width, W.asphaltMat, len / 4, width / 4);
    addStrip('hwW', -mid, 0, width, len - width * 2, W.asphaltMat, width / 4, (len - width * 2) / 4);
    addStrip('hwE', mid, 0, width, len - width * 2, W.asphaltMat, width / 4, (len - width * 2) / 4);
    // connectors from the two main axes (x=0 and z=0) to the ring
    const conn = inner - CITY_EDGE + 2;
    addStrip('hwConnN', 0, -(CITY_EDGE + conn / 2), 16, conn, W.asphaltMat, 4, conn / 4, 0.021);
    addStrip('hwConnS', 0, CITY_EDGE + conn / 2, 16, conn, W.asphaltMat, 4, conn / 4, 0.021);
    addStrip('hwConnW', -(CITY_EDGE + conn / 2), 0, conn, 16, W.asphaltMat, conn / 4, 4, 0.021);
    addStrip('hwConnE', CITY_EDGE + conn / 2, 0, conn, 16, W.asphaltMat, conn / 4, 4, 0.021);
    // outer concrete barrier (also blocks cars at the edge)
    const bw = 0.9;
    for (const [x, z, w, d] of [[0, -(outer + bw / 2), len + bw * 2, bw], [0, outer + bw / 2, len + bw * 2, bw], [-(outer + bw / 2), 0, bw, len], [outer + bw / 2, 0, bw, len]] as const) {
      const bar = MeshBuilder.CreateBox('hwBarrier', { width: w, height: 1.0, depth: d }, s);
      bar.position.set(x, 0.62, z);
      bar.material = pbr.concrete;
      bar.isPickable = false;
      W.detailParts.push(bar);
      W.buildings.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h: 1, cx: x, cz: z });
    }
    // lane markings: dashed white lines and a yellow median line
    const yLine = 0.065;
    const dash = (x: number, z: number, alongX: boolean, mat: any) => {
      const m = MeshBuilder.CreateBox('laneDash', { width: alongX ? 3.2 : 0.18, height: 0.02, depth: alongX ? 0.18 : 3.2 }, s);
      m.position.set(x, yLine, z);
      m.material = mat;
      m.isPickable = false;
      W.detailParts.push(m);
    };
    // one-way ring: white dashed lane divider + white edge lines, no yellow median
    for (let t = -outer + 4; t <= outer - 4; t += 9) {
      dash(t, -mid, true, pbr.laneWhite);
      dash(t, mid, true, pbr.laneWhite);
      dash(-mid, t, false, pbr.laneWhite);
      dash(mid, t, false, pbr.laneWhite);
      for (const off of [-width * 0.46, width * 0.46]) {
        dash(t, -mid + off, true, pbr.laneWhite);
        dash(t, mid - off, true, pbr.laneWhite);
        dash(-mid + off, t, false, pbr.laneWhite);
        dash(mid - off, t, false, pbr.laneWhite);
      }
    }
    // connectors: yellow centre line down each ramp
    for (let d = 4; d < conn - 6; d += 8) {
      for (const sgn of [-1, 1]) {
        const p = sgn * (CITY_EDGE + d);
        dash(0, p, false, pbr.laneYellow);
        dash(p, 0, true, pbr.laneYellow);
      }
    }

    // merge / diverge tapers at the four ring junctions: flared asphalt fillets so a turning
    // car always has road under it, plus gore chevrons and lane arrows at each ramp mouth
    const yFillet = 0.035;
    for (const side of [0, 1, 2, 3] as const) {
      const jx = side === 0 ? 0 : side === 1 ? inner : side === 2 ? 0 : -inner;
      const jz = side === 0 ? -inner : side === 1 ? 0 : side === 2 ? inner : 0;
      const alongZ = side === 0 || side === 2;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const fill = MeshBuilder.CreateBox('hwFillet', { width: alongZ ? 13 : 10, height: 0.04, depth: alongZ ? 10 : 13 }, s);
          fill.position.set(jx + (alongZ ? sx * 10.5 : 0), yFillet + (sx + sz === 0 ? 0.002 : 0), jz + (alongZ ? 0 : sz * 10.5));
          fill.rotation.y = alongZ ? sx * 0.62 : -sz * 0.62;
          fill.material = W.asphaltMat;
          fill.receiveShadows = true;
          fill.isPickable = false;
          W.detailParts.push(fill);
        }
      }
      const dir = side === 0 ? -1 : side === 1 ? 1 : side === 2 ? 1 : -1;
      for (let d = 6; d < 34; d += 6) {
        const ax = alongZ ? -LANE : jx - dir * d;
        const az = alongZ ? jz - dir * d : -LANE;
        const arrow = MeshBuilder.CreateBox('hwArrow', { width: alongZ ? 0.34 : 2.6, height: 0.02, depth: alongZ ? 2.6 : 0.34 }, s);
        arrow.position.set(ax, 0.07, az);
        arrow.material = pbr.laneWhite;
        arrow.isPickable = false;
        W.detailParts.push(arrow);
      }
      for (let g = 0; g < 3; g++) {
        const gx = alongZ ? -LANE - 2 - g * 1.5 : jx - dir * (10 + g * 3.5);
        const gz = alongZ ? jz - dir * (10 + g * 3.5) : -LANE - 2 - g * 1.5;
        const gore = MeshBuilder.CreateBox('hwGore', { width: 0.5, height: 0.02, depth: 0.5 }, s);
        gore.position.set(gx, 0.068, gz);
        gore.rotation.y = Math.PI / 4;
        gore.material = pbr.laneYellow;
        gore.isPickable = false;
        W.detailParts.push(gore);
      }
    }

    // street lamps along the ring
    for (let t = -outer + 18; t <= outer - 18; t += 46) {
      for (const [x, z] of [[t, -outer - 2.2], [t, outer + 2.2], [-outer - 2.2, t], [outer + 2.2, t]] as const) {
        const pole = MeshBuilder.CreateCylinder('hwLamp', { diameter: 0.22, height: 9, tessellation: 6 }, s);
        pole.position.set(x, 4.5, z);
        pole.material = W.metalMat;
        W.detailParts.push(pole);
        const head = MeshBuilder.CreateBox('hwLampHead', { width: 0.5, height: 0.16, depth: 1.6 }, s);
        head.position.set(x, 9.0, z);
        head.material = W.lampMat;
        W.detailParts.push(head);
      }
    }
    // overhead green signs at the four ramp connectors
    for (const [x, z, alongX] of [[0, -CITY_EDGE - conn / 2, false], [0, CITY_EDGE + conn / 2, false], [-CITY_EDGE - conn / 2, 0, true], [CITY_EDGE + conn / 2, 0, true]] as const) {
      const w = alongX ? 2.2 : 22;
      const d = alongX ? 22 : 2.2;
      const board = MeshBuilder.CreateBox('hwSign', { width: alongX ? 2.2 : 16, height: 2.6, depth: alongX ? 16 : 2.2 }, s);
      board.position.set(x, 9.2, z);
      board.material = pbr.signGreen;
      W.detailParts.push(board);
      void w;
      void d;
      for (const side of [-1, 1]) {
        const post = MeshBuilder.CreateCylinder('hwSignPost', { diameter: 0.4, height: 9, tessellation: 8 }, s);
        post.position.set(x + (alongX ? 0 : side * 8.5), 4.5, z + (alongX ? side * 8.5 : 0));
        post.material = W.metalMat;
        W.detailParts.push(post);
      }
    }
    // pass 3: ring road day dressing - verges, hedges, guard rails and distant blocks so the outside is not empty
    {
      const rng = W.rng;
      const o = outer;
      // grass verges outside and inside the ring
      const vw = 22;
      addStrip('ringVergeN', 0, -(o + 1 + vw / 2), len + 2 + vw * 2, vw, pbr.grass, len / 8, vw / 8, 0.012);
      addStrip('ringVergeS', 0, o + 1 + vw / 2, len + 2 + vw * 2, vw, pbr.grass, len / 8, vw / 8, 0.012);
      addStrip('ringVergeW', -(o + 1 + vw / 2), 0, vw, len + 2, pbr.grass, vw / 8, len / 8, 0.014);
      addStrip('ringVergeE', o + 1 + vw / 2, 0, vw, len + 2, pbr.grass, vw / 8, len / 8, 0.014);
      // inner verges between the city edge and the ring
      const innerW = 14;
      addStrip('ringInN', 0, -(inner - 1 - innerW / 2), len, innerW, pbr.grass, len / 8, innerW / 8, 0.011);
      addStrip('ringInS', 0, inner - 1 - innerW / 2, len, innerW, pbr.grass, len / 8, innerW / 8, 0.011);
      addStrip('ringInW', -(inner - 1 - innerW / 2), 0, innerW, len, pbr.grass, innerW / 8, len / 8, 0.013);
      addStrip('ringInE', inner - 1 - innerW / 2, 0, innerW, len, pbr.grass, innerW / 8, len / 8, 0.013);
      // clipped hedges along the outside of the barrier, with gaps at the connectors
      const hedgeAt = (x: number, z: number, w: number, d: number) => {
        const m = MeshBuilder.CreateBox('ringHedge', { width: w, height: 1.25, depth: d }, s);
        m.position.set(x, 0.72, z);
        m.material = W.leafMat;
        m.isPickable = false;
        W.detailParts.push(m);
      };
      for (let t = -o + 6; t <= o - 6; t += 12) {
        const nearConn = Math.abs(t) < 18;
        if (nearConn) continue;
        hedgeAt(t, -(o + 4.2), 8.6, 1.4);
        hedgeAt(t, o + 4.2, 8.6, 1.4);
        if (Math.abs(t) < o - 20) {
          hedgeAt(-(o + 4.2), t, 1.4, 8.6);
          hedgeAt(o + 4.2, t, 1.4, 8.6);
        }
      }
      // low metal guard rail on the inside edge of the ring road, broken at the four ramps
      const rail = (x: number, z: number, alongX: boolean, length: number) => {
        const r1 = MeshBuilder.CreateBox('ringRail', { width: alongX ? length : 0.16, height: 0.16, depth: alongX ? 0.16 : length }, s);
        r1.position.set(x, 0.62, z);
        r1.material = W.metalMat;
        W.detailParts.push(r1);
        const r2 = MeshBuilder.CreateBox('ringRailLow', { width: alongX ? length : 0.1, height: 0.1, depth: alongX ? 0.1 : length }, s);
        r2.position.set(x, 0.34, z);
        r2.material = W.metalMat;
        W.detailParts.push(r2);
        const n = Math.max(1, Math.round(length / 4));
        for (let i = 0; i <= n; i++) {
          const p0 = -length / 2 + (i * length) / n;
          const post = MeshBuilder.CreateBox('ringRailPost', { width: 0.14, height: 0.72, depth: 0.14 }, s);
          post.position.set(x + (alongX ? p0 : 0), 0.36, z + (alongX ? 0 : p0));
          post.material = W.metalMat;
          W.detailParts.push(post);
        }
      };
      for (let t = -o + 20; t <= o - 20; t += 22) {
        if (Math.abs(t) < 20) continue;
        rail(t, -(inner - 1.4), true, 19);
        rail(t, inner - 1.4, true, 19);
        if (Math.abs(t) < o - 30) {
          rail(-(inner - 1.4), t, false, 19);
          rail(inner - 1.4, t, false, 19);
        }
      }
      // distant city blocks and towers beyond the ring so the horizon reads as a city on every side
      const mats = [pbr.warehouse, pbr.concrete, pbr.brick, pbr.window, pbr.windowLit];
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2 + rng.range(-0.05, 0.05);
        const r = o + 52 + rng.range(0, 105);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (Math.abs(x) < 26 || Math.abs(z) < 26) continue; // keep the connector vistas open
        const w = rng.range(14, 34);
        const d = rng.range(14, 30);
        const h = i % 7 === 0 ? rng.range(42, 74) : rng.range(12, 34);
        const m = MeshBuilder.CreateBox('farBlock', { width: w, height: h, depth: d }, s);
        m.position.set(x, h / 2 - 0.4, z);
        m.rotation.y = rng.range(-0.25, 0.25);
        m.material = mats[i % mats.length];
        m.isPickable = false;
        W.detailParts.push(m);
        if (h > 40) {
          const cap = MeshBuilder.CreateBox('farBlockCap', { width: w * 0.6, height: 3.2, depth: d * 0.6 }, s);
          cap.position.set(x, h + 1.2, z);
          cap.material = W.metalMat;
          W.detailParts.push(cap);
        }
      }
    }
    // street clutter along the city grid sidewalks (bins, benches, hydrants, bollards, bus stops, signs, planters, manholes)
    addStreetClutter(W);
    // merge every highway + clutter part into the material batches (one draw call per material)
    (W as any).flushBuildingDetails?.();
  },
};
