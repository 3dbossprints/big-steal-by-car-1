import {
  Color3,
  CubeTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector4,
} from '@babylonjs/core';
import {
  BOUND,
  CITY_EDGE,
  HALF,
  N,
  NODES,
  P,
  ROAD_HALF,
  SIDEWALK,
  clamp,
  groundY,
  nodePos,
} from './constants';
import { makeRng, type Rng } from './rng';
import {
  FACADE_STYLES,
  createFacadeTextures,
  createNeonTexture,
  createRoadTextures,
  type FacadeTextures,
  type RoadTextures,
} from './textures';

export interface Box2 {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuildingInfo extends Box2 {
  h: number;
  cx: number;
  cz: number;
  name?: string;
}

export interface ParkingSpot {
  x: number;
  z: number;
  yaw: number;
}

export interface TrafficLight {
  ix: number;
  iz: number;
  ns: Mesh;
  ew: Mesh;
}

export const DISTRICTS = ['Harbor Row', 'Neon Mile', 'Palm Court', 'Coral Heights', 'Sunset Strip', 'Marina Walk'];

const NEON_SIGNS: [string, string][] = [
  ['HOTEL', '#ff4fa3'],
  ['CLUB', '#39d9ff'],
  ['PALMS', '#5cff9d'],
  ['DINER', '#ffb347'],
  ['MOTEL', '#ff5b4d'],
  ['ARCADE', '#b06bff'],
  ['SUNSET', '#ff4fa3'],
  ['AZURE', '#39d9ff'],
  ['LUX', '#ffd166'],
  ['NOVA', '#b06bff'],
  ['TIKI', '#5cff9d'],
  ['24H', '#ffb347'],
  ['HARBOR', '#39d9ff'],
  ['CORAL', '#ff7a90'],
];

function faceUVBox(w: number, h: number, d: number, cellXZ: number, cellY: number): Vector4[] {
  const rx = w / cellXZ;
  const rz = d / cellXZ;
  const ry = h / cellY;
  return [
    new Vector4(0, 0, rx, ry),
    new Vector4(0, 0, rx, ry),
    new Vector4(0, 0, rz, ry),
    new Vector4(0, 0, rz, ry),
    new Vector4(0.004, 0.004, 0.02, 0.02),
    new Vector4(0.004, 0.004, 0.02, 0.02),
  ];
}

function merge(parts: Mesh[], name: string): Mesh | null {
  if (parts.length === 0) return null;
  if (parts.length === 1) {
    parts[0].name = name;
    return parts[0];
  }
  const m = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
  if (m) {
    m.name = name;
    m.isPickable = false;
    return m;
  }
  return null;
}

/** Raised block slab: top surface at y = 0.14. */
export class World {
  scene: Scene;
  rng: Rng;
  buildings: BuildingInfo[] = [];
  facadeMats: StandardMaterial[] = [];
  neonMats: { mat: StandardMaterial; base: Color3; phase: number }[] = [];
  parking: ParkingSpot[] = [];
  lights: TrafficLight[] = [];
  lightPhase: number[] = [];
  matsRed!: StandardMaterial;
  matsGreen!: StandardMaterial;
  matsYellow!: StandardMaterial;
  lampMat!: StandardMaterial;
  asphaltMat!: StandardMaterial;
  private lightTick = 0;
  spawn = { x: 10.4, z: 10.4 };
  bscGarage: ParkingSpot = { x: 0, z: 0, yaw: 0 };

  constructor(scene: Scene, private quality: 'high' | 'low') {
    this.scene = scene;
    this.rng = makeRng(20261220);
    this.buildMaterials();
    this.buildGround();
    this.buildBlocks();
    this.buildSkyline();
    this.buildStreetFurniture();
    this.buildTrafficLights();
    this.collectParking();
    this.rng = makeRng(9911);
  }

  /* ------------------------------ materials ------------------------------ */

  private roadTex!: RoadTextures;

