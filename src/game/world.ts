import * as THREE from 'three';
import {
  Color3,
  CubeTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector4,
} from './needle';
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
  createLampPoolTexture,
  createNeonTexture,
  createPuddleTexture,
  createShopfrontTexture,
  createRoadTextures,
  createSignTextures,
  type FacadeTextures,
  type RoadTextures,
  type SignTextures,
} from './textures';
import { Weather } from './weather';
import { setEnvRain } from './env';
import { CityDesign } from './cityDesign';
import { LondonCity } from './londonCity';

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

/** Merge many single-material meshes, sorting by material first so the result has one draw group per material. */
function mergeByMaterial(parts: Mesh[], name: string): Mesh | null {
  if (parts.length === 0) return null;
  const key = new Map<Mesh, string>();
  for (const p of parts) {
    const mat = p.material as StandardMaterial | null;
    key.set(p, mat ? mat.name : '');
  }
  parts.sort((a, b) => {
    const ka = key.get(a) as string;
    const kb = key.get(b) as string;
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  return merge(parts, name);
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
  /** Solid street props (bins, hydrants, benches, planters, poles) that block the player on foot. */
  streetColliders: { x: number; z: number; r: number }[] = [];
  private grassMats: StandardMaterial[] = [];
  matsRed!: StandardMaterial;
  matsGreen!: StandardMaterial;
  matsYellow!: StandardMaterial;
  lampMat!: StandardMaterial;
  asphaltMat!: StandardMaterial;
  private lightTick = 0;
  // building detail materials + parts collected for one merged mesh
  private trimMat!: StandardMaterial;
  private roofMat!: StandardMaterial;
  private woodMat!: StandardMaterial;
  private leafMat!: StandardMaterial;
  private curbMat!: StandardMaterial;
  private shopLitMat!: StandardMaterial;
  private shopDarkMat!: StandardMaterial;
  private hydrantMat!: StandardMaterial;
  private coneMat!: StandardMaterial;
  private awningMats: StandardMaterial[] = [];
  private detailParts: Mesh[] = [];
  // weather + wet street state
  weather!: Weather;
  rain = 0;
  private roadCube: CubeTexture | null = null;
  private puddleMat: StandardMaterial | null = null;
  private poolMat: StandardMaterial | null = null;
  private buildingParts: Mesh[] = [];
  private signTex!: SignTextures;
  private lampHeads: [number, number][] = [];
  spawn = { x: 10.4, z: 10.4 };
  bscGarage: ParkingSpot = { x: 0, z: 0, yaw: 0 };

  constructor(scene: Scene, private quality: 'high' | 'low') {
    this.scene = scene;
    this.rng = makeRng(20261220);
    this.buildMaterials();
    // Pass 7: the playable world is real London inside the M25 ring (see londonCity.ts).
    (this as any).buildLondonWorld();
    this.weather = new Weather(scene, quality === 'low');
    this.rng = makeRng(9911);
  }

  /** Merge every building box into one mesh grouped by facade material: ~6 draw calls for the whole city. */
  private flushBuildings() {
    const m = mergeByMaterial(this.buildingParts, 'cityBlocks');
    if (m) {
      m.receiveShadows = true;
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
    this.buildingParts = [];
  }

  /* ------------------------------ materials ------------------------------ */

  private roadTex!: RoadTextures;

  private buildMaterials() {
    const s = this.scene;
    this.roadTex = createRoadTextures(s);
    // Wet look: glossy specular highlights + a cube-map of the current sky (refreshed by Environment).
    const asph = new StandardMaterial('asphalt', s);
    asph.diffuseTexture = this.roadTex.road;
    // lift the dark asphalt so it reads as grey tarmac in shade, not black; lower spec = rougher, less mirror-like
    asph.diffuseColor = new Color3(1.5, 1.5, 1.55);
    asph.specularColor = new Color3(0.34, 0.36, 0.44);
    asph.specularPower = 72;
    this.asphaltMat = asph;

    const jun = asph.clone('asphaltJ');
    jun.diffuseTexture = this.roadTex.junction;
    jun.specularPower = 84;
    this.junctionMat = jun;

    const side = new StandardMaterial('sidewalk', s);
    side.diffuseTexture = this.roadTex.sidewalk;
    side.specularColor = new Color3(0.24, 0.24, 0.32);
    side.specularPower = 56;
    this.sidewalkMat = side;

    const ground = new StandardMaterial('ground', s);
    ground.diffuseTexture = this.roadTex.ground;
    ground.diffuseColor = new Color3(1.25, 1.25, 1.3);
    ground.specularColor = new Color3(0.28, 0.3, 0.36);
    ground.specularPower = 70;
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

    // ---- building detail materials (cornices, roofs, shopfronts, awnings) ----
    this.trimMat = new StandardMaterial('trimStone', s);
    this.trimMat.diffuseColor = new Color3(0.5, 0.48, 0.44);
    this.trimMat.specularColor = new Color3(0.14, 0.14, 0.14);
    this.trimMat.specularPower = 24;

    this.roofMat = new StandardMaterial('roofDeck', s);
    this.roofMat.diffuseColor = new Color3(0.24, 0.245, 0.26);
    this.roofMat.specularColor = new Color3(0.26, 0.26, 0.3);
    this.roofMat.specularPower = 40;

    this.woodMat = new StandardMaterial('benchWood', s);
    this.woodMat.diffuseColor = new Color3(0.3, 0.19, 0.11);
    this.woodMat.specularColor = new Color3(0.06, 0.05, 0.04);
    this.woodMat.specularPower = 16;

    this.leafMat = new StandardMaterial('leaf', s);
    this.leafMat.diffuseColor = new Color3(0.07, 0.2, 0.08);
    this.leafMat.emissiveColor = new Color3(0.012, 0.035, 0.012);
    this.leafMat.specularColor = new Color3(0.05, 0.08, 0.05);
    this.leafMat.specularPower = 14;

    this.curbMat = new StandardMaterial('curb', s);
    this.curbMat.diffuseColor = new Color3(0.47, 0.46, 0.44);
    this.curbMat.specularColor = new Color3(0.12, 0.12, 0.13);
    this.curbMat.specularPower = 30;

    this.shopLitMat = new StandardMaterial('shopLit', s);
    this.shopLitMat.diffuseTexture = createShopfrontTexture(s, true);
    this.shopLitMat.emissiveTexture = this.shopLitMat.diffuseTexture;
    this.shopLitMat.diffuseColor = new Color3(1, 1, 1);
    this.shopLitMat.emissiveColor = new Color3(0.3, 0.24, 0.16);
    this.shopLitMat.specularColor = new Color3(0.55, 0.55, 0.6);
    this.shopLitMat.specularPower = 150;

    this.shopDarkMat = new StandardMaterial('shopDark', s);
    this.shopDarkMat.diffuseTexture = createShopfrontTexture(s, false);
    this.shopDarkMat.emissiveTexture = this.shopDarkMat.diffuseTexture;
    this.shopDarkMat.diffuseColor = new Color3(1, 1, 1);
    this.shopDarkMat.emissiveColor = new Color3(0.06, 0.08, 0.12);
    this.shopDarkMat.specularColor = new Color3(0.6, 0.62, 0.7);
    this.shopDarkMat.specularPower = 190;

    this.hydrantMat = new StandardMaterial('hydrant', s);
    this.hydrantMat.diffuseColor = new Color3(0.55, 0.1, 0.07);
    this.hydrantMat.specularColor = new Color3(0.2, 0.1, 0.08);
    this.hydrantMat.specularPower = 40;

    this.coneMat = new StandardMaterial('cone', s);
    this.coneMat.diffuseColor = new Color3(0.85, 0.32, 0.05);
    this.coneMat.emissiveColor = new Color3(0.07, 0.025, 0.0);
    this.coneMat.specularColor = new Color3(0.2, 0.15, 0.1);

    for (const hex of ['#6d1f1b', '#1f4636', '#1c3050', '#a37a26', '#2a2c31', '#5e3419']) {
      const m = new StandardMaterial('awning_' + hex, s);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(0.06, 0.06, 0.06);
      m.specularPower = 18;
      this.awningMats.push(m);
    }
    (this as any).initCityAssets(this.quality);
  }

  /** Merge all collected building detail boxes into one multi-material mesh (one draw call per material). */
  private flushBuildingDetails() {
    const m = mergeByMaterial(this.detailParts, 'cityDetails');
    if (m) {
      m.receiveShadows = true;
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
    this.detailParts = [];
  }

  junctionMat!: StandardMaterial;
  sidewalkMat!: StandardMaterial;
  groundMat!: StandardMaterial;
  waterMat!: StandardMaterial;
  private reflectiveMats: StandardMaterial[] = [];

  /** Give the road, sidewalk and water materials the latest sky reflection cubes. */
  setReflection(road: CubeTexture, water: CubeTexture) {
    this.roadCube = road;
    for (const m of this.reflectiveMats) m.reflectionTexture = m === this.waterMat ? water : road;
    if (this.puddleMat) this.puddleMat.reflectionTexture = road;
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

    // roads with lane markings (merged into one mesh after UV tiling)
    const roadParts: Mesh[] = [];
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
      roadParts.push(v, h);
    }
    const roads = merge(roadParts, 'roads');
    if (roads) {
      roads.material = this.asphaltMat;
      roads.receiveShadows = true;
      roads.isPickable = false;
      roads.freezeWorldMatrix();
    }
    // junctions (one merged mesh)
    const juncParts: Mesh[] = [];
    for (let i = 0; i < NODES; i++) {
      for (let j = 0; j < NODES; j++) {
        const m = MeshBuilder.CreateGround(`junc${i}_${j}`, { width: 16, height: 16 }, s);
        m.position.set(nodePos(i), 0.032, nodePos(j));
        m.material = this.junctionMat;
        m.receiveShadows = true;
        m.isPickable = false;
        juncParts.push(m);
      }
    }
    const juncs = merge(juncParts, 'junctions');
    if (juncs) {
      juncs.material = this.junctionMat;
      juncs.receiveShadows = true;
      juncs.isPickable = false;
      juncs.freezeWorldMatrix();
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
    const slabParts: Mesh[] = [];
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
        slabParts.push(slab);

        // raised concrete kerb around the block edge
        const kd = slabSize + 0.3;
        const kerbs: [number, number, number, number][] = [
          [kd, 0.36, cx, cz - slabSize / 2 - 0.1],
          [kd, 0.36, cx, cz + slabSize / 2 + 0.1],
          [0.36, kd, cx - slabSize / 2 - 0.1, cz],
          [0.36, kd, cx + slabSize / 2 + 0.1, cz],
        ];
        for (const [kw, kdep, kx, kz] of kerbs) {
          const kerb = MeshBuilder.CreateBox('kerb', { width: kw, height: 0.24, depth: kdep }, s);
          kerb.position.set(kx, 0.035, kz);
          kerb.material = this.curbMat;
          kerb.isPickable = false;
          this.detailParts.push(kerb);
        }

        if (bx === 4 && bz === 3) {
          this.buildParkingLot(cx, cz);
          continue;
        }
        this.populateBlock(bx, bz, x0, z0);
      }
    }
    const slabs = merge(slabParts, 'sidewalkSlabs');
    if (slabs) {
      slabs.material = this.sidewalkMat;
      slabs.receiveShadows = true;
      slabs.isPickable = false;
      slabs.freezeWorldMatrix();
    }
  }

  private populateBlock(bx: number, bz: number, x0: number, z0: number) {
    const cityDistrict = (this as any).districtOfBlock(bx, bz);
    if (cityDistrict && (this as any).buildDistrictBlock(cityDistrict, bx, bz, x0, z0)) return;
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
    gm.diffuseColor = new Color3(0.04, 0.11, 0.06);
    gm.specularColor = new Color3(0.01, 0.02, 0.015);
    this.grassMats.push(gm);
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
    this.buildingParts.push(mesh);

    // parapet, roof units, storefronts, doors, awnings and cornices (merged later)
    this.addBuildingDetails(cx, cz, w, d, h, style, this.rng);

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

  /** Sides of the footprint that face a street (about 7 m from the kerb). */
  private streetSides(cx: number, cz: number, w: number, d: number): ('north' | 'south' | 'west' | 'east')[] {
    const out: ('north' | 'south' | 'west' | 'east')[] = [];
    const near = (v: number) => {
      let m = Infinity;
      for (let k = 0; k < NODES; k++) m = Math.min(m, Math.abs(v - nodePos(k)));
      return m > ROAD_HALF + 1.5 && m < ROAD_HALF + 13;
    };
    if (near(cx - w / 2)) out.push('west');
    if (near(cx + w / 2)) out.push('east');
    if (near(cz - d / 2)) out.push('north');
    if (near(cz + d / 2)) out.push('south');
    return out;
  }

  /** Adds realistic building detail: parapet, roof deck, rooftop plant, shopfronts, doors, awnings, cornices. */
  private addBuildingDetails(cx: number, cz: number, w: number, d: number, h: number, style: number, rng: Rng) {
    const s = this.scene;
    const base = 0.14;
    const roofY = base + h;
    const parts = this.detailParts;
    const box = (mat: StandardMaterial, bw: number, bh: number, bd: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
      const m = MeshBuilder.CreateBox('bd', { width: bw, height: bh, depth: bd }, s);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (rz) m.rotation.z = rz;
      m.material = mat;
      m.isPickable = false;
      parts.push(m);
    };

    // roof deck + masonry parapet rim
    box(this.roofMat, w - 0.3, 0.14, d - 0.3, cx, roofY + 0.05, cz);
    const pt = 0.4;
    const ph = 0.8;
    box(this.trimMat, w + pt, ph, pt, cx, roofY + ph / 2, cz - d / 2);
    box(this.trimMat, w + pt, ph, pt, cx, roofY + ph / 2, cz + d / 2);
    box(this.trimMat, pt, ph, d + pt, cx - w / 2, roofY + ph / 2, cz);
    box(this.trimMat, pt, ph, d + pt, cx + w / 2, roofY + ph / 2, cz);

    // rooftop: stair bulkhead with door, HVAC units with fans
    const bulkW = Math.min(7, w * 0.28);
    const bulkD = Math.min(5.5, d * 0.24);
    const bx = cx - w * 0.16;
    const bz = cz + d * 0.14;
    box(this.trimMat, bulkW, 2.9, bulkD, bx, roofY + 1.45, bz);
    box(this.roofMat, bulkW + 0.3, 0.16, bulkD + 0.3, bx, roofY + 2.95, bz);
    box(this.roofMat, 1.0, 2.0, 0.12, bx, roofY + 1.0, bz - bulkD / 2 - 0.06);
    const units = 1 + (rng.chance(0.6) ? 1 : 0);
    for (let i = 0; i < units; i++) {
      const ux = cx + w * (0.1 + i * 0.2) + rng.range(-1, 1);
      const uz = cz - d * (0.2 - i * 0.14) + rng.range(-1, 1);
      if (Math.abs(ux - bx) < bulkW * 0.6 + 1 && Math.abs(uz - bz) < bulkD * 0.6 + 1) continue;
      const uw = 2.4 + rng.range(0, 1.1);
      const uh = 1.2 + rng.range(0, 0.5);
      const ud = 1.7 + rng.range(0, 0.6);
      box(this.metalMat, uw, uh, ud, ux, roofY + 0.14 + uh / 2, uz);
      const fan = MeshBuilder.CreateCylinder('fan', { diameter: Math.min(uw, ud) * 0.66, height: 0.2, tessellation: 10 }, s);
      fan.position.set(ux, roofY + 0.14 + uh + 0.1, uz);
      fan.material = this.roofMat;
      fan.isPickable = false;
      parts.push(fan);
    }
    if (h < 54 && w > 22 && d > 22 && rng.chance(0.4)) {
      // wooden rooftop water tank on steel legs
      const tx = cx + w * 0.22;
      const tz = cz + d * 0.2;
      const tank = MeshBuilder.CreateCylinder('tank', { diameter: 2.6, height: 2.7, tessellation: 12 }, s);
      tank.position.set(tx, roofY + 2.5, tz);
      tank.material = this.woodMat;
      tank.isPickable = false;
      parts.push(tank);
      const cap = MeshBuilder.CreateCylinder('tankCap', { diameterTop: 0.3, diameterBottom: 2.9, height: 0.7, tessellation: 12 }, s);
      cap.position.set(tx, roofY + 4.2, tz);
      cap.material = this.roofMat;
      cap.isPickable = false;
      parts.push(cap);
      for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]] as const) {
        box(this.metalMat, 0.16, 1.2, 0.16, tx + lx, roofY + 0.6, tz + lz);
      }
    }
    if (h > 58) {
      // antenna mast with cross arms and a red beacon
      const mx = cx - w * 0.2;
      const mz = cz + d * 0.2;
      box(this.metalMat, 0.26, 12, 0.26, mx, roofY + 6, mz);
      box(this.metalMat, 2.2, 0.08, 0.08, mx, roofY + 8.4, mz);
      box(this.metalMat, 1.5, 0.08, 0.08, mx, roofY + 10, mz);
      const tip = MeshBuilder.CreateSphere('tip', { diameter: 0.7, segments: 6 }, s);
      tip.position.set(mx, roofY + 12.2, mz);
      tip.material = this.matsRed;
      tip.isPickable = false;
      parts.push(tip);
    }

    // storefronts, pilasters, fascia, awnings and doors on the sides that face a street
    const sides = this.streetSides(cx, cz, w, d);
    const smat = rng.chance(0.7) ? this.shopLitMat : this.shopDarkMat;
    for (const side of sides) {
      const ns = side === 'north' || side === 'south';
      const len = ns ? w : d;
      if (len < 9) continue;
      const nx = side === 'east' ? 1 : side === 'west' ? -1 : 0;
      const nz = side === 'south' ? 1 : side === 'north' ? -1 : 0;
      const fx = cx + nx * (w / 2);
      const fz = cz + nz * (d / 2);
      // box on the facade: t = thickness along the facing axis, blen = length along the wall
      const ow = (t: number, mat: StandardMaterial, off: number, y: number, bh: number, blen = len, along = 0) => {
        if (ns) box(mat, blen, bh, t, fx + along, y, fz + nz * off);
        else box(mat, t, bh, blen, fx + nx * off, y, fz + along);
      };
      const stripLen = len - 2.2;
      const units = Math.max(2, Math.min(5, Math.round(len / 13)));
      // dark plinth, glazing strip, pilasters
      ow(0.22, this.roofMat, 0.08, base + 0.15, 0.3);
      ow(0.16, smat, 0.06, base + 1.7, 2.9, stripLen);
      for (let u = 0; u <= units; u++) {
        const along = -len / 2 + 0.5 + (u * (len - 1)) / units;
        ow(0.34, this.trimMat, 0.1, base + 1.8, 3.4, 0.7, along);
      }
      // fascia band + drip edge above the shops
      ow(0.6, this.trimMat, 0.18, base + 3.72, 0.46, len + 0.3);
      ow(0.3, this.roofMat, 0.2, base + 4.02, 0.14, len + 0.3);
      // awning over one shop unit
      if (rng.chance(0.72)) {
        const aMat = rng.pick(this.awningMats);
        const al = Math.max(3, Math.min(7, stripLen / units - 0.6));
        const along = -len / 2 + 0.5 + ((rng.int(0, units - 1) + 0.5) * (len - 1)) / units;
        const tilt = 0.32;
        if (ns) box(aMat, al, 0.08, 1.1, fx + along, base + 3.3, fz + nz * 0.62, nz * tilt, 0);
        else box(aMat, 1.1, 0.08, al, fx + nx * 0.62, base + 3.3, fz + along, 0, -nx * tilt);
      }
      // entrance door with a small canopy
      const dAlong = -len / 2 + 0.5 + ((rng.int(0, units - 1) + 0.5) * (len - 1)) / units;
      ow(0.3, this.roofMat, 0.1, base + 1.25, 2.5, 1.9, dAlong);
      ow(0.34, this.trimMat, 0.1, base + 2.56, 0.14, 2.2, dAlong);
    }
    // horizontal string courses aligned to the facade floor tiles on masonry buildings
    const matKind = FACADE_STYLES[style % FACADE_STYLES.length].mat;
    if ((matKind === 'stone' || matKind === 'concrete' || matKind === 'plaster') && h < 60) {
      for (let y = base + 13.6; y < base + h - 4; y += 13.6) {
        const th = 0.26;
        box(this.trimMat, w + 0.24, 0.24, th, cx, y, cz - d / 2);
        box(this.trimMat, w + 0.24, 0.24, th, cx, y, cz + d / 2);
        box(this.trimMat, th, 0.24, d + 0.24, cx - w / 2, y, cz);
        box(this.trimMat, th, 0.24, d + 0.24, cx + w / 2, y, cz);
      }
    }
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
    const farParts: Mesh[] = [];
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
      farParts.push(m);
    }
    const merged = mergeByMaterial(farParts, 'farSkyline');
    if (merged) {
      merged.isPickable = false;
      merged.freezeWorldMatrix();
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
    const leafParts: Mesh[] = [];
    const woodParts: Mesh[] = [];
    const redParts: Mesh[] = [];
    const darkParts: Mesh[] = [];
    const glassParts: Mesh[] = [];
    const coneParts: Mesh[] = [];
    const litterParts: Mesh[] = [];
    const stopParts: Mesh[] = [];
    const streetParts: Mesh[] = [];
    const onewayParts: Mesh[] = [];

    const addLamp = (x: number, z: number, yaw: number) => {
      const sx = Math.sin(yaw);
      const sz = Math.cos(yaw);
      this.lampHeads.push([x + sx * 2.45, z + sz * 2.45]);
      const base = MeshBuilder.CreateCylinder('lampBase', { diameter: 0.44, height: 0.9, tessellation: 10 }, s);
      base.position.set(x, 0.58, z);
      base.material = this.metalMat;
      metalParts.push(base);
      const pole = MeshBuilder.CreateCylinder('lampPole', { diameterTop: 0.11, diameterBottom: 0.2, height: 7.9, tessellation: 8 }, s);
      pole.position.set(x, 4.9, z);
      pole.material = this.metalMat;
      metalParts.push(pole);
      // raised arm reaching over the road
      const a1 = MeshBuilder.CreateBox('lampArm1', { width: 0.1, height: 0.1, depth: 1.5 }, s);
      a1.position.set(x + sx * 0.62, 9.0, z + sz * 0.62);
      a1.rotation.y = yaw;
      a1.rotation.x = -0.32;
      a1.material = this.metalMat;
      metalParts.push(a1);
      const a2 = MeshBuilder.CreateBox('lampArm2', { width: 0.1, height: 0.1, depth: 1.3 }, s);
      a2.position.set(x + sx * 1.75, 9.28, z + sz * 1.75);
      a2.rotation.y = yaw;
      a2.material = this.metalMat;
      metalParts.push(a2);
      const head = MeshBuilder.CreateBox('lampHead', { width: 0.36, height: 0.14, depth: 0.9 }, s);
      head.position.set(x + sx * 2.45, 9.2, z + sz * 2.45);
      head.rotation.y = yaw;
      head.material = this.metalMat;
      metalParts.push(head);
      const glow = MeshBuilder.CreateBox('lampGlow', { width: 0.3, height: 0.05, depth: 0.74 }, s);
      glow.position.set(x + sx * 2.45, 9.11, z + sz * 2.45);
      glow.rotation.y = yaw;
      glow.material = this.lampMat;
      glowParts.push(glow);
    };

    const addTree = (x: number, z: number) => {
      const h = rng.range(4.4, 6.2);
      const trunk = MeshBuilder.CreateCylinder('treeTrunk', { diameterTop: 0.2, diameterBottom: 0.34, height: h, tessellation: 7 }, s);
      trunk.position.set(x, 0.14 + h / 2, z);
      trunk.material = this.trunkMat;
      trunk.isPickable = false;
      trunkParts.push(trunk);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rng.range(0, 0.8);
        const r = i === 0 ? 0 : rng.range(0.55, 1.0);
        const dia = i === 0 ? 2.9 : rng.range(1.9, 2.6);
        const b = MeshBuilder.CreateSphere('treeLeaf', { diameter: dia, segments: 5 }, s);
        b.position.set(x + Math.cos(a) * r, 0.14 + h + (i === 0 ? 0.6 : rng.range(-0.3, 0.6)), z + Math.sin(a) * r);
        b.scaling.y = 0.82;
        b.material = this.leafMat;
        b.isPickable = false;
        leafParts.push(b);
      }
    };

    const addBench = (x: number, z: number, alongX: boolean, back: number) => {
      // three seat slats, two backrest bars, two metal legs
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 0.17 + back * 0.12;
        const sl = MeshBuilder.CreateBox('benchSeat', { width: alongX ? 2.2 : 0.15, height: 0.05, depth: alongX ? 0.15 : 2.2 }, s);
        sl.position.set(x + (alongX ? 0 : off), 0.6, z + (alongX ? off : 0));
        sl.material = this.woodMat;
        woodParts.push(sl);
      }
      for (const yy of [0.92, 1.12]) {
        const bar = MeshBuilder.CreateBox('benchBack', { width: alongX ? 2.2 : 0.06, height: 0.15, depth: alongX ? 0.06 : 2.2 }, s);
        bar.position.set(x + (alongX ? 0 : back * 0.38), yy, z + (alongX ? back * 0.38 : 0));
        bar.material = this.woodMat;
        woodParts.push(bar);
      }
      for (const e of [-0.9, 0.9]) {
        const leg = MeshBuilder.CreateBox('benchLeg', { width: alongX ? 0.08 : 0.56, height: 0.62, depth: alongX ? 0.56 : 0.08 }, s);
        leg.position.set(x + (alongX ? e : 0), 0.45, z + (alongX ? 0 : e));
        leg.material = this.metalMat;
        metalParts.push(leg);
      }
    };

    const addHydrant = (x: number, z: number) => {
      const body = MeshBuilder.CreateCylinder('hydrant', { diameter: 0.32, height: 0.6, tessellation: 8 }, s);
      body.position.set(x, 0.14 + 0.3, z);
      body.material = this.hydrantMat;
      redParts.push(body);
      const cap = MeshBuilder.CreateSphere('hydrantCap', { diameter: 0.36, segments: 6 }, s);
      cap.position.set(x, 0.14 + 0.64, z);
      cap.material = this.hydrantMat;
      redParts.push(cap);
      const n1 = MeshBuilder.CreateCylinder('hydrantNozzle', { diameter: 0.14, height: 0.5, tessellation: 6 }, s);
      n1.rotation.z = Math.PI / 2;
      n1.position.set(x, 0.14 + 0.42, z);
      n1.material = this.hydrantMat;
      redParts.push(n1);
      const n2 = MeshBuilder.CreateCylinder('hydrantNozzle2', { diameter: 0.2, height: 0.16, tessellation: 6 }, s);
      n2.position.set(x, 0.14 + 0.42, z + 0.2);
      n2.material = this.hydrantMat;
      redParts.push(n2);
      const foot = MeshBuilder.CreateCylinder('hydrantBase', { diameter: 0.4, height: 0.1, tessellation: 8 }, s);
      foot.position.set(x, 0.19, z);
      foot.material = this.metalMat;
      metalParts.push(foot);
    };

    const addBin = (x: number, z: number) => {
      const b = MeshBuilder.CreateCylinder('bin', { diameter: 0.62, height: 0.9, tessellation: 10 }, s);
      b.position.set(x, 0.14 + 0.45, z);
      b.material = this.roofMat;
      darkParts.push(b);
      const rim = MeshBuilder.CreateTorus('binRim', { diameter: 0.68, thickness: 0.1, tessellation: 10 }, s);
      rim.position.set(x, 0.14 + 0.9, z);
      rim.material = this.metalMat;
      metalParts.push(rim);
    };

    const addShelter = (x: number, z: number, alongX: boolean, back: number) => {
      for (const off of [-1.9, 1.9]) {
        const post = MeshBuilder.CreateBox('shelterPost', { width: 0.1, height: 2.5, depth: 0.1 }, s);
        post.position.set(x + (alongX ? off : 0), 0.14 + 1.25, z + (alongX ? 0 : off));
        post.material = this.metalMat;
        metalParts.push(post);
      }
      const roof = MeshBuilder.CreateBox('shelterRoof', { width: alongX ? 4.6 : 1.7, height: 0.1, depth: alongX ? 1.7 : 4.6 }, s);
      roof.position.set(x, 0.14 + 2.58, z);
      roof.material = this.metalMat;
      metalParts.push(roof);
      const glass = MeshBuilder.CreateBox('shelterGlass', { width: alongX ? 4.1 : 0.06, height: 2.0, depth: alongX ? 0.06 : 4.1 }, s);
      glass.position.set(x + (alongX ? 0 : back * 0.75), 0.14 + 1.35, z + (alongX ? back * 0.75 : 0));
      glass.material = this.shopDarkMat;
      glassParts.push(glass);
      const seat = MeshBuilder.CreateBox('shelterSeat', { width: alongX ? 3.2 : 0.42, height: 0.08, depth: alongX ? 0.42 : 3.2 }, s);
      seat.position.set(x + (alongX ? 0 : back * 0.5), 0.14 + 0.52, z + (alongX ? back * 0.5 : 0));
      seat.material = this.woodMat;
      woodParts.push(seat);
    };

    const addMeter = (x: number, z: number) => {
      const pole = MeshBuilder.CreateCylinder('meterPole', { diameter: 0.07, height: 1.15, tessellation: 6 }, s);
      pole.position.set(x, 0.14 + 0.575, z);
      pole.material = this.metalMat;
      metalParts.push(pole);
      const head = MeshBuilder.CreateBox('meterHead', { width: 0.24, height: 0.34, depth: 0.16 }, s);
      head.position.set(x, 0.14 + 1.28, z);
      head.material = this.metalMat;
      metalParts.push(head);
    };

    const addCone = (x: number, z: number) => {
      const c = MeshBuilder.CreateCylinder('cone', { diameterTop: 0.06, diameterBottom: 0.34, height: 0.6, tessellation: 8 }, s);
      c.position.set(x, 0.14 + 0.3, z);
      c.material = this.coneMat;
      coneParts.push(c);
      const band = MeshBuilder.CreateCylinder('coneBand', { diameterTop: 0.13, diameterBottom: 0.19, height: 0.12, tessellation: 8 }, s);
      band.position.set(x, 0.14 + 0.36, z);
      band.material = this.trimMat;
      coneParts.push(band);
      const foot = MeshBuilder.CreateBox('coneFoot', { width: 0.4, height: 0.04, depth: 0.4 }, s);
      foot.position.set(x, 0.16, z);
      foot.material = this.coneMat;
      coneParts.push(foot);
    };

    /* ---- parked bicycles and motorcycles ---- */
    const addBike = (x: number, z: number, yaw: number, motor: boolean) => {
      const y0 = 0.14;
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const put = (parts: Mesh[], m: Mesh, lx: number, ly: number, lz: number) => {
        m.position.set(x + lx * c + lz * sn, y0 + ly, z + lz * c - lx * sn);
        m.rotation.y = yaw + m.rotation.y;
        m.isPickable = false;
        parts.push(m);
      };
      const r = motor ? 0.31 : 0.33;
      for (const wz of [-0.52, 0.52]) {
        const w = MeshBuilder.CreateTorus('bikeWheel', { diameter: r * 2, thickness: motor ? 0.13 : 0.055, tessellation: 14 }, s);
        w.rotation.z = Math.PI / 2;
        put(darkParts, w, 0, r + 0.01, wz);
        if (motor) {
          const hub = MeshBuilder.CreateCylinder('motoHub', { diameter: 0.34, height: 0.12, tessellation: 10 }, s);
          hub.rotation.z = Math.PI / 2;
          put(metalParts, hub, 0, r + 0.01, wz);
        }
      }
      const tube = (ax: number, ay: number, az: number, bx2: number, by2: number, bz2: number, th: number, parts: Mesh[]) => {
        const dx = bx2 - ax;
        const dy = by2 - ay;
        const dz = bz2 - az;
        const len = Math.hypot(dx, dy, dz) || 0.01;
        const wx = dx * c + dz * sn;
        const wz = dz * c - dx * sn;
        const g = new THREE.BoxGeometry(th, th, len);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(wx / len, dy / len, wz / len));
        const m = new Mesh('bikeTube', s, g);
        m.material = motor ? this.metalMat : this.trimMat;
        m.rotationQuaternion = { x: q.x, y: q.y, z: q.z, w: q.w };
        put(parts, m, (ax + bx2) / 2, (ay + by2) / 2, (az + bz2) / 2);
      };
      const frame = motor ? metalParts : metalParts;
      if (motor) {
        tube(0, r, -0.52, 0, 0.82, 0.42, 0.07, frame);
        tube(0, 0.82, 0.42, 0, 0.36, 0.08, 0.08, frame);
        tube(0, 0.36, 0.08, 0, r, -0.52, 0.08, frame);
        tube(0, 0.82, 0.42, 0, 0.98, 0.44, 0.05, frame);
        const bar = MeshBuilder.CreateBox('motoBar', { width: 0.62, height: 0.045, depth: 0.045 }, s);
        put(frame, bar, 0, 0.98, 0.44);
        const tank = MeshBuilder.CreateSphere('motoTank', { diameter: 1, segments: 6 }, s);
        tank.scaling.set(0.32, 0.26, 0.52);
        put(darkParts, tank, 0, 0.78, 0.16);
        const seat = MeshBuilder.CreateBox('motoSeat', { width: 0.28, height: 0.1, depth: 0.62 }, s);
        put(darkParts, seat, 0, 0.76, -0.26);
        const pipe = MeshBuilder.CreateCylinder('motoPipe', { diameter: 0.075, height: 0.9, tessellation: 8 }, s);
        pipe.rotation.x = Math.PI / 2 - 0.12;
        put(metalParts, pipe, 0.17, 0.32, -0.42);
      } else {
        tube(0, r, -0.52, 0, 0.62, -0.06, 0.035, frame);
        tube(0, r, -0.52, 0, 0.36, 0.06, 0.03, frame);
        tube(0, 0.36, 0.06, 0, 0.94, 0.34, 0.04, frame);
        tube(0, 0.62, -0.06, 0, 0.94, 0.34, 0.035, frame);
        tube(0, 0.36, 0.06, 0, 0.62, -0.06, 0.035, frame);
        tube(0, 0.94, 0.34, 0, r, 0.52, 0.03, frame);
        const bar = MeshBuilder.CreateBox('bikeBar', { width: 0.5, height: 0.03, depth: 0.03 }, s);
        put(frame, bar, 0, 1.0, 0.32);
        const seat = MeshBuilder.CreateBox('bikeSeat', { width: 0.14, height: 0.06, depth: 0.26 }, s);
        put(darkParts, seat, 0, 0.95, -0.2);
        const basket = MeshBuilder.CreateBox('bikeBasket', { width: 0.32, height: 0.22, depth: 0.26 }, s);
        put(darkParts, basket, 0, 0.92, 0.5);
      }
    };

    const addLeaf = (x: number, z: number, onWalk: boolean) => {
      const lf = MeshBuilder.CreateGround('leaf', { width: 0.1 + rng.range(0, 0.12), height: 0.07 + rng.range(0, 0.08) }, s);
      lf.position.set(x, (onWalk ? 0.145 : 0.041) + 0.002, z);
      lf.rotation.y = rng.range(0, 6.28);
      lf.isPickable = false;
      lf.material = this.leafMat;
      litterParts.push(lf);
    };

    const addMailbox = (x: number, z: number, yaw: number) => {
      const pole = MeshBuilder.CreateCylinder('mailPole', { diameter: 0.09, height: 0.95, tessellation: 6 }, s);
      pole.position.set(x, 0.14 + 0.475, z);
      pole.material = this.metalMat;
      pole.isPickable = false;
      metalParts.push(pole);
      const body = MeshBuilder.CreateBox('mailBox', { width: 0.52, height: 0.44, depth: 0.4 }, s);
      body.position.set(x, 0.14 + 1.14, z);
      body.rotation.y = yaw;
      body.material = this.metalMat;
      body.isPickable = false;
      metalParts.push(body);
      const top = MeshBuilder.CreateCylinder('mailTop', { diameter: 0.4, height: 0.52, tessellation: 10 }, s);
      top.rotation.z = Math.PI / 2;
      top.rotation.y = yaw;
      top.position.set(x, 0.14 + 1.36, z);
      top.material = this.metalMat;
      top.isPickable = false;
      metalParts.push(top);
      const flag = MeshBuilder.CreateBox('mailFlag', { width: 0.03, height: 0.2, depth: 0.12 }, s);
      flag.position.set(x + Math.cos(yaw) * 0.28, 0.14 + 1.32, z - Math.sin(yaw) * 0.28);
      flag.material = this.hydrantMat;
      flag.isPickable = false;
      redParts.push(flag);
    };

    this.signTex = createSignTextures(s);
    const signMat = (tex: SignTextures['stop'], name: string): StandardMaterial => {
      const m = new StandardMaterial(name, s);
      m.disableLighting = true;
      m.diffuseTexture = tex;
      m.diffuseColor = new Color3(0.94, 0.94, 0.94);
      m.emissiveTexture = tex;
      m.emissiveColor = new Color3(0.12, 0.12, 0.12);
      m.backFaceCulling = true;
      m.useEmissiveAsIllumination = true;
      m.specularColor = new Color3(0, 0, 0);
      return m;
    };
    const stopMat = signMat(this.signTex.stop, 'signStop');
    const streetMat = signMat(this.signTex.streets[0], 'signStreet');
    const onewayMat = signMat(this.signTex.oneway, 'signOneway');
    const addPole = (x: number, z: number, h: number) => {
      const p = MeshBuilder.CreateCylinder('signPole', { diameter: 0.07, height: h, tessellation: 6 }, s);
      p.position.set(x, 0.14 + h / 2, z);
      p.material = this.metalMat;
      p.isPickable = false;
      metalParts.push(p);
    };
    // Signs are printed on two back-to-back faces so the text reads correctly from both sides.
    const addSignFace = (name: string, w: number, h: number, x: number, y: number, z: number, yaw: number, mat: StandardMaterial, parts: Mesh[]) => {
      for (const back of [0, 1]) {
        const pl = MeshBuilder.CreatePlane(name, { width: w, height: h }, s);
        // flip U so the text reads left-to-right from the side the face points to
        const uv = pl.getVerticesData('uv');
        if (uv) {
          for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i];
          pl.updateVerticesData('uv', uv);
        }
        const nx = Math.sin(yaw + (back ? Math.PI : 0));
        const nz = Math.cos(yaw + (back ? Math.PI : 0));
        pl.position.set(x + nx * 0.012, y, z + nz * 0.012);
        pl.rotation.y = yaw + (back ? Math.PI : 0);
        pl.material = mat;
        pl.isPickable = false;
        parts.push(pl);
      }
    };
    const addStopSign = (x: number, z: number, yaw: number) => {
      addPole(x, z, 2.5);
      addSignFace('stopSign', 0.72, 0.72, x, 0.14 + 2.55, z, yaw, stopMat, stopParts);
    };
    const addStreetSign = (x: number, z: number, yaw: number) => {
      addPole(x, z, 3.1);
      addSignFace('streetSign', 1.5, 0.38, x, 0.14 + 3.05, z, yaw, streetMat, streetParts);
    };
    const addOneWay = (x: number, z: number, yaw: number) => {
      addPole(x, z, 2.3);
      addSignFace('onewaySign', 1.1, 0.36, x, 0.14 + 2.32, z, yaw, onewayMat, onewayParts);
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

        // street trees on the sidewalks, clear of the palms
        if (rng.chance(0.85)) addTree(x0 + 30 + rng.range(-3, 3), z0 + 10.2);
        if (rng.chance(0.85)) addTree(x0 + 90 + rng.range(-3, 3), z0 + P - 10.2);
        if (rng.chance(0.85)) addTree(x0 + 10.2, z0 + 88 + rng.range(-3, 3));
        if (rng.chance(0.85)) addTree(x0 + P - 10.2, z0 + 32 + rng.range(-3, 3));

        // benches facing the road
        if (rng.chance(0.6)) {
          const side = rng.int(0, 3);
          const t = rng.range(32, 52);
          if (side === 0) addBench(x0 + t, z0 + 10.4, true, 1);
          else if (side === 1) addBench(x0 + t, z0 + P - 10.4, true, -1);
          else if (side === 2) addBench(x0 + 10.4, z0 + t, false, 1);
          else addBench(x0 + P - 10.4, z0 + t, false, -1);
        }
        // trash bins near corners
        if (rng.chance(0.7)) addBin(x0 + 13 + rng.range(0, 3), z0 + 10.2);
        if (rng.chance(0.4)) addBin(x0 + P - 13 - rng.range(0, 3), z0 + P - 10.2);
        // fire hydrants
        if (rng.chance(0.5)) addHydrant(x0 + 104 + rng.range(-4, 4), z0 + 10.4);
        else if (rng.chance(0.5)) addHydrant(x0 + 10.4, z0 + 104 + rng.range(-4, 4));
        // parking meters along the kerbs
        for (const t of [34, 56, 78]) {
          if (rng.chance(0.55)) addMeter(x0 + 9.2, z0 + t + rng.range(-1.5, 1.5));
          if (rng.chance(0.55)) addMeter(x0 + P - 9.2, z0 + t + rng.range(-1.5, 1.5));
        }
        // bus shelters on some long sides
        const tag = (bx * 3 + bz * 5) % 9;
        if (tag === 3) addShelter(x0 + mid + 26, z0 + 10.4, true, 1);
        else if (tag === 5) addShelter(x0 + 10.4, z0 + mid + 26, false, 1);
        else if (tag === 7) addShelter(x0 + mid - 26, z0 + P - 10.4, true, -1);
        // a few traffic cones
        if (rng.chance(0.25)) addCone(x0 + rng.range(16, 104), z0 + (rng.chance(0.5) ? 9.0 : P - 9.0));
        // parked bicycles and a motorcycle beside the kerb
        const parkT = rng.range(36, 84);
        if (rng.chance(0.65)) {
          const side = rng.int(0, 3);
          const lean = -0.14;
          if (side === 0) {
            addBike(x0 + parkT, z0 + 10.6, Math.PI / 2 + lean, false);
            if (rng.chance(0.5)) addBike(x0 + parkT + 0.7, z0 + 10.6, Math.PI / 2 - lean, false);
            if (rng.chance(0.35)) addBike(x0 + parkT + 1.9, z0 + 10.9, Math.PI / 2 + 0.3, true);
          } else if (side === 1) {
            addBike(x0 + parkT, z0 + P - 10.6, Math.PI / 2 + lean, false);
            if (rng.chance(0.35)) addBike(x0 + parkT + 1.6, z0 + P - 10.9, Math.PI / 2 - 0.3, true);
          } else if (side === 2) {
            addBike(x0 + 10.6, z0 + parkT, lean, false);
            if (rng.chance(0.5)) addBike(x0 + 10.6, z0 + parkT + 0.7, -lean, false);
          } else {
            addBike(x0 + P - 10.6, z0 + parkT, lean, true);
          }
        }
        // a mailbox on the corner
        if (rng.chance(0.45)) addMailbox(x0 + 12.2, z0 + P - 12.2, rng.chance(0.5) ? 0 : Math.PI / 2);
        // leaves and litter drifted against the kerb
        const leaves = this.quality === 'high' ? 4 : 2;
        for (let k = 0; k < leaves; k++) {
          const onWalk = rng.chance(0.7);
          const edge = (onWalk ? 8.8 : 7.2) + rng.range(0, 0.9);
          const along = rng.range(14, 106);
          const which = rng.int(0, 3);
          if (which === 0) addLeaf(x0 + along, z0 + edge, onWalk);
          else if (which === 1) addLeaf(x0 + along, z0 + P - edge, onWalk);
          else if (which === 2) addLeaf(x0 + edge, z0 + along, onWalk);
          else addLeaf(x0 + P - edge, z0 + along, onWalk);
        }
      }
    }
    // street signs at every junction: stop signs on two corners, a street name plate and one-way boards
    for (let ix = 0; ix < NODES; ix++) {
      for (let iz = 0; iz < NODES; iz++) {
        const nx = nodePos(ix);
        const nz = nodePos(iz);
        const o = ROAD_HALF + 1.1;
        addStreetSign(nx + o, nz + o, 0);
        if ((ix + iz) % 2 === 0) {
          addStopSign(nx - o, nz + o, 0);
          addStopSign(nx + o, nz - o, Math.PI / 2);
        } else {
          addStopSign(nx - o, nz - o, 0);
          addOneWay(nx - o, nz + o, Math.PI / 2);
          addOneWay(nx + o, nz - o, -Math.PI / 2);
        }
      }
    }
    // traffic cones around the parking lot corners
    {
      const lx0 = 4 * P - HALF;
      const lz0 = 1 * P - HALF;
      for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        addCone(lx0 + P / 2 + ox * (P / 2 - 6.4), lz0 + P / 2 + oz * (P / 2 - 6.4));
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
      this.palmPartsSplit(trunkParts, frondParts, px, pz, 0.14, height);
    }

    const merges: [Mesh[], string][] = [
      [metalParts, 'streetMetal'],
      [glowParts, 'streetLamps'],
      [trunkParts, 'treeTrunks'],
      [frondParts, 'palmFronds'],
      [leafParts, 'treeLeaves'],
      [woodParts, 'streetWood'],
      [redParts, 'hydrants'],
      [darkParts, 'streetDark'],
      [glassParts, 'shelterGlass'],
      [coneParts, 'cones'],
      [litterParts, 'leaves'],
      [stopParts, 'stopSigns'],
      [streetParts, 'streetSigns'],
      [onewayParts, 'onewaySigns'],
    ];
    for (const [arr, name] of merges) {
      const m = merge(arr, name);
      if (m) {
        m.isPickable = false;
        m.freezeWorldMatrix();
      }
    }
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

  /* ------------------------------ puddles + lamp pools ------------------------------ */

  /** Static merged puddle decals along kerbs and road low spots; they mirror the sky at night and when wet. */
  private buildPuddles() {
    const s = this.scene;
    const rng = makeRng(8801);
    const mat = new StandardMaterial('puddle', s);
    mat.diffuseTexture = createPuddleTexture(s);
    // Pass 11: lighter, more transparent wet sheen so daytime puddles mirror the sky instead of reading as dark holes
    mat.diffuseColor = new Color3(0.4, 0.44, 0.52);
    mat.specularColor = new Color3(0.85, 0.9, 1);
    mat.specularPower = 300;
    mat.alpha = 0.3;
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.emissiveColor = new Color3(0.035, 0.042, 0.06);
    this.puddleMat = mat;
    if (this.roadCube) mat.reflectionTexture = this.roadCube;
    const parts: Mesh[] = [];
    const want = this.quality === 'high' ? 64 : 32;
    const put = (x: number, z: number, size: number, y: number) => {
      const p = MeshBuilder.CreateGround('puddle', { width: 1, height: 1 }, s);
      p.position.set(x, y, z);
      p.rotation.y = rng.range(0, 6.28);
      p.scaling.set(size * rng.range(0.8, 1.5), 1, size * rng.range(0.55, 1.0));
      p.material = mat;
      p.isPickable = false;
      parts.push(p);
    };
    const perBlock = Math.ceil(want / (N * N));
    for (let bx = 0; bx < N; bx++) {
      for (let bz = 0; bz < N; bz++) {
        const x0 = bx * P - HALF;
        const z0 = bz * P - HALF;
        for (let k = 0; k < perBlock; k++) {
          const side = rng.int(0, 3);
          const along = rng.range(16, 104);
          const off = ROAD_HALF - rng.range(0.9, 3.4);
          const sz = rng.range(2.6, 5.2);
          if (side === 0) put(x0 + along, z0 + off, sz, 0.043);
          else if (side === 1) put(x0 + along, z0 + P - off, sz, 0.043);
          else if (side === 2) put(x0 + off, z0 + along, sz, 0.043);
          else put(x0 + P - off, z0 + along, sz, 0.043);
        }
      }
    }
    // parking lot puddles
    const lx0 = 4 * P - HALF;
    const lz0 = 1 * P - HALF;
    for (let k = 0; k < 6; k++) put(lx0 + rng.range(22, 98), lz0 + rng.range(22, 98), rng.range(3, 6), 0.155);
    const m = merge(parts, 'puddles');
    if (m) {
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
  }

  /** Additive warm light pools under the street lamps; they only read at dusk and night. */
  private buildLampPools() {
    const s = this.scene;
    const mat = new StandardMaterial('lampPool', s);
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
    const parts: Mesh[] = [];
    for (const [lx, lz] of this.lampHeads) {
      const p = MeshBuilder.CreateGround('lampPool', { width: 10.5, height: 10.5 }, s);
      p.position.set(lx, 0.04, lz);
      p.material = mat;
      p.isPickable = false;
      parts.push(p);
    }
    const m = merge(parts, 'lampPools');
    if (m) {
      m.isPickable = false;
      m.freezeWorldMatrix();
    }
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
    const e = 0.05 + night * 1.35;
    for (const m of this.facadeMats) m.emissiveColor.set(e, e, e);
    // tower curtain-wall glass: windows stay dark glass by day and warm lit interiors at night
    const cw = (this as any).cityWindows as { window: StandardMaterial; windowLit: StandardMaterial } | undefined;
    if (cw) {
      const day = 1 - night;
      cw.window.emissiveColor.set(0.02 + night * 0.07, 0.03 + night * 0.1, 0.05 + night * 0.16);
      cw.window.diffuseColor.set(0.1 + day * 0.08, 0.16 + day * 0.1, 0.25 + day * 0.12);
      cw.windowLit.emissiveColor.set(0.05 + night * 1.3, 0.04 + night * 0.92, 0.02 + night * 0.42);
      cw.windowLit.diffuseColor.set(0.2 + night * 0.65, 0.19 + night * 0.5, 0.16 + night * 0.3);
    }
    // lawns and hedges darken at night so the park does not glow
    for (const gm of this.grassMats) gm.diffuseColor.set(0.04 * (1 - night * 0.62), 0.11 * (1 - night * 0.62), 0.06 * (1 - night * 0.62));
    // warm shop windows and lamps come on with the night
    const sh = 0.05 + night * 0.95;
    this.shopLitMat.emissiveColor.set(0.35 + 0.95 * sh, 0.28 + 0.72 * sh, 0.18 + 0.42 * sh);
    this.shopDarkMat.emissiveColor.set(0.08 + 0.16 * night, 0.1 + 0.2 * night, 0.14 + 0.28 * night);
    this.lampMat.emissiveColor.set(2.0 * (0.3 + night), 1.5 * (0.3 + night), 0.85 * (0.3 + night));

    /* ---------------- weather + wet streets ---------------- */
    const cam = this.scene.activeCamera;
    const fx = cam ? cam.position.x : this.spawn.x;
    const fz = cam ? cam.position.z : this.spawn.z;
    const camY = cam ? cam.position.y : 4;
    const rain = this.weather.update(dt, night, fx, fz, camY);
    this.rain = rain;
    setEnvRain(rain);
    const wet = rain; // 0 dry .. 1 soaked
    // roads get darker, glossier and mirror the sky more as they get wet
    this.asphaltMat.specularPower = 72 + 84 * wet;
    this.asphaltMat.diffuseColor.set(0.56 - 0.18 * wet, 0.57 - 0.18 * wet, 0.62 - 0.17 * wet);
    this.junctionMat.specularPower = 84 + 72 * wet;
    this.junctionMat.diffuseColor.set(0.56 - 0.18 * wet, 0.57 - 0.18 * wet, 0.62 - 0.17 * wet);
    this.sidewalkMat.specularPower = 56 + 70 * wet;
    this.sidewalkMat.diffuseColor.set(0.74 - 0.12 * wet, 0.73 - 0.12 * wet, 0.72 - 0.11 * wet);
    this.groundMat.specularPower = 70 + 60 * wet;
    if (this.roadCube) this.roadCube.level = 0.3 + 0.5 * wet;
    if (this.puddleMat) {
      this.puddleMat.alpha = 0.1 + 0.55 * wet + night * 0.08;
      this.puddleMat.specularPower = 220 + 100 * wet;
      this.puddleMat.diffuseColor.set(0.17, 0.19, 0.24);
    }
    // lamp pools fade in at night and glow a little stronger on wet ground
    if (this.poolMat) {
      const pk = (0.06 + night * 0.94) * (1 + wet * 0.35);
      this.poolMat.emissiveColor.set(0.62 * pk, 0.47 * pk, 0.27 * pk);
    }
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
    const lz0 = 3 * P - HALF;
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

  /** Push a walking circle out of solid street props. */
  collideProps(px: number, pz: number, r: number): { x: number; z: number; nx: number; nz: number; hit: boolean } {
    let x = px;
    let z = pz;
    let nx = 0;
    let nz = 0;
    let hit = false;
    const cs = this.streetColliders;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      const dx = x - c.x;
      const dz = z - c.z;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
      const rr = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      hit = true;
      const d = Math.sqrt(d2);
      if (d > 1e-4) {
        const pen = rr - d;
        const ux = dx / d;
        const uz = dz / d;
        x += ux * pen;
        z += uz * pen;
        nx += ux * pen;
        nz += uz * pen;
      } else {
        x += rr;
        nx += rr;
      }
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

Object.assign(World.prototype, CityDesign);
Object.assign(World.prototype, LondonCity);
