/* Needle Engine core layer for Great Vehicle Heist.
   Runs the game on a Needle Engine context (three.js under the hood) without a GLB asset.
   The game world uses left-handed game coordinates; everything is drawn under a mirrored root. */
import { Context, onUpdate } from '@needle-tools/engine';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Color3, Color4, Vector3 } from './needleMath';

/** Final colour grade (pass 11, research-led): gentle saturation/contrast lift, warm highlights and
 *  cool shadows (split-tone), a soft filmic S-curve and a light vignette. Runs in both quality modes. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    vignette: { value: 0.3 },
    saturation: { value: 1.16 },
    contrast: { value: 1.08 },
    grain: { value: 0.014 },
    time: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float vignette; uniform float saturation; uniform float contrast; uniform float grain; uniform float time; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb = (c.rgb - 0.5) * contrast + 0.5;
      // gentle filmic S-curve: richer midtones, softer highlights
      vec3 hi = clamp(c.rgb, 0.0, 1.0);
      vec3 sc = hi * hi * (3.0 - 2.0 * hi);
      c.rgb = mix(c.rgb, sc, 0.2);
      // split-tone: warm sunlit highlights, cool shadows
      float hiM = smoothstep(0.42, 0.95, l);
      c.rgb += vec3(0.018, 0.006, -0.014) * hiM;
      // lift the deepest shadows a touch toward cool blue
      float sh = 1.0 - smoothstep(0.0, 0.32, l);
      c.rgb += vec3(-0.004, 0.004, 0.014) * sh;
      // fine animated film grain
      float n = fract(sin(dot(vUv * vec2(1733.0, 977.0) + fract(time) * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * grain * (1.0 - l * 0.6);
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.95, 0.28, length(q * vec2(1.05, 1.25)));
      c.rgb *= mix(1.0, v, vignette);
      gl_FragColor = vec4(c.rgb, 1.0);
    }`,
};

const SRGB = THREE.SRGBColorSpace;
/** Convert a game colour (sRGB-like values, HDR values stay linear) into a three.js colour. */
export function setGameColor(out: THREE.Color, c: { r: number; g: number; b: number }): void {
  out.setRGB(c.r, c.g, c.b, SRGB);
}
function gameColor(c: { r: number; g: number; b: number }): THREE.Color {
  return new THREE.Color().setRGB(c.r, c.g, c.b, SRGB);
}

/* ------------------------------------------------------------------ */
/* Engine: one Needle Engine context per game                           */
/* ------------------------------------------------------------------ */

export class Engine {
  context: Context;
  renderer!: THREE.WebGLRenderer;
  scene!: Scene;
  dom: HTMLElement;
  physics: { step(dt: number): void } | null = null;
  private loop: (() => void) | null = null;
  private unsub: (() => void) | null = null;
  private booted = false;
  private disposed = false;
  private pixelRatio = 1;
  private bootQuality: 'high' | 'low';
  private threeCam: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private grade: ShaderPass | null = null;
  /* adaptive quality (drops resolution / bloom / shadows when frames get slow, restores when fast again) */
  adaptive = true;
  qualityLevel = 0;
  private qualityMode: 'high' | 'low' = 'high';
  private static PR_LADDER = [1, 0.85, 0.72, 0.62, 0.5];
  private minLevel = 0;
  private adaptT = 0;
  private adaptFrames = 0;
  private slowT = 0;
  private fastT = 0;
  private lastAdapt = 0;
  private fps = 60;
  private shadowsOn = true;