  private buildMaterials() {
    const s = this.scene;
    this.roadTex = createRoadTextures(s);
    // Wet look: glossy specular highlights + a cube-map of the current sky (refreshed by Environment).
    const asph = new StandardMaterial('asphalt', s);
    asph.diffuseTexture = this.roadTex.road;
    asph.specularColor = new Color3(0.46, 0.5, 0.68);
    asph.specularPower = 120;
    this.asphaltMat = asph;

    const jun = asph.clone('asphaltJ');
    jun.diffuseTexture = this.roadTex.junction;
    jun.specularPower = 150;
    this.junctionMat = jun;

    const side = new StandardMaterial('sidewalk', s);
    side.diffuseTexture = this.roadTex.sidewalk;
    side.specularColor = new Color3(0.24, 0.24, 0.32);
    side.specularPower = 56;
    this.sidewalkMat = side;

    const ground = new StandardMaterial('ground', s);
    ground.diffuseTexture = this.roadTex.ground;
    ground.specularColor = new Color3(0.32, 0.34, 0.44);
    ground.specularPower = 80;
    this.groundMat = ground;

    const water = new StandardMaterial('water', s);
    water.diffuseColor = new Color3(0.015, 0.05, 0.11);
    water.specularColor = new Color3(0.6, 0.66, 0.88);
    water.specularPower = 240;
    this.waterMat = water;
    this.reflectiveMats = [asph, jun, side, ground, water];

    for (let i = 0; i < FACADE_STYLES.length; i++) {
      const ft: FacadeTextures = createFacadeTextures(s, FACADE_STYLES[i], 100 + i * 17);
      const m = new StandardMaterial('facade_' + FACADE_STYLES[i].key, s);
      m.diffuseTexture = ft.diffuse;
      m.emissiveTexture = ft.emissive;
      m.emissiveColor = new Color3(1, 1, 1);
      m.specularColor = new Color3(0.25, 0.25, 0.3);
      m.specularPower = 48;
      this.facadeMats.push(m);
    }

    const metal = new StandardMaterial('metal', s);
    metal.diffuseColor = new Color3(0.1, 0.11, 0.14);
    metal.specularColor = new Color3(0.4, 0.4, 0.45);
    this.metalMat = metal;

    this.lampMat = new StandardMaterial('lamp', s);
    this.lampMat.diffuseColor = new Color3(0.1, 0.1, 0.1);
    this.lampMat.emissiveColor = new Color3(1.9, 1.45, 0.85);
    this.lampMat.disableLighting = true;

    const trunk = new StandardMaterial('trunk', s);
    trunk.diffuseColor = new Color3(0.34, 0.25, 0.18);
    trunk.specularColor = new Color3(0.05, 0.05, 0.05);
    this.trunkMat = trunk;

    const frond = new StandardMaterial('frond', s);
    frond.diffuseColor = new Color3(0.09, 0.33, 0.2);
    frond.emissiveColor = new Color3(0.02, 0.07, 0.04);
    frond.specularColor = new Color3(0.1, 0.2, 0.12);
    this.frondMat = frond;

    const mkBulb = (name: string, c: Color3) => {
      const m = new StandardMaterial(name, s);
      m.diffuseColor = new Color3(0.05, 0.05, 0.05);
      m.emissiveColor = c;
      m.disableLighting = true;
      return m;
    };
    this.matsRed = mkBulb('bulbRed', new Color3(2.6, 0.22, 0.16));
    this.matsGreen = mkBulb('bulbGreen', new Color3(0.2, 2.4, 0.9));
    this.matsYellow = mkBulb('bulbYellow', new Color3(2.4, 1.7, 0.15));
  }

  junctionMat!: StandardMaterial;
  sidewalkMat!: StandardMaterial;
  groundMat!: StandardMaterial;
  waterMat!: StandardMaterial;
  private reflectiveMats: StandardMaterial[] = [];

  /** Give the road, sidewalk and water materials the latest sky reflection cubes. */
  setReflection(road: CubeTexture, water: CubeTexture) {
    for (const m of this.reflectiveMats) m.reflectionTexture = m === this.waterMat ? water : road;
  }
  metalMat!: StandardMaterial;
  trunkMat!: StandardMaterial;
  frondMat!: StandardMaterial;

  /* ------------------------------ ground ------------------------------ */

  private buildGround() {
    const s = this.scene;
    const span = (CITY_EDGE + 24) * 2;
    const ground = MeshBuilder.CreateGround('cityGround', { width: span, height: span }, s);
    ground.position.y = -0.02;
    ground.material = this.groundMat;
    ground.receiveShadows = true;
    ground.isPickable = false;

    // roads with lane markings
    const len = CITY_EDGE * 2;
    const reps = len / 16;
    for (let k = 0; k < NODES; k++) {
      const c = nodePos(k);
      // vertical road (u along X = 16 m wide, v along Z)
      const v = MeshBuilder.CreateGround(`roadV${k}`, { width: 16, height: len }, s);
      v.position.set(c, 0.012, 0);
      v.material = this.asphaltMat;
      v.receiveShadows = true;
      v.isPickable = false;
      this.tileGroundUV(v, 1, reps);
      // horizontal road
      const h = MeshBuilder.CreateGround(`roadH${k}`, { width: len, height: 16 }, s);
      h.position.set(0, 0.022, c);
      h.material = this.asphaltMat;
      h.receiveShadows = true;
      h.isPickable = false;
      h.rotation.y = Math.PI / 2;
      this.tileGroundUV(h, 1, reps);
    }
    // junctions
    for (let i = 0; i < NODES; i++) {
      for (let j = 0; j < NODES; j++) {
        const m = MeshBuilder.CreateGround(`junc${i}_${j}`, { width: 16, height: 16 }, s);
        m.position.set(nodePos(i), 0.032, nodePos(j));
        m.material = this.junctionMat;
        m.receiveShadows = true;
        m.isPickable = false;
      }
    }

    // ocean
    const sea = MeshBuilder.CreateGround('ocean', { width: 4200, height: 4200 }, s);
    sea.position.y = -0.55;
    sea.material = this.waterMat;
    sea.isPickable = false;
  }

  private tileGroundUV(mesh: Mesh, su: number, sv: number) {
    const uv = mesh.getVerticesData('uv');
    if (!uv) return;
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = uv[i] * su;
      uv[i + 1] = uv[i + 1] * sv;
    }
    mesh.updateVerticesData('uv', uv);
  }

  /* ------------------------------ blocks ------------------------------ */

