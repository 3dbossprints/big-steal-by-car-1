/* Designed city districts and the outer highway loop, mixed into World (see world.ts). */
import * as THREE from 'three';
import { Color3, Mesh, MeshBuilder, StandardMaterial, Vector4 } from './needle';
import { CITY_EDGE, HIGHWAY_IN, HIGHWAY_OUT, N, P, HALF, clamp } from './constants';
import { asGameTexture, textureVariant } from './assets';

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
        m.diffuseColor = new Color3(0.86, 0.87, 0.9);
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
      this.sidewalkMat.diffuseColor = new Color3(0.84, 0.84, 0.86);
      this.sidewalkMat.normalScale = 0.7;
      this.sidewalkMat.specularPower = 44;
    }
    const conc = textureVariant('concrete', 160, 160);
    if (conc) {
      this.groundMat.diffuseTexture = asGameTexture(conc.map);
      this.groundMat.normalTexture = asGameTexture(conc.normalMap);
      this.groundMat.roughnessTexture = asGameTexture(conc.roughnessMap);
      this.groundMat.diffuseColor = new Color3(0.5, 0.52, 0.56);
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
    glass.alpha = 0.94;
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
    grass.diffuseColor = new Color3(0.12, 0.32, 0.16);
    grass.specularColor = new Color3(0.04, 0.07, 0.04);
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
      // two rows of narrow shops facing the street, with a lane gap between
      for (let row = 0; row < 2; row++) {
        let x = bx0;
        const zc = row === 0 ? bz0 + 12 : bz0 + 74;
        const depth = 26;
        while (x < bx0 + size - 8) {
          let w = rng.range(15, 24);
          if (x + w > bx0 + size) w = bx0 + size - x;
          if (w < 9) break;
          const h = row === 0 ? rng.range(10, 20) : rng.range(12, 28);
          const mats = [pbr.brick, pbr.concrete, pbr.brick];
          addCityBox(W, x + w / 2, zc, w - 0.8, depth, h, mats[rng.int(0, 2)], { detail: true, sign: rng.chance(0.8), name: 'shop' });
          if (h > 14) windowsOn(W, x + w / 2, zc, w - 0.8, depth, h, Math.floor((h - 6) / 4), pbr.window);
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
      // awnings strip along the street-side shop row
      const awnCols = ['#7d1f24', '#1f5f4a', '#1f3f7a', '#a37a26'];
      for (let i = 0; i < 6; i++) {
        const a = MeshBuilder.CreateBox('awning', { width: 7.5, height: 0.22, depth: 2.6 }, W.scene);
        a.position.set(bx0 + 8 + (i % 3) * 28, 3.6, bz0 + 12 - 13 - 1.3);
        a.rotation.x = 0.18;
        a.material = W.awningMats[i % W.awningMats.length] ?? pbr.concrete;
        a.isPickable = false;
        W.detailParts.push(a);
        void awnCols;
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
    const pbr = W.pbr;
    const h1 = Math.min(34, h * 0.26);
    const h2 = h * 0.44;
    const h3 = Math.max(8, h - h1 - h2 - 6);
    // concrete podium (collision footprint)
    addCityBox(W, cx, cz, w, d, h1, pbr.concrete, { name: 'tower' });
    // glass shaft (set back)
    addCityBox(W, cx, cz, w * 0.82, d * 0.82, h2, pbr.glass, { baseY: 0.14 + h1, register: false });
    // upper tier + crown
    addCityBox(W, cx, cz, w * 0.58, d * 0.58, h3, pbr.glass, { baseY: 0.14 + h1 + h2, register: false });
    const crown = MeshBuilder.CreateBox('towerCrown', { width: w * 0.58 + 1.2, height: 1.2, depth: d * 0.58 + 1.2 }, W.scene);
    crown.position.set(cx, 0.14 + h1 + h2 + h3 + 0.6, cz);
    crown.material = W.metalMat;
    W.detailParts.push(crown);
    const spire = MeshBuilder.CreateCylinder('spire', { diameterTop: 0.12, diameterBottom: 0.5, height: 12, tessellation: 6 }, W.scene);
    spire.position.set(cx, 0.14 + h1 + h2 + h3 + 7, cz);
    spire.material = W.metalMat;
    W.detailParts.push(spire);
    // horizontal floor bands on the glass shaft for scale
    for (let i = 1; i < 5; i++) {
      const band = MeshBuilder.CreateBox('towerBand', { width: w * 0.825, height: 0.35, depth: d * 0.825 }, W.scene);
      band.position.set(cx, 0.14 + h1 + (h2 * i) / 5, cz);
      band.material = pbr.concrete;
      W.detailParts.push(band);
    }
    // rooftop beacons
    const beacon = MeshBuilder.CreateSphere('beacon', { diameter: 0.8, segments: 6 }, W.scene);
    beacon.position.set(cx, 0.14 + h + 13, cz);
    beacon.material = W.matsRed;
    W.detailParts.push(beacon);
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
    for (let t = -outer + 4; t <= outer - 4; t += 9) {
      for (const off of [-width * 0.22, width * 0.22]) {
        dash(t, -mid + off, true, pbr.laneWhite);
        dash(t, mid - off, true, pbr.laneWhite);
        dash(-mid + off, t, false, pbr.laneWhite);
        dash(mid - off, t, false, pbr.laneWhite);
      }
      dash(t, -mid, true, pbr.laneYellow);
      dash(t, mid, true, pbr.laneYellow);
      dash(-mid, t, false, pbr.laneYellow);
      dash(mid, t, false, pbr.laneYellow);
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
  },
};