  constructor(canvas: HTMLCanvasElement, quality: 'high' | 'low') {
    this.dom = (canvas.parentElement || document.body) as HTMLElement;
    this.dom.classList.add('needle-host');
    // Reuse the game's existing canvas for Needle's renderer.
    this.threeCam = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 2800);
    const dpr = window.devicePixelRatio || 1;
    this.dom.style.setProperty('--gvh-pr', String(Math.min(1.5, dpr)));
    // Pass 8: high quality targets an 8 GB+ machine, so it supersamples above native on standard
    // displays (1.25x at 1080p) and up to 2x on hi-dpi screens. Low keeps the old cap.
    this.pixelRatio = quality === 'high' ? Math.min(2, Math.max(1.25, dpr)) : Math.min(1.5, dpr);
    this.context = new Context({ domElement: this.dom, camera: this.threeCam, runInBackground: true });
    // Give Needle a renderer that draws into the game's existing canvas.
    this.context.createNewRenderer({
      canvas,
      antialias: quality === 'high',
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      depth: true,
      preserveDrawingBuffer: false,
    });
    this.removeNeedleMenu();
    this.renderer = null as unknown as THREE.WebGLRenderer;
    this.bootQuality = quality;
    this.qualityMode = quality;
    this.qualityLevel = quality === 'high' ? 0 : 1;
    this.minLevel = quality === 'high' ? 0 : 1;
    // Needle lifecycle hook: runs once per frame inside the Needle update loop.
    this.unsub = onUpdate((ctx: Context) => {
      if (ctx === this.context && !this.disposed && this.booted) {
        this.tickAdaptive();
        if (this.grade) this.grade.uniforms.time.value = (performance.now() % 100000) * 0.001;
        this.loop?.();
      }
    });
    void this.boot();
  }

  /** Remove Needle's default corner menu: the game has its own HUD. */
  private removeNeedleMenu(): void {
    for (const el of Array.from(this.dom.querySelectorAll('needle-menu'))) el.remove();
    for (const el of Array.from(document.querySelectorAll('body > needle-menu'))) el.remove();
  }

  private async boot(): Promise<void> {
    try {
      const ok = await this.context.create();
      if (!ok || this.disposed) return;
      const ctx = this.context;
      const r = ctx.renderer;
      this.renderer = r;
      const cam = this.scene.activeCamera?.three ?? this.threeCam;
      ctx.scene.background = null;
      ctx.scene.add(this.scene.root);
      ctx.scene.add(cam);
      ctx.mainCamera = cam;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = this.bootQuality === 'high' ? 1.04 : 1.06;
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.setClearColor(0x1b1430, 1);
      // fixed resolution scale (same cap as before: up to 1.5x CSS pixels)
      ctx.devicePixelRatio = 'manual';
      r.setPixelRatio(this.pixelRatio);
      ctx.updateSize(true);
      this.setupPost(ctx, cam);
      this.applyQualityLevel();
      this.removeNeedleMenu();
      this.lastAdapt = performance.now();
      this.booted = true;
    } catch (e) {
      console.error('[GVH] Needle Engine failed to start', e);
    }
  }

  /** HDR post pipeline: bloom on emissive lights/neon, ACES tone mapping, colour grade and vignette. */
  private setupPost(ctx: Context, cam: THREE.PerspectiveCamera): void {
    try {
      const high = this.bootQuality === 'high';
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(this.pixelRatio);
      composer.addPass(new RenderPass(ctx.scene, cam));
      const bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), high ? 0.36 : 0.3, high ? 0.5 : 0.42, high ? 0.95 : 1.0);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const grade = new ShaderPass(GradeShader);
      composer.addPass(grade);
      const el = this.dom;
      composer.setSize(el.clientWidth || 1280, el.clientHeight || 720);
      // Needle renders through its own composer when one is attached
      (ctx as unknown as { composer: EffectComposer | null }).composer = composer;
      this.composer = composer;
      this.bloom = bloom;
      this.grade = grade;
    } catch (e) {
      console.warn('[GVH] post pipeline unavailable', e);
      this.composer = null;
    }
  }

  attachScene(scene: Scene): void {
    this.scene = scene;
  }

  runRenderLoop(cb: () => void): void {
    this.loop = cb;
  }

  stopRenderLoop(): void {
    this.loop = null;
  }

  setHardwareScalingLevel(level: number): void {
    this.pixelRatio = Math.min(2, Math.max(0.5, 1 / (level || 1)));
    this.applyQualityLevel();
  }

  /** Runtime graphics switch: bloom strength and vignette. */
  setPostQuality(quality: 'high' | 'low'): void {
    this.qualityMode = quality;
    const prevMin = this.minLevel;
    this.minLevel = quality === 'high' ? 0 : 1;
    if (this.qualityLevel < this.minLevel) this.qualityLevel = this.minLevel;
    void prevMin;
    this.applyQualityLevel();
  }

  /** Turn the automatic quality ladder on or off (tests may disable it). */
  setAdaptive(on: boolean): void {
    this.adaptive = on;
    if (!on && this.booted) {
      this.qualityLevel = this.minLevel;
      this.applyQualityLevel();
    }
  }

  /** Effective pixel ratio after the adaptive ladder. */
  get effectivePixelRatio(): number {
    return Math.max(0.4, this.pixelRatio * Engine.PR_LADDER[this.qualityLevel]);
  }

  /** Push the current adaptive level into pixel ratio, bloom, grain and shadows. */
  private applyQualityLevel(): void {
    const lv = this.qualityLevel;
    const high = this.qualityMode === 'high';
    if (this.renderer) {
      const pr = this.effectivePixelRatio;
      if (Math.abs(this.renderer.getPixelRatio() - pr) > 0.001) {
        this.renderer.setPixelRatio(pr);
        this.composer?.setPixelRatio(pr);
        this.context.updateSize(true);
      }
      this.renderer.toneMappingExposure = high ? 1.04 : 1.06;
    }
    if (this.bloom) {
      const k = 1 - lv * 0.12;
      this.bloom.strength = (high ? 0.4 : 0.3) * k;
      this.bloom.radius = high ? 0.55 : 0.42;
      this.bloom.threshold = high ? 0.9 : 1.0;
      this.bloom.enabled = lv < 3;
    }
    if (this.grade) {
      this.grade.uniforms.vignette.value = high ? 0.3 : 0.22;
      this.grade.uniforms.grain.value = lv >= 2 || !high ? 0.0 : 0.014;
    }
    const shadows = lv < 4;
    if (this.renderer && shadows !== this.shadowsOn) {
      this.shadowsOn = shadows;
      this.renderer.shadowMap.enabled = shadows;
      // switching shadows needs a material recompile: flag every live three material
      this.scene?.materials.forEach((m) => {
        if (m.three) m.three.needsUpdate = true;
      });
    }
  }

  /** Measure frame time and step the quality ladder up or down with hysteresis. */
  private tickAdaptive(): void {
    const now = performance.now();
    let dt = now - this.lastAdapt;
    this.lastAdapt = now;
    if (!(dt > 0) || dt > 400) dt = 16.7;
    this.adaptT += dt;
    this.adaptFrames++;
    if (this.adaptT < 1200) return;
    const avg = this.adaptT / Math.max(1, this.adaptFrames);
    this.fps += (1000 / avg - this.fps) * 0.35;
    this.adaptT = 0;
    this.adaptFrames = 0;
    if (!this.adaptive) return;
    if (avg > 26) {
      this.slowT += 1.2;
      this.fastT = 0;
    } else if (avg < 13) {
      this.fastT += 1.2;
      this.slowT = 0;
    } else {
      this.slowT = Math.max(0, this.slowT - 0.6);
      this.fastT = Math.max(0, this.fastT - 0.6);
    }
    if (this.slowT >= 2.4 && this.qualityLevel < Engine.PR_LADDER.length - 1) {
      this.qualityLevel++;
      this.slowT = 0;
      this.fastT = 0;
      this.applyQualityLevel();
    } else if (this.fastT >= 4.8 && this.qualityLevel > this.minLevel) {
      this.qualityLevel--;
      this.fastT = 0;
      this.slowT = 0;
      this.applyQualityLevel();
    }
  }

  /** Live renderer counters for performance checks (draw calls, triangles, memory, FPS). */
  stats(): { calls: number; triangles: number; geometries: number; textures: number; programs: number; heapMB: number; pixelRatio: number; quality: 'high' | 'low'; qualityLevel: number; fps: number } {
    const r = this.renderer;
    const info = r ? r.info : null;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return {
      calls: info ? info.render.calls : 0,
      triangles: info ? info.render.triangles : 0,
      geometries: info ? info.memory.geometries : 0,
      textures: info ? info.memory.textures : 0,
      programs: info && info.programs ? info.programs.length : 0,
      heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : 0,
      pixelRatio: Math.round(this.effectivePixelRatio * 100) / 100,
      quality: this.qualityMode,
      qualityLevel: this.qualityLevel,
      fps: Math.round(this.fps),
    };
  }

  getRenderWidth(): number {
    return this.renderer ? this.renderer.domElement.width : 0;
  }

  getRenderHeight(): number {
    return this.renderer ? this.renderer.domElement.height : 0;
  }

  /** Push game transforms, camera, materials, fog and clear colour to the three.js scene. */
  syncAll(scene: Scene): void {
    if (!this.renderer || !this.booted) return;
    scene.activeCamera?.sync();
    for (const m of scene.materials) m._sync();
    for (const l of scene.lights) l._sync();
    for (const n of scene.nodes) n._sync();
    for (const c of scene.cameras) c.sync();
    const fog = scene.fog;
    setGameColor(fog.color, scene.fogColor);
    fog.density = scene.fogDensity;
    if (this.context.scene.fog !== fog) this.context.scene.fog = fog;
    setGameColor(tmpColor, scene.clearColor);
    this.renderer.setClearColor(tmpColor, 1);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loop = null;
    try {
      this.unsub?.();
    } catch {
      /* ignore */
    }
    try {
      try {
        (this.context as unknown as { composer: EffectComposer | null }).composer = null;
      } catch {
        /* ignore */
      }
      this.composer?.dispose?.();
      this.composer = null;
      this.bloom = null;
      this.grade = null;
      this.context.renderer?.setAnimationLoop(null);
      // Keep the React-owned DOM: detach the context from it before disposing.
      this.context.domElement = document.createElement('div');
      this.context.dispose();
    } catch (e) {
      console.warn('[GVH] engine dispose', e);
    }
  }
}
const tmpColor = new THREE.Color();

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export class Scene {
  static FOGMODE_NONE = 0;
  static FOGMODE_EXP = 1;
  static FOGMODE_EXP2 = 3;
  static FOGMODE_LINEAR = 2;
  readonly root: THREE.Group;
  nodes = new Set<{ _sync(): void }>();
  materials = new Set<StandardMaterial>();
  lights: { _sync(): void }[] = [];
  cameras: FreeCamera[] = [];
  activeCamera: FreeCamera | null = null;
  fogMode = 0;
  fogDensity = 0.001;
  fogColor = new Color3(0.5, 0.5, 0.6);
  ambientColor = new Color3(0, 0, 0);
  clearColor = new Color4(0.1, 0.08, 0.16, 1);
  fog: THREE.FogExp2;
  time = 0;

  constructor(public engine: Engine, public dom: HTMLElement = engine.dom) {
    engine.attachScene(this);
    this.root = new THREE.Group();
    this.root.name = 'GVHWorld';
    // Mirror X so game coordinates (left-handed) read exactly as before.
    this.root.scale.x = -1;
    this.fog = new THREE.FogExp2(0x808099, 0.001);
  }

  render(): void {
    if (!this.engine.renderer) return;
    this.time += 1 / 60;
    this.engine.physics?.step(1 / 60);
    this.engine.syncAll(this);
  }

  getTransformMatrix(): { project: (v: Vector3, vp: unknown) => Vector3 } {
    const cam = this.activeCamera;
    return {
      project: (v: Vector3, vp: unknown) => (cam ? cam.project(v, vp) : v.clone()),
    };
  }

  dispose(): void {
    for (const n of this.nodes) {
      const obj = (n as unknown as { _obj?: THREE.Object3D })._obj;
      if (obj && obj.parent) obj.parent.remove(obj);
    }
    this.nodes.clear();
    this.materials.clear();
    this.lights = [];
    this.cameras = [];
  }
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

export interface ViewportGlobal {
  rw: number;
  rh: number;
}

export class FreeCamera {
  position = new Vector3(0, 40, -150);
  fov = 0.92;
  /** Pass 11: camera roll in radians (chase camera leans subtly in corners and slides). */
  roll = 0;
  minZ = 0.25;
  maxZ = 2800;
  readonly three: THREE.PerspectiveCamera;
  viewport = {
    toGlobal: (rw: number, rh: number): ViewportGlobal => ({ rw, rh }),
  };
  private target = new Vector3(0, 0, 0);

  constructor(public name: string, start: Vector3, public scene: Scene) {
    this.position.copyFrom(start);
    this.three = new THREE.PerspectiveCamera(60, 16 / 9, this.minZ, this.maxZ);
    this.three.name = 'gvhCamera';
    scene.activeCamera = this;
    scene.cameras.push(this);
  }

  setTarget(v: Vector3): void {
    this.target.copyFrom(v);
  }

  sync(): void {
    const el = this.scene.engine.dom;
    const aspect = (el.clientWidth || 16) / (el.clientHeight || 9);
    const cam = this.three;
    cam.position.set(-this.position.x, this.position.y, this.position.z);
    cam.up.set(0, 1, 0);
    cam.lookAt(-this.target.x, this.target.y, this.target.z);
    if (Math.abs(this.roll) > 0.0001) cam.rotateZ(this.roll);
    const fovDeg = (this.fov * 180) / Math.PI;
    let dirty = false;
    if (Math.abs(cam.fov - fovDeg) > 1e-4) {
      cam.fov = fovDeg;
      dirty = true;
    }
    if (Math.abs(cam.aspect - aspect) > 1e-4) {
      cam.aspect = aspect;
      dirty = true;
    }
    if (cam.near !== this.minZ || cam.far !== this.maxZ) {
      cam.near = this.minZ;
      cam.far = this.maxZ;
      dirty = true;
    }
    if (dirty) cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  /** Project a game-world point to render pixels (origin top-left). */
  project(v: Vector3, _vp: unknown): Vector3 {
    const cam = this.three;
    const p = new THREE.Vector3(-v.x, v.y, v.z).project(cam);
    const rw = this.scene.engine.getRenderWidth();
    const rh = this.scene.engine.getRenderHeight();
    return new Vector3((p.x * 0.5 + 0.5) * rw, (1 - (p.y * 0.5 + 0.5)) * rh, p.z * 0.5 + 0.5);
  }
}

/* ------------------------------------------------------------------ */
/* Lights                                                              */
/* ------------------------------------------------------------------ */

export class HemisphericLight {
  intensity = 1;
  diffuse = new Color3(1, 1, 1);
  groundColor = new Color3(0.2, 0.2, 0.25);
  three: THREE.HemisphereLight;

  constructor(public name: string, _direction: Vector3, scene: Scene) {
    this.three = new THREE.HemisphereLight(0xffffff, 0x333344, 1);
    this.three.name = name;
    scene.root.add(this.three);
    scene.lights.push(this);
  }

  _sync(): void {
    setGameColor(this.three.color, this.diffuse);
    setGameColor(this.three.groundColor, this.groundColor);
    // three.js PBR lights need higher values than the old engine to give the same brightness
    this.three.intensity = this.intensity * 2.6;
  }
}

export class DirectionalLight {
  direction = new Vector3(0, -1, 0);
  position = new Vector3(0, 50, 0);
  intensity = 1;
  diffuse = new Color3(1, 1, 1);
  specular = new Color3(1, 1, 1);
  shadowMinZ = 1;
  shadowMaxZ = 500;
  shadowFrustumSize = 250;
  autoUpdateExtends = false;
  autoCalcShadowZBounds = false;
  three: THREE.DirectionalLight;
  private targetObj = new THREE.Object3D();

  constructor(public name: string, dir: Vector3, scene: Scene) {
    this.direction.copyFrom(dir);
    this.three = new THREE.DirectionalLight(0xffffff, 1);
    this.three.name = name;
    scene.root.add(this.three);
    scene.root.add(this.targetObj);
    this.three.target = this.targetObj;
    scene.lights.push(this);
  }

  _enableShadow(size: number): void {
    const s = this.three.shadow;
    s.mapSize.set(Math.min(4096, size), Math.min(4096, size));
    s.camera.left = -130;
    s.camera.right = 130;
    s.camera.top = 130;
    s.camera.bottom = -130;
    s.camera.near = 1;
    s.camera.far = 560;
    s.camera.updateProjectionMatrix();
    s.bias = -0.0008;
    s.normalBias = 0.04;
    this.three.castShadow = true;
  }

  _sync(): void {
    const p = this.position;
    const d = this.direction;
    this.three.position.set(p.x, p.y, p.z);
    this.targetObj.position.set(p.x + d.x * 120, p.y + d.y * 120, p.z + d.z * 120);
    this.targetObj.updateMatrixWorld();
    setGameColor(this.three.color, this.diffuse);
    this.three.intensity = this.intensity * 2.2;
  }
}

/** Small point light (muzzle flashes, sparks). Mirrored with the rest of the scene. */
export class PointLight {
  position = new Vector3(0, 0, 0);
  diffuse = new Color3(1, 1, 1);
  intensity = 0;
  range = 12;
  three: THREE.PointLight;

  constructor(public name: string, scene: Scene) {
    this.three = new THREE.PointLight(0xffffff, 0, 12, 1.6);
    this.three.name = name;
    scene.root.add(this.three);
    scene.lights.push(this);
  }

  _sync(): void {
    const p = this.position;
    this.three.position.set(p.x, p.y, p.z);
    setGameColor(this.three.color, this.diffuse);
    this.three.intensity = this.intensity * 14;
    this.three.distance = this.range;
    this.three.visible = this.intensity > 0.001;
  }
}

export class ShadowGenerator {
  static QUALITY_MEDIUM = 1;
  static QUALITY_HIGH = 2;
  usePercentageCloserFiltering = false;
  filteringQuality = 0;
  bias = 0;
  normalBias = 0;

  constructor(public mapSize: number, private light: DirectionalLight) {
    light._enableShadow(mapSize);
  }

  addShadowCaster(mesh: { _castShadow?: boolean }, _includeDescendants = true): void {
    if (mesh) mesh._castShadow = true;
  }

  setDarkness(_d: number): void {
    /* darkness is baked into the light/material colours */
  }
}

/* ------------------------------------------------------------------ */
/* Post-processing stubs (tone mapping is done by the Needle renderer) */
/* ------------------------------------------------------------------ */

export class ImageProcessingConfiguration {
  static TONEMAPPING_ACES = 1;
  static VIGNETTEMODE_MULTIPLY = 0;
}

export class GlowLayer {
  intensity = 0.5;
  constructor(_name: string, _scene: Scene, _opts?: unknown) {}
}

export class DefaultRenderingPipeline {
  fxaaEnabled = false;
  bloomEnabled = false;
  imageProcessingEnabled = false;
  samples = 1;
  imageProcessing = {
    toneMappingEnabled: false,
    toneMappingType: 0,
    exposure: 1,
    contrast: 1,
    vignetteEnabled: false,
    vignetteWeight: 1,
    vignetteStretch: 0,
    vignetteColor: new Color4(0, 0, 0, 1),
    vignetteBlendMode: 0,
  };
  constructor(_name: string, _hdr: boolean, _scene: Scene, _cameras?: unknown[]) {}
}

export class Matrix {
  static Identity(): Record<string, never> {
    return {};
  }
}

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */

const loader = new THREE.TextureLoader();

export class Texture {
  static TRILINEAR_SAMPLINGMODE = 3;
  static BILINEAR_SAMPLINGMODE = 2;
  static WRAP_ADDRESSMODE = 1;
  static CLAMP_ADDRESSMODE = 0;
  name = '';
  tex: THREE.Texture;
  wrapU = 1;
  wrapV = 1;
  anisotropicFilteringLevel = 1;
  hasAlpha = false;
  level = 1;

  constructor(url: string, _scene?: unknown, _noMipmap?: boolean, _invertY?: boolean, _sampling?: number) {
    this.tex = loader.load(url);
    this.tex.colorSpace = SRGB;
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.wrapT = THREE.RepeatWrapping;
  }

  _apply(): void {
    const t = this.tex;
    const ws = this.wrapU === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    const wt = this.wrapV === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (t.wrapS !== ws) t.wrapS = ws;
    if (t.wrapT !== wt) t.wrapT = wt;
    const an = Math.min(8, Math.max(1, this.anisotropicFilteringLevel || 1));
    if (t.anisotropy !== an) t.anisotropy = an;
  }
}

export class DynamicTexture {
  static TRILINEAR_SAMPLINGMODE = 3;
  static WRAP_ADDRESSMODE = 1;
  static CLAMP_ADDRESSMODE = 0;
  name = '';
  tex: THREE.CanvasTexture;
  wrapU = 1;
  wrapV = 1;
  anisotropicFilteringLevel = 1;
  hasAlpha = false;
  level = 1;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(name: string, opts: { width: number; height: number }, _scene?: unknown, _genMip?: boolean) {
    this.name = name;
    this.canvas = document.createElement('canvas');
    this.canvas.width = opts.width;
    this.canvas.height = opts.height;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = SRGB;
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.wrapT = THREE.RepeatWrapping;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.magFilter = THREE.LinearFilter;
  }

  getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }

  update(_invertY?: boolean): void {
    this.tex.needsUpdate = true;
  }

  _apply(): void {
    const t = this.tex;
    const ws = this.wrapU === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    const wt = this.wrapV === 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (t.wrapS !== ws) t.wrapS = ws;
    if (t.wrapT !== wt) t.wrapT = wt;
  }
}

export type AnyTexture = Texture | DynamicTexture;

export class CubeTexture {
  images: (string | HTMLImageElement | null)[] = [];
  name = '';
  level = 1;
  ready = false;
  tex!: THREE.CubeTexture;

  static CreateFromImages(urls: string[], _scene?: unknown, _noMipmap?: boolean): CubeTexture {
    const c = new CubeTexture();
    c.images = urls.slice(0, 6);
    const imgs: HTMLImageElement[] = [];
    let left = 6;
    const tex = new THREE.CubeTexture(imgs);
    tex.colorSpace = SRGB;
    tex.generateMipmaps = true;
    c.tex = tex;
    const done = () => {
      left--;
      if (left <= 0) {
        c.ready = true;
        tex.needsUpdate = true;
      }
    };
    for (let i = 0; i < 6; i++) {
      const img = new Image();
      img.onload = done;
      img.onerror = done;
      img.src = c.images[i] as string;
      imgs.push(img);
    }
    return c;
  }

  dispose(): void {
    try {
      this.tex.dispose();
    } catch {
      /* ignore */
    }
  }
}

/* ------------------------------------------------------------------ */
/* Material                                                            */
/* ------------------------------------------------------------------ */

export class StandardMaterial {
  name: string;
  scene: Scene;
  diffuseColor = new Color3(1, 1, 1);
  emissiveColor = new Color3(0, 0, 0);
  specularColor = new Color3(1, 1, 1);
  specularPower = 64;
  diffuseTexture: AnyTexture | null = null;
  emissiveTexture: AnyTexture | null = null;
  normalTexture: AnyTexture | null = null;
  roughnessTexture: AnyTexture | null = null;
  normalScale = 1;
  roughnessFactor: number | null = null;
  metalnessFactor: number | null = null;
  opacityTexture: AnyTexture | null = null;
  reflectionTexture: CubeTexture | null = null;
  alpha = 1;
  alphaMode = 0;
  backFaceCulling = true;
  disableLighting = false;
  disableDepthWrite = false;
  useAlphaFromDiffuseTexture = false;
  useEmissiveAsIllumination = false;
  fogEnabled = true;
  three: THREE.Material | null = null;
  private kind: '' | 'basic' | 'lit' = '';
  private lastMaps = '';
  private lastTransparent = false;

  constructor(name: string, scene: Scene) {
    this.name = name;
    this.scene = scene;
    scene.materials.add(this);
  }

  clone(name?: string): StandardMaterial {
    const m = new StandardMaterial(name ?? this.name, this.scene);
    m.diffuseColor = this.diffuseColor.clone();
    m.emissiveColor = this.emissiveColor.clone();
    m.specularColor = this.specularColor.clone();
    m.specularPower = this.specularPower;
    m.diffuseTexture = this.diffuseTexture;
    m.emissiveTexture = this.emissiveTexture;
    m.normalTexture = this.normalTexture;
    m.roughnessTexture = this.roughnessTexture;
    m.normalScale = this.normalScale;
    m.roughnessFactor = this.roughnessFactor;
    m.metalnessFactor = this.metalnessFactor;
    m.opacityTexture = this.opacityTexture;
    m.reflectionTexture = this.reflectionTexture;
    m.alpha = this.alpha;
    m.alphaMode = this.alphaMode;
    m.backFaceCulling = this.backFaceCulling;
    m.disableLighting = this.disableLighting;
    m.disableDepthWrite = this.disableDepthWrite;
    m.useAlphaFromDiffuseTexture = this.useAlphaFromDiffuseTexture;
    m.useEmissiveAsIllumination = this.useEmissiveAsIllumination;
    m.fogEnabled = this.fogEnabled;
    return m;
  }

  private build(kind: 'basic' | 'lit'): THREE.Material {
    if (kind === 'basic') {
      return new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    }
    return new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.05 });
  }

  _sync(): void {
    const kind: 'basic' | 'lit' = this.disableLighting ? 'basic' : 'lit';
    if (this.kind !== kind || !this.three) {
      this.kind = kind;
      const old = this.three;
      const mat = this.build(kind);
      mat.name = this.name;
      this.three = mat;
      this.lastMaps = '';
      // bind this three material to every mesh that uses it
      for (const n of this.scene.nodes) {
        const mesh = n as unknown as { _materials?: (StandardMaterial | null)[]; _bindMaterial?: () => void };
        if (mesh._materials && mesh._materials.indexOf(this) >= 0) mesh._bindMaterial?.();
      }
    }
    const m = this.three as THREE.MeshBasicMaterial & THREE.MeshStandardMaterial;
    const diffTex = this.diffuseTexture;
    const emisTex = this.emissiveTexture;
    if (diffTex) diffTex._apply();
    if (emisTex) emisTex._apply();
    if (this.opacityTexture) this.opacityTexture._apply();
    const transparent =
      this.alpha < 0.999 ||
      this.alphaMode === 1 ||
      !!this.opacityTexture ||
      this.useAlphaFromDiffuseTexture ||
      !!diffTex?.hasAlpha ||
      !!emisTex?.hasAlpha;
    let map: THREE.Texture | null = null;
    let emap: THREE.Texture | null = null;
    if (kind === 'basic') {
      if (emisTex) {
        map = emisTex.tex;
        const e = this.emissiveColor;
        if (e.r + e.g + e.b < 0.0001) m.color.setRGB(1, 1, 1);
        else setGameColor(m.color, e);
      } else if (diffTex) {
        map = diffTex.tex;
        setGameColor(m.color, this.diffuseColor);
      } else {
        const e = this.emissiveColor;
        setGameColor(m.color, e.r + e.g + e.b > 0.0001 ? e : this.diffuseColor);
      }
      m.map = map;
      m.alphaTest = 0;
      m.opacity = this.alpha;
      m.transparent = transparent;
      m.depthWrite = !this.disableDepthWrite && !transparent;
      m.side = this.backFaceCulling === false ? THREE.DoubleSide : THREE.FrontSide;
      m.blending = this.alphaMode === 1 ? THREE.AdditiveBlending : THREE.NormalBlending;
      m.fog = this.fogEnabled;
      const key = (map ? map.uuid : '-') + '|' + transparent + '|' + m.blending;
      if (key !== this.lastMaps) {
        this.lastMaps = key;
        m.needsUpdate = true;
      }
      this.lastTransparent = transparent;
      return;
    }
    // lit (PBR) material
    setGameColor(m.color, this.diffuseColor);
    if (emisTex && this.emissiveColor.r + this.emissiveColor.g + this.emissiveColor.b < 0.0001) m.emissive.setRGB(1, 1, 1);
    else setGameColor(m.emissive, this.emissiveColor);
    map = diffTex ? diffTex.tex : null;
    emap = emisTex ? emisTex.tex : null;
    m.map = map;
    m.emissiveMap = emap;
    const nrmTex = this.normalTexture;
    const rghTex = this.roughnessTexture;
    if (nrmTex) nrmTex._apply?.();
    if (rghTex) rghTex._apply?.();
    const nrm = nrmTex ? (nrmTex.tex as THREE.Texture) : null;
    const rgh = rghTex ? (rghTex.tex as THREE.Texture) : null;
    m.normalMap = nrm;
    if (nrm && m.normalScale) m.normalScale.set(this.normalScale, this.normalScale);
    m.roughnessMap = rgh;
    m.roughness = this.roughnessFactor !== null ? this.roughnessFactor : Math.min(0.95, Math.max(0.16, 1.05 - this.specularPower / 300));
    let env: THREE.Texture | null = null;
    let envI = 0;
    if (this.reflectionTexture && this.reflectionTexture.tex && this.reflectionTexture.ready) {
      env = this.reflectionTexture.tex;
      envI = Math.max(0.15, (this.reflectionTexture.level || 1) * (1.15 - m.roughness * 0.6));
      m.metalness = Math.min(0.85, 0.2 + (1 - m.roughness) * 0.55);
    } else {
      m.metalness = 0.04;
    }
    if (this.metalnessFactor !== null) m.metalness = this.metalnessFactor;
    m.envMap = env;
    m.envMapIntensity = envI;
    m.opacity = this.alpha;
    m.transparent = transparent;
    m.depthWrite = !this.disableDepthWrite && !(transparent && this.useAlphaFromDiffuseTexture);
    m.side = this.backFaceCulling === false ? THREE.DoubleSide : THREE.FrontSide;
    m.blending = this.alphaMode === 1 ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.fog = this.fogEnabled;
    if (m.normalMap !== nrm || m.roughnessMap !== rgh) m.needsUpdate = true;
    const key = (map ? map.uuid : '-') + '|' + (emap ? emap.uuid : '-') + '|' + (env ? env.uuid : '-') + '|' + (nrm ? nrm.uuid : '-') + '|' + (rgh ? rgh.uuid : '-') + '|' + transparent + '|' + m.blending;
    if (key !== this.lastMaps) {
      this.lastMaps = key;
      m.needsUpdate = true;
    }
    this.lastTransparent = transparent;
  }
}