  private buildBlocks() {
    const s = this.scene;
    const slabSize = P - ROAD_HALF * 2; // 104
    const hv = slabSize / 6;
    for (let bx = 0; bx < N; bx++) {
      for (let bz = 0; bz < N; bz++) {
        const x0 = bx * P - HALF;
        const z0 = bz * P - HALF;
        const cx = x0 + P / 2;
        const cz = z0 + P / 2;
        // slab (top y = 0.14)
        const slab = MeshBuilder.CreateBox(
          `slab${bx}_${bz}`,
          {
            width: slabSize,
            height: 0.14,
            depth: slabSize,
            wrap: true,
            faceUV: [
              new Vector4(0, 0, hv, 0.02),
              new Vector4(0, 0, hv, 0.02),
              new Vector4(0, 0, hv, 0.02),
              new Vector4(0, 0, hv, 0.02),
              new Vector4(0, 0, hv, hv),
              new Vector4(0, 0, 1, 1),
            ],
          },
          s,
        );
        slab.position.set(cx, 0.07, cz);
        slab.material = this.sidewalkMat;
        slab.receiveShadows = true;
        slab.isPickable = false;
        slab.freezeWorldMatrix();

        if (bx === 1 && bz === 4) {
          this.buildPark(cx, cz);
          continue;
        }
        if (bx === 4 && bz === 1) {
          this.buildParkingLot(cx, cz);
          continue;
        }
        this.populateBlock(bx, bz, x0, z0);
      }
    }
    // promenade ring outside the city
    const promW = 20;
    const promLen = (CITY_EDGE + promW) * 2;
    const mkProm = (x: number, z: number, w: number, d: number) => {
      const p = MeshBuilder.CreateBox('prom', { width: w, height: 0.3, depth: d }, s);
      p.position.set(x, -0.01, z);
      p.material = this.sidewalkMat;
      p.receiveShadows = true;
      p.isPickable = false;
      p.freezeWorldMatrix();
    };
    mkProm(0, CITY_EDGE + promW / 2, promLen, promW);
    mkProm(0, -CITY_EDGE - promW / 2, promLen, promW);
    mkProm(CITY_EDGE + promW / 2, 0, promW, CITY_EDGE * 2);
    mkProm(-CITY_EDGE - promW / 2, 0, promW, CITY_EDGE * 2);
    // railing around the promenade
    const railMat = this.metalMat;
    const edge = CITY_EDGE + promW;
    for (const [w, d, x, z] of [
      [promLen, 0.25, 0, edge],
      [promLen, 0.25, 0, -edge],
      [0.25, promLen, edge, 0],
      [0.25, promLen, -edge, 0],
    ] as const) {
      const r = MeshBuilder.CreateBox('rail', { width: w, height: 1.0, depth: d }, s);
      r.position.set(x, 0.62, z);
      r.material = railMat;
      r.isPickable = false;
      r.freezeWorldMatrix();
    }
  }

  private populateBlock(bx: number, bz: number, x0: number, z0: number) {
    const rng = this.rng;
    const zLo = x0 + ROAD_HALF + SIDEWALK + 3; // 15
    const size = 104 - SIDEWALK * 2 - 6; // 90
    const downtown = bx >= 2 && bx <= 3 && bz >= 2 && bz <= 3;
    const inner = bx >= 1 && bx <= 4 && bz >= 1 && bz <= 4;
    const rndHeight = () => (downtown ? rng.range(62, 120) : inner ? rng.range(26, 66) : rng.range(15, 40));

    const add = (lx: number, lz: number, w: number, d: number, h: number, style: number, opts: { sign?: boolean; name?: string } = {}) => {
      // keep the spawn corner open
      if (bx === 3 && bz === 3 && lx < 20 && lz < 20) {
        lx += 4;
        lz += 4;
        w -= 4;
        d -= 4;
      }
      const cx = lx + w / 2;
      const cz = lz + d / 2;
      this.addBuilding(cx, cz, w, d, h, style, opts.name);
      if (opts.sign !== false) this.addSign(cx, cz, w, d, h, rng);
    };

    const pattern = downtown ? rng.pick(['tower', 'quad', 'quad', 'duo'] as const) : rng.pick(['quad', 'quad', 'duo', 'trio', 'tower'] as const);
    const baseX = x0 + ROAD_HALF + SIDEWALK + 3;
    const baseZ = z0 + ROAD_HALF + SIDEWALK + 3;
    void zLo;

    // spawn block: the "Hotel Sunset" landmark at the corner nearest the player
    if (bx === 3 && bz === 3) {
      const hw = 40;
      const hd = 40;
      const cx = baseX + hw / 2;
      const cz = baseZ + hd / 2;
      const b = this.addBuilding(cx, cz, hw, hd, 52, 1, 'hotel');
      void b;
      this.addBladeSign(cx, cz, hw, hd, 52, 'SUNSET', '#ff4fa3', 'west');
      this.addBladeSign(cx, cz, hw, hd, 44, 'HOTEL', '#39d9ff', 'north');
      // remaining three quadrants
      add(baseX + 46, baseZ, 44, 44, rndHeight(), rng.int(0, 5));
      add(baseX, baseZ + 46, 44, 44, rndHeight(), rng.int(0, 5));
      add(baseX + 46, baseZ + 46, 44, 44, rndHeight(), rng.int(0, 5));
      return;
    }

    if (pattern === 'tower') {
      // one tall tower + a low podium building
      const tw = 52;
      const td = 52;
      const tx = baseX + rng.pick([0, size - tw]);
      const tz = baseZ + rng.pick([0, size - td]);
      add(tx, tz, tw, td, rndHeight() * 1.15, rng.int(0, 5));
      const ox = tx === baseX ? baseX + tw + 8 : baseX;
      const oz = tz === baseZ ? baseZ + td + 8 : baseZ;
      add(ox, oz, size - tw - 8, size - td - 8, rndHeight() * 0.45, rng.int(0, 5));
    } else if (pattern === 'duo') {
      const vert = rng.chance(0.5);
      const half = (size - 8) / 2;
      for (let a = 0; a < 2; a++) {
        const h = rndHeight();
        if (vert) add(baseX + a * (half + 8), baseZ, half, size, h, (a + bx + bz) % 6);
        else add(baseX, baseZ + a * (half + 8), size, half, h, (a + bx + bz) % 6);
      }
    } else if (pattern === 'trio') {
      const h = rndHeight();
      add(baseX, baseZ, size, 40, h, (bx + bz) % 6);
      const rest = size - 48;
      add(baseX, baseZ + 48, rest, rest, rndHeight() * 0.8, (bx + 2) % 6);
      add(baseX + rest + 8, baseZ + 48, rest, rest, rndHeight(), (bz + 3) % 6);
    } else {
      // quad
      const half = (size - 8) / 2;
      for (let a = 0; a < 2; a++) {
        for (let b = 0; b < 2; b++) {
          const h = rndHeight() * (a + b === 0 ? 1.15 : 1);
          add(baseX + a * (half + 8), baseZ + b * (half + 8), half, half, h, rng.int(0, 5));
        }
      }
    }
  }

