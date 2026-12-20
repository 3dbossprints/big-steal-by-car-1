import {
  Color3,
  Color4,
  CubeTexture,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  type ShadowGenerator,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { clamp, lerp } from './constants';
import { createEnvCube, type RGB } from './textures';

interface EnvKey {
  h: number;
  top: RGB;
  mid: RGB;
  hor: RGB;
  gnd: RGB;
  sun: RGB;
  sunI: number;
  hemi: number;
  night: number;
  fog: number;
  amb: RGB;
}

const NIGHT: Omit<EnvKey, 'h'> = {
  top: [4, 6, 22],
  mid: [10, 14, 40],
  hor: [26, 22, 62],
  gnd: [8, 8, 20],
  sun: [120, 150, 255],
  sunI: 0.42,
  hemi: 0.42,
  night: 1,
  fog: 0.00125,
  amb: [16, 18, 40],
};

const DAY: Omit<EnvKey, 'h'> = {
  top: [38, 104, 200],
  mid: [96, 160, 225],
  hor: [220, 205, 190],
  gnd: [60, 62, 74],
  sun: [255, 240, 214],
  sunI: 1.55,
  hemi: 0.85,
  night: 0,
  fog: 0.00065,
  amb: [70, 78, 96],
};

const KEYS: EnvKey[] = [
  { h: 0, ...NIGHT },
  { h: 5.0, ...NIGHT },
  {
    h: 6.4,
    top: [40, 52, 118],
    mid: [160, 92, 128],
    hor: [255, 142, 90],
    gnd: [50, 36, 44],
    sun: [255, 160, 104],
    sunI: 1.0,
    hemi: 0.56,
    night: 0.42,
    fog: 0.0011,
    amb: [56, 48, 72],
  },
  {
    h: 8.2,
    ...DAY,
    top: [50, 118, 206],
    mid: [110, 170, 230],
    hor: [225, 212, 196],
  },
  { h: 16.2, ...DAY },
  {
    h: 17.5,
    top: [58, 76, 158],
    mid: [218, 106, 114],
    hor: [255, 150, 76],
    gnd: [54, 38, 48],
    sun: [255, 162, 84],
    sunI: 1.4,
    hemi: 0.64,
    night: 0.12,
    fog: 0.00105,
    amb: [62, 50, 74],
  },
  {
    h: 18.5,
    top: [36, 38, 108],
    mid: [196, 72, 118],
    hor: [255, 116, 74],
    gnd: [44, 30, 52],
    sun: [255, 116, 72],
    sunI: 1.1,
    hemi: 0.54,
    night: 0.34,
    fog: 0.0012,
    amb: [56, 44, 78],
  },
  {
    h: 19.5,
    top: [14, 14, 58],
    mid: [74, 30, 84],
    hor: [162, 58, 92],
    gnd: [22, 16, 40],
    sun: [190, 96, 150],
    sunI: 0.55,
    hemi: 0.44,
    night: 0.8,
    fog: 0.00125,
    amb: [34, 30, 62],
  },
  { h: 20.6, ...NIGHT },
  { h: 24, ...NIGHT },
];

export interface EnvState {
  hour: number;
  phase: string;
  night: number;
  sunDir: Vector3; // direction from origin TOWARDS the sun
  top: RGB;
  mid: RGB;
  hor: RGB;
  gnd: RGB;
  sun: RGB;
  sunI: number;
  hemi: number;
  fog: number;
  amb: RGB;
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function c3(rgb: RGB, k = 1): Color3 {
  return new Color3((rgb[0] / 255) * k, (rgb[1] / 255) * k, (rgb[2] / 255) * k);
}

export class Environment {
  sun: DirectionalLight;
  hemi: HemisphericLight;
  state: EnvState;
  private skyMat: StandardMaterial;
  private skyTex: DynamicTexture;
  private sunMesh: Mesh;
  private sunMat: StandardMaterial;
  private envCubes: CubeTexture[] = [];
  private envTimer = 0;
  private skyTimer = 99;
  private lastEnvKey = '';
  focus = new Vector3(0, 0, 0);
  private scene: Scene;
  private shadow: ShadowGenerator | null;

  constructor(scene: Scene, shadow: ShadowGenerator | null) {
    this.scene = scene;
    this.shadow = shadow;
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0011;

    this.hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), scene);
    this.hemi.intensity = 0.6;
    this.sun = new DirectionalLight('sun', new Vector3(-0.4, -0.6, 0.3), scene);
    this.sun.intensity = 1.2;
    this.sun.position = new Vector3(80, 140, -60);
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = 520;
    this.sun.shadowFrustumSize = 250;
    this.sun.autoUpdateExtends = false;
    this.sun.autoCalcShadowZBounds = false;

    // sky dome
    this.skyTex = new DynamicTexture('skyTex', { width: 64, height: 512 }, scene, false);
    this.skyTex.wrapU = 0;
    this.skyTex.wrapV = 0;
    this.skyMat = new StandardMaterial('skyMat', scene);
    this.skyMat.emissiveTexture = this.skyTex;
    this.skyMat.disableLighting = true;
    this.skyMat.fogEnabled = false;
    this.skyMat.backFaceCulling = false;
    this.skyMat.specularColor = new Color3(0, 0, 0);
    this.skyMat.diffuseColor = new Color3(0, 0, 0);
    const sky = MeshBuilder.CreateSphere('skyDome', { diameter: 10, segments: 12, sideOrientation: Mesh.BACKSIDE }, scene);
    sky.scaling.setAll(1500);
    sky.infiniteDistance = true;
    sky.material = this.skyMat;
    sky.isPickable = false;
    sky.applyFog = false;
    sky.renderingGroupId = 0;

    // sun disc
    this.sunMat = new StandardMaterial('sunMat', scene);
    this.sunMat.disableLighting = true;
    this.sunMat.fogEnabled = false;
    this.sunMat.diffuseColor = new Color3(0, 0, 0);
    this.sunMat.specularColor = new Color3(0, 0, 0);
    this.sunMesh = MeshBuilder.CreateSphere('sunDisc', { diameter: 70, segments: 10 }, scene);
    this.sunMesh.material = this.sunMat;
    this.sunMesh.isPickable = false;
    this.sunMesh.applyFog = false;

    this.state = Environment.compute(18.1);
    this.apply(18.1, true);
  }

  static compute(hour: number): EnvState {
    let h = ((hour % 24) + 24) % 24;
    let a = KEYS[0];
    let b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (h >= KEYS[i].h && h <= KEYS[i + 1].h) {
        a = KEYS[i];
        b = KEYS[i + 1];
        break;
      }
    }
    const t = b.h === a.h ? 0 : (h - a.h) / (b.h - a.h);
    // sun path: rises 06:00 in the east (+X), sets 19:00 in the west (-X)
    const dayT = (h - 6) / 13; // 0..1 between sunrise and sunset
    const elev = Math.sin(dayT * Math.PI) * 1.15; // radians-ish
    let sx: number;
    let sy: number;
    let sz: number;
    if (dayT > 0 && dayT < 1) {
      sx = Math.cos(dayT * Math.PI) * Math.cos(elev);
      sy = Math.sin(elev);
      sz = 0.35 * Math.cos(elev);
    } else {
      // moon: fixed direction high in the sky for a little rim light at night
      sx = -0.45;
      sy = 0.72;
      sz = 0.52;
    }
    const len = Math.hypot(sx, sy, sz) || 1;
    const sd = new Vector3(sx / len, sy / len, sz / len);
    const phase = h >= 5 && h < 7.2 ? 'Dawn' : h >= 7.2 && h < 17 ? 'Day' : h >= 17 && h < 19.2 ? 'Sunset' : h >= 19.2 && h < 20.6 ? 'Dusk' : 'Night';
    return {
      hour: h,
      phase,
      night: lerp(a.night, b.night, t),
      sunDir: sd,
      top: mixRgb(a.top, b.top, t),
      mid: mixRgb(a.mid, b.mid, t),
      hor: mixRgb(a.hor, b.hor, t),
      gnd: mixRgb(a.gnd, b.gnd, t),
      sun: mixRgb(a.sun, b.sun, t),
      sunI: lerp(a.sunI, b.sunI, t),
      hemi: lerp(a.hemi, b.hemi, t),
      fog: lerp(a.fog, b.fog, t),
      amb: mixRgb(a.amb, b.amb, t),
    };
  }

  update(hour: number, dt: number, focusX: number, focusZ: number) {
    this.focus.set(focusX, 0, focusZ);
    this.apply(hour, false);
    this.skyTimer += dt;
    if (this.skyTimer > 0.35) {
      this.skyTimer = 0;
      this.drawSky();
    }
    this.envTimer += dt;
    if (this.envTimer > 1.4) {
      this.envTimer = 0;
      const st = this.state;
      const key = st.top.map((v) => Math.round(v / 12)).join(',') + '|' + st.hor.map((v) => Math.round(v / 12)).join(',') + '|' + st.sunI.toFixed(1);
      if (key !== this.lastEnvKey) {
        this.lastEnvKey = key;
        this.refreshEnvCube();
      }
    }
  }

  /** Called with fresh sky-reflection cubes (roads, water, car paint) whenever the sky colours change. */
  onCubes: ((road: CubeTexture, water: CubeTexture, car: CubeTexture) => void) | null = null;

  refreshNow() {
    this.lastEnvKey = '';
    this.refreshEnvCube();
  }

  private refreshEnvCube() {
    try {
      const st = this.state;
      const road = createEnvCube(this.scene, st.top, st.hor, st.gnd, st.sun, 0.72);
      const water = createEnvCube(this.scene, st.top, st.hor, st.gnd, st.sun, 0.72);
      const car = createEnvCube(this.scene, st.top, st.hor, st.gnd, st.sun, 0.72);
      road.level = 0.34;
      water.level = 0.95;
      car.level = 0.42;
      const old = this.envCubes;
      this.envCubes = [road, water, car];
      this.onCubes?.(road, water, car);
      if (old.length) {
        setTimeout(() => {
          for (const c of old) {
            try {
              c.dispose();
            } catch {
              /* ignore */
            }
          }
        }, 400);
      }
    } catch (e) {
      console.warn('[BSC] env cube failed', e);
    }
  }

  private drawSky() {
    const st = this.state;
    const ctx = this.skyTex.getContext() as unknown as CanvasRenderingContext2D;
    const H = 512;
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    const c = (rgb: RGB) => `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
    // v=0.5 is the horizon; squeeze the gradient near it so the sky shows colour above the skyline
    gr.addColorStop(0, c(st.top));
    gr.addColorStop(0.33, c(st.top));
    gr.addColorStop(0.435, c(st.mid));
    gr.addColorStop(0.495, c(st.hor));
    gr.addColorStop(0.505, c(st.hor));
    gr.addColorStop(0.54, c(st.gnd));
    gr.addColorStop(1, c(st.gnd));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, H);
    this.skyTex.update(false);
  }

  private apply(hour: number, force: boolean) {
    const st = Environment.compute(hour);
    this.state = st;
    const sd = st.sunDir;
    // the light comes from the sun (or moon) direction
    const shadowDir = sd.clone();
    if (shadowDir.y < 0.32) {
      shadowDir.y = 0.32;
      shadowDir.normalize();
    }
    this.sun.direction.set(-shadowDir.x, -shadowDir.y, -shadowDir.z);
    this.sun.position.set(this.focus.x + shadowDir.x * 190, shadowDir.y * 190, this.focus.z + shadowDir.z * 190);
    this.sun.intensity = st.sunI;
    this.sun.diffuse = c3(st.sun);
    this.sun.specular = c3(st.sun);
    this.hemi.intensity = st.hemi;
    this.hemi.diffuse = c3(st.mid, 0.9);
    this.hemi.groundColor = c3(st.gnd, 1.1);
    this.scene.fogDensity = st.fog;
    this.scene.fogColor = c3(st.hor, 0.82);
    this.scene.ambientColor = c3(st.amb, 0.35);
    this.scene.clearColor = new Color4(st.hor[0] / 255, st.hor[1] / 255, st.hor[2] / 255, 1);
    // sun disc: only visible above the horizon
    const visible = sd.y > 0.015;
    this.sunMesh.setEnabled(visible);
    if (visible) {
      this.sunMesh.position.set(this.focus.x + sd.x * 1100, sd.y * 1100, this.focus.z + sd.z * 1100);
      const k = 3.2;
      this.sunMat.emissiveColor.set((st.sun[0] / 255) * k, (st.sun[1] / 255) * k, (st.sun[2] / 255) * k);
    }
    if (force) {
      this.drawSky();
      this.skyTimer = 0;
      this.refreshEnvCube();
      this.envTimer = 0;
    }
    void clamp;
  }
}

export function qualityPipeline(scene: Scene, camera: import('@babylonjs/core').Camera): void {
  void scene;
  void camera;
}