  /** Open-air parking lot block: no buildings, painted bays, a few lamps. */
  private buildParkingLot(cx: number, cz: number) {
    const s = this.scene;
    const lx0 = cx - P / 2;
    const lz0 = cz - P / 2;
    const paint = new StandardMaterial('bayPaint', s);
    paint.diffuseColor = new Color3(0.86, 0.86, 0.8);
    paint.emissiveColor = new Color3(0.08, 0.08, 0.07);
    paint.specularColor = new Color3(0.1, 0.1, 0.1);
    const parts: Mesh[] = [];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 5; c++) {
        const px = lx0 + 30 + c * 13;
        const pz = lz0 + 34 + r * 46;
        for (const side of [-1, 1]) {
          const line = MeshBuilder.CreateBox('bayLine', { width: 0.16, height: 0.02, depth: 5.6 }, s);
          line.position.set(px + side * 3.1, 0.155, pz);
          line.material = paint;
          line.isPickable = false;
          parts.push(line);
        }
      }
    }
    // low kerb walls at the block corners so the lot reads as a place
    for (const [ox, oz] of [
      [-44, -44],
      [44, -44],
      [-44, 44],
      [44, 44],
    ]) {
      const kiosk = MeshBuilder.CreateBox('lotKiosk', { width: 4.2, height: 3.2, depth: 4.2 }, s);
      kiosk.position.set(cx + ox, 1.74, cz + oz);
      kiosk.material = this.facadeMats[3];
      kiosk.isPickable = false;
      kiosk.freezeWorldMatrix();
      this.buildings.push({ minX: cx + ox - 2.1, maxX: cx + ox + 2.1, minZ: cz + oz - 2.1, maxZ: cz + oz + 2.1, h: 3.2, cx: cx + ox, cz: cz + oz });
    }
    const m = merge(parts, 'bayLines');
    if (m) m.freezeWorldMatrix();
  }

  private buildPark(cx: number, cz: number) {
    const rng = this.rng;
    const s = this.scene;
    // grass
    const grass = MeshBuilder.CreateBox('parkGrass', { width: 88, height: 0.2, depth: 88 }, s);
    grass.position.set(cx, 0.17, cz);
    const gm = new StandardMaterial('grass', s);
    gm.diffuseColor = new Color3(0.08, 0.24, 0.14);
    gm.specularColor = new Color3(0.02, 0.04, 0.02);
    grass.material = gm;
    grass.receiveShadows = true;
    grass.isPickable = false;
    grass.freezeWorldMatrix();
    // fountain
    const ring = MeshBuilder.CreateTorus('fountain', { diameter: 9, thickness: 0.9, tessellation: 20 }, s);
    ring.position.set(cx, 0.75, cz);
    ring.material = this.sidewalkMat;
    ring.isPickable = false;
    ring.freezeWorldMatrix();
    const pool = MeshBuilder.CreateCylinder('pool', { diameter: 8, height: 0.15, tessellation: 20 }, s);
    pool.position.set(cx, 0.62, cz);
    pool.material = this.waterMat;
    pool.isPickable = false;
    pool.freezeWorldMatrix();
    // palms
    const parts: Mesh[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 20 + (i % 3) * 9;
      this.palmParts(parts, cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.14, rng.range(6.5, 9.5));
    }
    const m = merge(parts, 'parkPalms');
    if (m) m.freezeWorldMatrix();
  }

  /* ------------------------------ buildings ------------------------------ */

  private addBuilding(cx: number, cz: number, w: number, d: number, h: number, style: number, name?: string): BuildingInfo {
    const s = this.scene;
    const mesh = MeshBuilder.CreateBox(`bld${this.buildings.length}`, { width: w, height: h, depth: d, wrap: true, faceUV: faceUVBox(w, h, d, 4 * 3.2, 4 * 3.4) }, s);
    mesh.position.set(cx, h / 2 + 0.14, cz);
    mesh.material = this.facadeMats[style % this.facadeMats.length];
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();

    // rooftop
    const roof = MeshBuilder.CreateBox(`roof${this.buildings.length}`, { width: w * 0.42, height: Math.min(4, h * 0.06 + 1), depth: d * 0.36 }, s);
    roof.position.set(cx + w * 0.1, h + 0.14 + Math.min(4, h * 0.06 + 1) / 2, cz - d * 0.08);
    roof.material = this.metalMat;
    roof.isPickable = false;
    roof.freezeWorldMatrix();
    if (h > 58) {
      const mast = MeshBuilder.CreateCylinder(`mast${this.buildings.length}`, { diameter: 0.25, height: 12, tessellation: 6 }, s);
      mast.position.set(cx - w * 0.2, h + 6.2, cz + d * 0.2);
      mast.material = this.metalMat;
      mast.isPickable = false;
      mast.freezeWorldMatrix();
      const tip = MeshBuilder.CreateSphere(`tip${this.buildings.length}`, { diameter: 0.7, segments: 6 }, s);
      tip.position.set(cx - w * 0.2, h + 12.3, cz + d * 0.2);
      tip.material = this.matsRed;
      tip.isPickable = false;
      tip.freezeWorldMatrix();
    }

    const info: BuildingInfo = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      h,
      cx,
      cz,
    };
    info.name = name;
    this.buildings.push(info);
    return info;
  }

  private addSign(cx: number, cz: number, w: number, d: number, h: number, rng: Rng) {
    if (h < 14) return;
    const roll = rng.next();
    const [text, color] = rng.pick(NEON_SIGNS);
    if (roll < 0.45) {
      // horizontal sign on the lowest road-facing facade
      const side = rng.pick(['north', 'south', 'west', 'east'] as const);
      this.addFlatSign(cx, cz, w, d, side, text, color, Math.min(4.4, h - 2));
    } else if (roll < 0.82) {
      const side = rng.pick(['north', 'south', 'west', 'east'] as const);
      this.addBladeSign(cx, cz, w, d, h, text, color, side);
    }
  }

  private addFlatSign(cx: number, cz: number, w: number, d: number, side: 'north' | 'south' | 'west' | 'east', text: string, color: string, y: number) {
    const s = this.scene;
    const tex = createNeonTexture(s, text, color, false);
    const mat = new StandardMaterial('sign_' + text + Math.random(), s);
    mat.emissiveTexture = tex;
    mat.diffuseColor = new Color3(0, 0, 0);
    mat.specularColor = new Color3(0, 0, 0);
    mat.emissiveColor = new Color3(1, 1, 1);
    mat.useAlphaFromDiffuseTexture = false;
    mat.emissiveTexture.hasAlpha = true;
    mat.useEmissiveAsIllumination = true;
    mat.backFaceCulling = false;
    const texW = 2.4 + text.length * 2.05;
    const texH = texW * (148 / (96 * text.length + 80));
    const plane = MeshBuilder.CreatePlane('flatSign', { width: Math.min(texW, Math.min(w, d) * 0.78), height: texH }, s);
    plane.material = mat;
    plane.isPickable = false;
    const yPos = y + texH / 2;
    if (side === 'north') {
      plane.position.set(cx, yPos, cz - d / 2 - 0.12);
    } else if (side === 'south') {
      plane.position.set(cx, yPos, cz + d / 2 + 0.12);
      plane.rotation.y = Math.PI;
    } else if (side === 'west') {
      plane.position.set(cx - w / 2 - 0.12, yPos, cz);
      plane.rotation.y = -Math.PI / 2;
    } else {
      plane.position.set(cx + w / 2 + 0.12, yPos, cz);
      plane.rotation.y = Math.PI / 2;
    }
    plane.freezeWorldMatrix();
    this.neonMats.push({ mat, base: new Color3(1, 1, 1), phase: Math.random() * 10 });
  }

  private addBladeSign(cx: number, cz: number, w: number, d: number, h: number, text: string, color: string, side: 'north' | 'south' | 'west' | 'east') {
    const s = this.scene;
    const tex = createNeonTexture(s, text, color, true);
    const mat = new StandardMaterial('blade_' + text + Math.random(), s);
    mat.emissiveTexture = tex;
    mat.diffuseColor = new Color3(0, 0, 0);
    mat.specularColor = new Color3(0, 0, 0);
    mat.emissiveColor = new Color3(1, 1, 1);
    mat.emissiveTexture.hasAlpha = true;
    mat.useEmissiveAsIllumination = true;
    mat.backFaceCulling = false;
    const hgt = Math.min(11, Math.max(5, h * 0.32));
    const wid = hgt * (128 / (96 * text.length + 60));
    const plane = MeshBuilder.CreatePlane('bladeSign', { width: wid, height: hgt }, s);
    plane.material = mat;
    plane.isPickable = false;
    // blade sticks out perpendicular to the facade so people on the street can read it
    if (side === 'west') {
      plane.position.set(cx - w / 2 - wid / 2 - 0.3, 0.14 + Math.min(h - hgt * 0.6, 6 + hgt * 0.5), cz);
    } else if (side === 'east') {
      plane.position.set(cx + w / 2 + wid / 2 + 0.3, 0.14 + Math.min(h - hgt * 0.6, 6 + hgt * 0.5), cz);
    } else if (side === 'north') {
      plane.position.set(cx, 0.14 + Math.min(h - hgt * 0.6, 6 + hgt * 0.5), cz - d / 2 - wid / 2 - 0.3);
      plane.rotation.y = Math.PI / 2;
    } else {
      plane.position.set(cx, 0.14 + Math.min(h - hgt * 0.6, 6 + hgt * 0.5), cz + d / 2 + wid / 2 + 0.3);
      plane.rotation.y = Math.PI / 2;
    }
    plane.freezeWorldMatrix();
    this.neonMats.push({ mat, base: new Color3(1, 1, 1), phase: Math.random() * 10 });
  }

  /* ------------------------------ far skyline ------------------------------ */

  private buildSkyline() {
    const rng = makeRng(555);
    const s = this.scene;
    const count = this.quality === 'high' ? 70 : 40;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.03, 0.03);
      const r = rng.range(640, 900);
      const w = rng.range(26, 60);
      const d = rng.range(26, 60);
      const h = rng.range(24, 130) * (rng.chance(0.2) ? 1.5 : 1);
      const m = MeshBuilder.CreateBox('far' + i, { width: w, height: h, depth: d, wrap: true, faceUV: faceUVBox(w, h, d, 4 * 3.4, 4 * 3.6) }, s);
      m.position.set(Math.cos(a) * r, h / 2 - 0.5, Math.sin(a) * r);
      m.rotation.y = rng.next() * Math.PI;
      m.material = this.facadeMats[rng.int(0, this.facadeMats.length - 1)];
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
  }

  /* ------------------------------ street furniture ------------------------------ */

  private palmParts(parts: Mesh[], x: number, z: number, y: number, height: number) {
    const lean = (Math.random() - 0.5) * 0.5;
    const trunkH = height;
    const trunk = MeshBuilder.CreateCylinder('palmTrunk', { diameterTop: 0.26, diameterBottom: 0.46, height: trunkH, tessellation: 6 }, this.scene);
    trunk.position.set(x + lean * 0.9, y + trunkH / 2, z);
    trunk.rotation.z = -lean * 0.16;
    trunk.material = this.trunkMat;
    trunk.isPickable = false;
    parts.push(trunk);
    const topX = x + lean * 1.6;
    const topY = y + trunkH - 0.1;
    const fronds = 7;
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2;
      const f = MeshBuilder.CreateSphere('frond', { diameter: 1, segments: 4 }, this.scene);
      f.scaling.set(0.55, 0.09, 2.9);
      f.position.set(topX + Math.cos(a) * 1.25, topY - 0.15 + Math.sin(a * 2) * 0.1, z + Math.sin(a) * 1.25);
      f.rotation.y = -a + Math.PI / 2;
      f.rotation.x = 0.42;
      f.material = this.frondMat;
      f.isPickable = false;
      parts.push(f);
    }
    const nut = MeshBuilder.CreateSphere('coconut', { diameter: 0.5, segments: 5 }, this.scene);
    nut.position.set(topX, topY, z);
    nut.material = this.trunkMat;
    nut.isPickable = false;
    parts.push(nut);
  }

  private buildStreetFurniture() {
    const rng = makeRng(4242);
    const s = this.scene;
    const metalParts: Mesh[] = [];
    const glowParts: Mesh[] = [];
    const trunkParts: Mesh[] = [];
    const frondParts: Mesh[] = [];

    const addLamp = (x: number, z: number, yaw: number) => {
      const base = MeshBuilder.CreateCylinder('lampBase', { diameter: 0.36, height: 0.7, tessellation: 8 }, s);
      base.position.set(x, 0.5, z);
      base.material = this.metalMat;
      metalParts.push(base);
      const pole = MeshBuilder.CreateCylinder('lampPole', { diameter: 0.15, height: 6.6, tessellation: 6 }, s);
      pole.position.set(x, 3.8, z);
      pole.material = this.metalMat;
      metalParts.push(pole);
      const arm = MeshBuilder.CreateBox('lampArm', { width: 0.12, height: 0.12, depth: 2.1 }, s);
      arm.position.set(x + Math.sin(yaw) * 1.0, 7.05, z + Math.cos(yaw) * 1.0);
      arm.rotation.y = yaw;
      arm.material = this.metalMat;
      metalParts.push(arm);
      const head = MeshBuilder.CreateBox('lampHead', { width: 0.34, height: 0.16, depth: 0.8 }, s);
      head.position.set(x + Math.sin(yaw) * 1.9, 6.98, z + Math.cos(yaw) * 1.9);
      head.rotation.y = yaw;
      head.material = this.lampMat;
      glowParts.push(head);
    };

    const palms: [number, number, number][] = [];
    for (let bx = 0; bx < N; bx++) {
      for (let bz = 0; bz < N; bz++) {
        const x0 = bx * P - HALF;
        const z0 = bz * P - HALF;
        // corner street lamps
        addLamp(x0 + 9.6, z0 + 9.4, 0);
        addLamp(x0 + P - 9.6, z0 + P - 9.4, Math.PI);
        // palms in the middle of each sidewalk side
        const mid = P / 2;
        if ((bx + bz) % 2 === 0) palms.push([x0 + mid, z0 + 10, 0]);
        if ((bx + bz) % 3 === 0) palms.push([x0 + 10, z0 + mid, 1]);
        if ((bx + bz) % 2 === 1) palms.push([x0 + mid, z0 + P - 10, 2]);
        if ((bx + bz) % 3 === 1) palms.push([x0 + P - 10, z0 + mid, 3]);
        // benches + planters (static, cheap)
        if (rng.chance(0.45)) {
          const side = rng.int(0, 3);
          const t = rng.range(30, 90);
          const bp = side === 0 ? [x0 + t, z0 + 9.6, 0] : side === 1 ? [x0 + t, z0 + P - 9.6, 0] : side === 2 ? [x0 + 9.6, z0 + t, 1] : [x0 + P - 9.6, z0 + t, 1];
          const bench = MeshBuilder.CreateBox('bench', { width: bp[2] ? 0.6 : 2.2, height: 0.5, depth: bp[2] ? 2.2 : 0.6 }, s);
          bench.position.set(bp[0], 0.39, bp[1]);
          bench.material = this.trunkMat;
          metalParts.push(bench);
        }
      }
    }
    // promenade palms
    for (let i = 0; i < 36; i++) {
      const t = -CITY_EDGE + 14 + i * ((CITY_EDGE * 2 - 28) / 35);
      palms.push([t, CITY_EDGE + 10, 0]);
      palms.push([t, -CITY_EDGE - 10, 1]);
      if (i < 30) {
        const u = -CITY_EDGE + 14 + i * ((CITY_EDGE * 2 - 28) / 29);
        palms.push([CITY_EDGE + 10, u, 2]);
        palms.push([-CITY_EDGE - 10, u, 3]);
      }
    }
    for (const [px, pz] of palms) {
      const height = rng.range(6.5, 9.8);
      const before = metalParts.length;
      void before;
      this.palmPartsSplit(trunkParts, frondParts, px, pz, 0.14, height);
    }

    const mm = merge(metalParts, 'streetMetal');
    if (mm) mm.freezeWorldMatrix();
    const gm = merge(glowParts, 'streetLamps');
    if (gm) gm.freezeWorldMatrix();
    const tm = merge(trunkParts, 'palmTrunks');
    if (tm) tm.freezeWorldMatrix();
    const fm = merge(frondParts, 'palmFronds');
    if (fm) fm.freezeWorldMatrix();
  }

  private palmPartsSplit(trunkParts: Mesh[], frondParts: Mesh[], x: number, z: number, y: number, height: number) {
    const rng = this.rng;
    const lean = rng.range(-0.9, 0.9);
    const trunk = MeshBuilder.CreateCylinder('palmTrunk', { diameterTop: 0.26, diameterBottom: 0.46, height, tessellation: 6 }, this.scene);
    trunk.position.set(x + lean * 0.9, y + height / 2, z);
    trunk.rotation.z = -lean * 0.16;
    trunk.material = this.trunkMat;
    trunk.isPickable = false;
    trunkParts.push(trunk);
    const topX = x + lean * 1.6;
    const topY = y + height - 0.1;
    const fronds = 6;
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2 + rng.range(0, 0.4);
      const f = MeshBuilder.CreateSphere('frond', { diameter: 1, segments: 4 }, this.scene);
      f.scaling.set(0.5, 0.08, 2.7 + rng.range(0, 0.6));
      f.position.set(topX + Math.cos(a) * 1.2, topY - 0.2 + Math.sin(a * 2) * 0.12, z + Math.sin(a) * 1.2);
      f.rotation.y = -a + Math.PI / 2;
      f.rotation.x = 0.45;
      f.material = this.frondMat;
      f.isPickable = false;
      frondParts.push(f);
    }
    const nut = MeshBuilder.CreateSphere('coconut', { diameter: 0.5, segments: 5 }, this.scene);
    nut.position.set(topX, topY, z);
    nut.material = this.frondMat;
    nut.isPickable = false;
    frondParts.push(nut);
  }

  /* ------------------------------ traffic lights ------------------------------ */

  private buildTrafficLights() {
    const s = this.scene;
    const poleParts: Mesh[] = [];
    for (let ix = 0; ix < NODES; ix++) {
      for (let iz = 0; iz < NODES; iz++) {
        const nx = nodePos(ix);
        const nz = nodePos(iz);
        const mkPole = (x: number, z: number) => {
          const pole = MeshBuilder.CreateCylinder('tlPole', { diameter: 0.16, height: 5.2, tessellation: 6 }, s);
          pole.position.set(x, 2.6, z);
          pole.material = this.metalMat;
          pole.isPickable = false;
          poleParts.push(pole);
          const box = MeshBuilder.CreateBox('tlBox', { width: 0.42, height: 1.1, depth: 0.42 }, s);
          box.position.set(x, 5.4, z);
          box.material = this.metalMat;
          box.isPickable = false;
          poleParts.push(box);
        };
        const mkBulb = (x: number, z: number) => {
          const b = MeshBuilder.CreateSphere('tlBulb', { diameter: 0.34, segments: 6 }, s);
          b.position.set(x, 5.4, z);
          b.material = this.matsGreen;
          b.isPickable = false;
          return b;
        };
        const ax = nx + ROAD_HALF + 1.3;
        const az = nz + ROAD_HALF + 1.3;
        mkPole(ax, az);
        // bulb faces the vertical road (N-S traffic)
        const ns = mkBulb(ax - 0.24, az);
        mkPole(nx - ROAD_HALF - 1.3, nz - ROAD_HALF - 1.3);
        // bulb faces the horizontal road (E-W traffic)
        const ew = mkBulb(nx - ROAD_HALF - 1.3, nz - ROAD_HALF - 1.3 + 0.24);
        this.lights.push({ ix, iz, ns, ew });
        this.lightPhase.push((ix * 7 + iz * 3) % 16);
      }
    }
    const m = merge(poleParts, 'tlPoles');
    if (m) m.freezeWorldMatrix();
  }

  /** alongZ = moving on a vertical road (north-south). */
  trafficLightGreen(ix: number, iz: number, alongZ: boolean): boolean {
    const idx = iz * NODES + ix;
    if (idx < 0 || idx >= this.lightPhase.length) return true;
    const ph = this.lightPhase[idx] % 16;
    if (alongZ) return ph < 7 || ph >= 9;
    return ph >= 9 && ph < 15;
  }

  isYellow(ix: number, iz: number, alongZ: boolean): boolean {
    const idx = iz * NODES + ix;
    if (idx < 0 || idx >= this.lightPhase.length) return false;
    const ph = this.lightPhase[idx] % 16;
    return alongZ ? ph === 7 || ph === 8 : ph === 15;
  }

  update(dt: number, night: number) {
    this.lightTick += dt;
    for (let i = 0; i < this.lights.length; i++) {
      const before = this.lightPhase[i] % 16;
      this.lightPhase[i] = (this.lightPhase[i] + dt) % 16;
      const ph = this.lightPhase[i];
      const greenNS = ph < 7 || ph >= 9;
      const yellowNS = ph === 7 || ph === 8;
      const yellowEW = ph === 15;
      const l = this.lights[i];
      l.ns.material = yellowNS ? this.matsYellow : greenNS ? this.matsGreen : this.matsRed;
      l.ew.material = yellowEW ? this.matsYellow : !greenNS && !yellowNS ? this.matsGreen : this.matsRed;
      void before;
    }
    // neon flicker + night brightness on window emissive
    const flick = 1 + Math.sin(this.lightTick * 37) * 0.03;
    for (const n of this.neonMats) {
      const k = (0.35 + night * 1.5) * (0.9 + 0.1 * Math.sin(this.lightTick * 13 + n.phase)) * flick;
      n.mat.emissiveColor.set(k, k, k);
    }
    const e = 0.12 + night * 1.4;
    for (const m of this.facadeMats) m.emissiveColor.set(e, e, e);
    this.lampMat.emissiveColor.set(2.0 * (0.3 + night), 1.5 * (0.3 + night), 0.85 * (0.3 + night));
  }

  /* ------------------------------ parking ------------------------------ */

  private collectParking() {
    const rng = makeRng(31337);
    for (let bx = 0; bx < N; bx++) {
      for (let bz = 0; bz < N; bz++) {
        if (bx === 1 && bz === 4) continue;
        const x0 = bx * P - HALF;
        const z0 = bz * P - HALF;
        // west curb (cars face -z), east curb (cars face +z)
        if (rng.chance(0.5)) {
          for (let k = 0; k < 3; k++) {
            this.parking.push({ x: x0 + ROAD_HALF - 2.4, z: z0 + 32 + k * 22 + rng.range(-2, 2), yaw: Math.PI });
          }
        }
        if (rng.chance(0.5)) {
          for (let k = 0; k < 3; k++) {
            this.parking.push({ x: x0 + P - ROAD_HALF + 2.4, z: z0 + 32 + k * 22 + rng.range(-2, 2), yaw: 0 });
          }
        }
      }
    }
    // the parking-lot block gets rows of spaces
    const lx0 = 4 * P - HALF;
    const lz0 = 1 * P - HALF;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 5; c++) {
        this.parking.push({ x: lx0 + 30 + c * 13, z: lz0 + 34 + r * 46, yaw: r === 0 ? Math.PI / 2 : -Math.PI / 2 });
      }
    }
  }

  /* ------------------------------ collision helpers ------------------------------ */

  /** Push a circle out of all buildings and keep it inside the world bounds. Returns hit normal (or null). */
  collideCircle(px: number, pz: number, r: number): { x: number; z: number; nx: number; nz: number; hit: boolean } {
    let x = px;
    let z = pz;
    let nx = 0;
    let nz = 0;
    let hit = false;
    const bs = this.buildings;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      if (x < b.minX - r - 1 || x > b.maxX + r + 1 || z < b.minZ - r - 1 || z > b.maxZ + r + 1) continue;
      const cx = clamp(x, b.minX, b.maxX);
      const cz = clamp(z, b.minZ, b.maxZ);
      let dx = x - cx;
      let dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r * r) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const pen = r - d;
        dx /= d;
        dz /= d;
        x += dx * pen;
        z += dz * pen;
        nx += dx * pen;
        nz += dz * pen;
      } else {
        // centre is inside the box: push out along the nearest face
        const dl = x - b.minX;
        const dr = b.maxX - x;
        const dn = z - b.minZ;
        const ds = b.maxZ - z;
        const m = Math.min(dl, dr, dn, ds);
        if (m === dl) {
          x = b.minX - r;
          nx -= m + r;
        } else if (m === dr) {
          x = b.maxX + r;
          nx += m + r;
        } else if (m === dn) {
          z = b.minZ - r;
          nz -= m + r;
        } else {
          z = b.maxZ + r;
          nz += m + r;
        }
      }
    }
    if (x > BOUND) {
      nx -= x - BOUND;
      x = BOUND;
      hit = true;
    } else if (x < -BOUND) {
      nx += -BOUND - x;
      x = -BOUND;
      hit = true;
    }
    if (z > BOUND) {
      nz -= z - BOUND;
      z = BOUND;
      hit = true;
    } else if (z < -BOUND) {
      nz += -BOUND - z;
      z = -BOUND;
      hit = true;
    }
    return { x, z, nx, nz, hit };
  }

  /** True when a point (with radius r) is inside any building. */
  blocked(x: number, z: number, r = 0): boolean {
    const bs = this.buildings;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true;
    }
    return false;
  }

  /** Nearest road lane point for spawning. */
  randomParking(rng: Rng, minDistFrom?: { x: number; z: number }, minDist = 40): ParkingSpot {
    for (let tries = 0; tries < 40; tries++) {
      const p = rng.pick(this.parking);
      if (minDistFrom) {
        const d = Math.hypot(p.x - minDistFrom.x, p.z - minDistFrom.z);
        if (d < minDist) continue;
      }
      return p;
    }
    return rng.pick(this.parking);
  }

  districtName(x: number, z: number): string {
    const bx = clamp(Math.floor((x + HALF) / P), 0, N - 1);
    const bz = clamp(Math.floor((z + HALF) / P), 0, N - 1);
    return DISTRICTS[(bx + bz * 2) % DISTRICTS.length];
  }

  groundY(x: number, z: number): number {
    return groundY(x, z);
  }
}
