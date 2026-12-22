import {
  Color3,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
} from './needle';
import { createBloodSplatTexture, createPuffTexture } from './skins';
import { makeRng } from './rng';

interface Tracer {
  mesh: Mesh;
  life: number;
  max: number;
}

interface MuzzleSlot {
  star: Mesh;
  glow: Mesh;
  life: number;
  size: number;
  max: number;
}

interface Puff {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  grav: number;
  /** horizontal air drag (per second) */
  drag: number;
  /** 0 = stick/stop on the ground, >0 = bounce factor */
  bounce: number;
  /** size multiplier at the end of life (1 = constant, >1 grows, <1 shrinks) */
  grow: number;
}

interface Flash {
  mesh: Mesh;
  life: number;
  max: number;
  size: number;
  /** expansion multiplier over the lifetime */
  grow: number;
}

interface Shell {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  spin: number;
  bounces: number;
  rest: boolean;
}

interface Decal {
  mesh: Mesh;
  life: number;
  max: number;
}

interface Mark {
  mesh: Mesh;
  life: number;
  max: number;
}

interface Skid {
  mesh: Mesh;
  life: number;
  max: number;
  width: number;
}

interface Debris {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  spin: number;
  bounces: number;
  size: number;
}

/* ------------------------------------------------------------------ */
/* Small procedural sprites (drawn once at load)                        */
/* ------------------------------------------------------------------ */

function cv(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  return { c, g };
}

function tex(scene: Scene, c: HTMLCanvasElement, alpha = true, aniso = 4): Texture {
  const t = new Texture(c.toDataURL('image/png'), scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = Texture.CLAMP_ADDRESSMODE;
  t.wrapV = Texture.CLAMP_ADDRESSMODE;
  t.anisotropicFilteringLevel = aniso;
  if (alpha) t.hasAlpha = true;
  return t;
}

/** 7-point sparkle with a hot core: the muzzle flash. */
function createFlashTexture(scene: Scene): Texture {
  const S = 128;
  const { c, g } = cv(S, S);
  const rng = makeRng(313);
  g.clearRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  const spikes = 7;
  for (let i = 0; i < spikes; i++) {
    const a = (i / spikes) * Math.PI * 2 + (rng.next() - 0.5) * 0.55;
    const len = (i % 2 ? 0.32 : 0.5) * S * (0.8 + rng.next() * 0.4);
    const wdt = 0.05 * S * (0.8 + rng.next() * 0.5);
    const cx = S / 2;
    const cy = S / 2;
    const tx = cx + Math.cos(a) * len;
    const ty = cy + Math.sin(a) * len;
    const px = -Math.sin(a) * wdt;
    const py = Math.cos(a) * wdt;
    const gr = g.createLinearGradient(cx, cy, tx, ty);
    gr.addColorStop(0, 'rgba(255,246,210,0.95)');
    gr.addColorStop(0.5, 'rgba(255,198,100,0.5)');
    gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx + px, cy + py);
    g.lineTo(tx, ty);
    g.lineTo(cx - px, cy - py);
    g.closePath();
    g.fill();
  }
  const core = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S * 0.3);
  core.addColorStop(0, 'rgba(255,255,242,1)');
  core.addColorStop(0.35, 'rgba(255,226,156,0.85)');
  core.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, S, S);
  return tex(scene, c, true);
}

/** Soft round glow, used behind the flash and for small blast flashes. */
function createGlowTexture(scene: Scene): Texture {
  const S = 96;
  const { c, g } = cv(S, S);
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,240,205,0.95)');
  gr.addColorStop(0.3, 'rgba(255,196,110,0.55)');
  gr.addColorStop(0.65, 'rgba(255,140,60,0.18)');
  gr.addColorStop(1, 'rgba(255,110,40,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(scene, c, true);
}

/** Thin hot streak, bright in the middle and fading at both ends. */
function createStreakTexture(scene: Scene): Texture {
  const W = 16;
  const H = 64;
  const { c, g } = cv(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(255,214,140,0)');
  gr.addColorStop(0.22, 'rgba(255,232,180,0.7)');
  gr.addColorStop(0.5, 'rgba(255,255,240,1)');
  gr.addColorStop(0.78, 'rgba(255,232,180,0.7)');
  gr.addColorStop(1, 'rgba(255,214,140,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  const side = g.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.35, 'rgba(0,0,0,1)');
  side.addColorStop(0.65, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = side;
  g.fillRect(0, 0, W, H);
  return tex(scene, c, true);
}

/** Cauliflower smoke puff with soft edges. */
function createSmokeTexture(scene: Scene): Texture {
  const S = 96;
  const { c, g } = cv(S, S);
  const rng = makeRng(4242);
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 9; i++) {
    const r = 15 + rng.next() * 17;
    const x = S / 2 + (rng.next() - 0.5) * 28;
    const y = S / 2 + (rng.next() - 0.5) * 28;
    const v = 160 + Math.floor(rng.next() * 70);
    const gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.82)`);
    gr.addColorStop(0.6, `rgba(${v - 20},${v - 20},${v - 18},0.46)`);
    gr.addColorStop(1, 'rgba(70,70,74,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return tex(scene, c, true);
}

/** Teardrop fire: white-hot core, orange body, red rim. */
function createFlameTexture(scene: Scene): Texture {
  const S = 128;
  const { c, g } = cv(S, S);
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S * 0.5, S * 0.6, 2, S * 0.5, S * 0.52, S * 0.5);
  gr.addColorStop(0, 'rgba(255,250,224,0.96)');
  gr.addColorStop(0.22, 'rgba(255,214,96,0.9)');
  gr.addColorStop(0.52, 'rgba(255,124,34,0.58)');
  gr.addColorStop(0.8, 'rgba(196,44,10,0.22)');
  gr.addColorStop(1, 'rgba(120,20,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(scene, c, true);
}

/** Dark scorch / bullet hole with a chipped rim. */
function createHoleTexture(scene: Scene): Texture {
  const S = 64;
  const { c, g } = cv(S, S);
  const rng = makeRng(818);
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(8,8,10,0.95)');
  gr.addColorStop(0.28, 'rgba(16,15,17,0.9)');
  gr.addColorStop(0.46, 'rgba(64,58,52,0.5)');
  gr.addColorStop(0.7, 'rgba(30,28,26,0.18)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 7; i++) {
    const a = rng.next() * 6.283;
    const r = 9 + rng.next() * 17;
    g.strokeStyle = 'rgba(12,11,12,0.5)';
    g.lineWidth = 1 + rng.next();
    g.beginPath();
    g.moveTo(S / 2, S / 2);
    g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    g.stroke();
  }
  return tex(scene, c, true);
}

/** Wide soft black blob for explosion scorch marks. */
function createScorchTexture(scene: Scene): Texture {
  const S = 64;
  const { c, g } = cv(S, S);
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(6,6,8,0.82)');
  gr.addColorStop(0.45, 'rgba(10,10,12,0.62)');
  gr.addColorStop(0.8, 'rgba(14,13,14,0.2)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(scene, c, true);
}

/** Tyre mark strip: dark rubber with soft left/right edges (tiles along its length). */
function createSkidTexture(scene: Scene): Texture {
  const W = 64;
  const H = 8;
  const { c, g } = cv(W, H);
  g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, 'rgba(8,8,10,0)');
  gr.addColorStop(0.16, 'rgba(8,8,10,0.5)');
  gr.addColorStop(0.5, 'rgba(10,10,12,0.68)');
  gr.addColorStop(0.84, 'rgba(8,8,10,0.5)');
  gr.addColorStop(1, 'rgba(8,8,10,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // faint tread grooves across the width
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (const x of [0.34, 0.62]) g.fillRect(Math.round(W * x), 0, 2, H);
  return tex(scene, c, true, 8);
}

/** Expanding shockwave ring on the ground. */
function createRingTexture(scene: Scene): Texture {
  const S = 128;
  const { c, g } = cv(S, S);
  g.clearRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.16, S / 2, S / 2, S * 0.5);
  gr.addColorStop(0, 'rgba(255,220,160,0)');
  gr.addColorStop(0.5, 'rgba(255,214,150,0.5)');
  gr.addColorStop(0.78, 'rgba(255,180,110,0.34)');
  gr.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(scene, c, true);
}

/**
 * All weapon and gore effects: tracers, muzzle flashes, shell casings,
 * blood mist and droplets, sparks, dust, smoke, fire, explosions, bullet
 * holes, blood and scorch decals and tyre skid marks. Pooled meshes only.
 */
export class CombatFx {
  private tracers: Tracer[] = [];
  private muzzle: MuzzleSlot[] = [];
  /** Pooled short-lived point lights that flash with each shot. */
  muzzleLights: PointLight[] = [];
  muzzleLightLife: number[] = [];
  private muzzleLightMax: number[] = [];
  private muzzleLightPower: number[] = [];
  private muzzleLightIdx = 0;
  private blood: Puff[] = [];
  private sparks: Puff[] = [];
  private dust: Puff[] = [];
  private smoke: Puff[] = [];
  private flames: Puff[] = [];
  private blasts: Flash[] = [];
  private rings: Flash[] = [];
  private shells: Shell[] = [];
  private decals: Decal[] = [];
  private marks: Mark[] = [];
  private scorches: Decal[] = [];
  private skids: Skid[] = [];
  private glass: Puff[] = [];
  private debrisChunks: Debris[] = [];
  private tyrePuffs: Puff[] = [];
  private tracerMat: StandardMaterial;
  private glassMat: StandardMaterial;
  private debrisMat: StandardMaterial;
  private tyreSmokeMat: StandardMaterial;
  private flashMat: StandardMaterial;
  private glowMat: StandardMaterial;
  private bloodMat: StandardMaterial;
  private sparkMat: StandardMaterial;
  private dustMat: StandardMaterial;
  private smokeMat: StandardMaterial;
  private flameMat: StandardMaterial;
  private ringMat: StandardMaterial;
  private holeMat: StandardMaterial;
  private scorchMat: StandardMaterial;
  private skidMat: StandardMaterial;
  private shellMat: StandardMaterial;
  private splatMats: StandardMaterial[] = [];
  private rng = makeRng(9001);
  private tmp = new Vector3();
  private tracerIdx = 0;
  private bloodIdx = 0;
  private sparkIdx = 0;
  private dustIdx = 0;
  private smokeIdx = 0;
  private flameIdx = 0;
  private blastIdx = 0;
  private ringIdx = 0;
  private shellIdx = 0;
  private decalIdx = 0;
  private markIdx = 0;
  private scorchIdx = 0;
  private skidIdx = 0;
  private muzzleIdx = 0;
  private glassIdx = 0;
  private debrisIdx = 0;
  private tyreIdx = 0;
  private footCd = 0;
  private smokeAcc = 0;
  private flameAcc = 0;
  private tyreAcc = 0;
  private low: boolean;
  bloodEnabled = true;
  counts = { tracers: 0, blood: 0, decals: 0, shells: 0, muzzle: 0, sparks: 0, smoke: 0, skids: 0, explosions: 0, glass: 0, debris: 0 };

  constructor(private scene: Scene, low = false) {
    this.low = low;

    /* ---------------- materials ---------------- */
    this.tracerMat = new StandardMaterial('fxTracer', scene);
    this.tracerMat.disableLighting = true;
    this.tracerMat.diffuseColor = new Color3(0, 0, 0);
    this.tracerMat.specularColor = new Color3(0, 0, 0);
    this.tracerMat.emissiveTexture = createStreakTexture(scene);
    this.tracerMat.emissiveColor = new Color3(3.6, 2.9, 1.5);
    this.tracerMat.alphaMode = 1; // additive
    this.tracerMat.backFaceCulling = false;
    this.tracerMat.disableDepthWrite = true;

    this.flashMat = new StandardMaterial('fxFlash', scene);
    this.flashMat.disableLighting = true;
    this.flashMat.emissiveTexture = createFlashTexture(scene);
    this.flashMat.emissiveColor = new Color3(2.8, 2.2, 1.3);
    this.flashMat.diffuseColor = new Color3(0, 0, 0);
    this.flashMat.specularColor = new Color3(0, 0, 0);
    this.flashMat.alphaMode = 1;
    this.flashMat.backFaceCulling = false;
    this.flashMat.disableDepthWrite = true;

    this.glowMat = new StandardMaterial('fxGlow', scene);
    this.glowMat.disableLighting = true;
    this.glowMat.emissiveTexture = createGlowTexture(scene);
    this.glowMat.emissiveColor = new Color3(1.9, 1.4, 0.8);
    this.glowMat.diffuseColor = new Color3(0, 0, 0);
    this.glowMat.specularColor = new Color3(0, 0, 0);
    this.glowMat.alphaMode = 1;
    this.glowMat.backFaceCulling = false;
    this.glowMat.disableDepthWrite = true;

    this.bloodMat = new StandardMaterial('fxBlood', scene);
    this.bloodMat.disableLighting = true;
    this.bloodMat.emissiveTexture = createPuffTexture(scene, '#b3111b');
    this.bloodMat.emissiveColor = new Color3(1.2, 0.15, 0.13);
    this.bloodMat.diffuseColor = new Color3(0, 0, 0);
    this.bloodMat.specularColor = new Color3(0, 0, 0);
    this.bloodMat.disableDepthWrite = true;

    this.sparkMat = new StandardMaterial('fxSpark', scene);
    this.sparkMat.disableLighting = true;
    this.sparkMat.emissiveTexture = createPuffTexture(scene, '#ffe2a0');
    this.sparkMat.emissiveColor = new Color3(3.4, 2.6, 1.3);
    this.sparkMat.diffuseColor = new Color3(0, 0, 0);
    this.sparkMat.specularColor = new Color3(0, 0, 0);
    this.sparkMat.alphaMode = 1;
    this.sparkMat.disableDepthWrite = true;

    this.dustMat = new StandardMaterial('fxDust', scene);
    this.dustMat.disableLighting = true;
    this.dustMat.emissiveTexture = createPuffTexture(scene, '#c9b9a2');
    this.dustMat.emissiveColor = new Color3(0.5, 0.46, 0.4);
    this.dustMat.diffuseColor = new Color3(0, 0, 0);
    this.dustMat.specularColor = new Color3(0, 0, 0);
    this.dustMat.disableDepthWrite = true;

    const smokeTex = createSmokeTexture(scene);
    this.smokeMat = new StandardMaterial('fxSmoke', scene);
    this.smokeMat.disableLighting = true;
    this.smokeMat.emissiveTexture = smokeTex;
    this.smokeMat.emissiveColor = new Color3(0.56, 0.56, 0.6);
    this.smokeMat.diffuseColor = new Color3(0, 0, 0);
    this.smokeMat.specularColor = new Color3(0, 0, 0);
    this.smokeMat.disableDepthWrite = true;
    this.smokeMat.backFaceCulling = false;

    this.flameMat = new StandardMaterial('fxFlame', scene);
    this.flameMat.disableLighting = true;
    this.flameMat.emissiveTexture = createFlameTexture(scene);
    this.flameMat.emissiveColor = new Color3(2.4, 2.0, 1.4);
    this.flameMat.diffuseColor = new Color3(0, 0, 0);
    this.flameMat.specularColor = new Color3(0, 0, 0);
    this.flameMat.alphaMode = 1;
    this.flameMat.backFaceCulling = false;
    this.flameMat.disableDepthWrite = true;

    this.ringMat = new StandardMaterial('fxRing', scene);
    this.ringMat.disableLighting = true;
    this.ringMat.emissiveTexture = createRingTexture(scene);
    this.ringMat.emissiveColor = new Color3(1.6, 1.2, 0.7);
    this.ringMat.diffuseColor = new Color3(0, 0, 0);
    this.ringMat.specularColor = new Color3(0, 0, 0);
    this.ringMat.alphaMode = 1;
    this.ringMat.backFaceCulling = false;
    this.ringMat.disableDepthWrite = true;

    this.holeMat = new StandardMaterial('fxHole', scene);
    this.holeMat.disableLighting = true;
    this.holeMat.diffuseTexture = createHoleTexture(scene);
    this.holeMat.diffuseColor = new Color3(1, 1, 1);
    this.holeMat.specularColor = new Color3(0, 0, 0);
    this.holeMat.backFaceCulling = false;
    this.holeMat.disableDepthWrite = true;

    this.scorchMat = new StandardMaterial('fxScorch', scene);
    this.scorchMat.disableLighting = true;
    this.scorchMat.diffuseTexture = createScorchTexture(scene);
    this.scorchMat.diffuseColor = new Color3(1, 1, 1);
    this.scorchMat.specularColor = new Color3(0, 0, 0);
    this.scorchMat.backFaceCulling = false;
    this.scorchMat.disableDepthWrite = true;

    this.skidMat = new StandardMaterial('fxSkid', scene);
    this.skidMat.disableLighting = true;
    this.skidMat.diffuseTexture = createSkidTexture(scene);
    this.skidMat.diffuseColor = new Color3(1, 1, 1);
    this.skidMat.specularColor = new Color3(0, 0, 0);
    this.skidMat.backFaceCulling = false;
    this.skidMat.disableDepthWrite = true;

    this.shellMat = new StandardMaterial('fxShell', scene);
    this.shellMat.diffuseColor = new Color3(0.85, 0.62, 0.22);
    this.shellMat.emissiveColor = new Color3(0.3, 0.2, 0.05);
    this.shellMat.specularColor = new Color3(1, 0.9, 0.6);
    this.shellMat.specularPower = 90;

    // glass shards: cool white-blue specks that glint in the light
    this.glassMat = new StandardMaterial('fxGlass', scene);
    this.glassMat.disableLighting = true;
    this.glassMat.emissiveTexture = createPuffTexture(scene, '#dff2ff');
    this.glassMat.emissiveColor = new Color3(1.7, 2.0, 2.3);
    this.glassMat.diffuseColor = new Color3(0, 0, 0);
    this.glassMat.specularColor = new Color3(0, 0, 0);
    this.glassMat.alphaMode = 1;
    this.glassMat.disableDepthWrite = true;

    // explosion debris: dark chunks of bodywork that tumble and bounce
    this.debrisMat = new StandardMaterial('fxDebris', scene);
    this.debrisMat.diffuseColor = new Color3(0.07, 0.07, 0.08);
    this.debrisMat.specularColor = new Color3(0.3, 0.3, 0.32);
    this.debrisMat.specularPower = 40;

    // light grey tyre smoke (burnouts, hard skids, flat tyres)
    this.tyreSmokeMat = new StandardMaterial('fxTyreSmoke', scene);
    this.tyreSmokeMat.disableLighting = true;
    this.tyreSmokeMat.emissiveTexture = smokeTex;
    this.tyreSmokeMat.emissiveColor = new Color3(1.2, 1.2, 1.25);
    this.tyreSmokeMat.diffuseColor = new Color3(0, 0, 0);
    this.tyreSmokeMat.specularColor = new Color3(0, 0, 0);
    this.tyreSmokeMat.disableDepthWrite = true;
    this.tyreSmokeMat.backFaceCulling = false;

    const splat = low ? 2 : 4;
    for (let i = 0; i < splat; i++) {
      const m = new StandardMaterial('fxSplat' + i, scene);
      const t: Texture = createBloodSplatTexture(scene, 300 + i * 17);
      m.diffuseTexture = t;
      m.emissiveTexture = t;
      m.emissiveColor = new Color3(0.32, 0.02, 0.02);
      m.diffuseColor = new Color3(0.55, 0.55, 0.55);
      m.specularColor = new Color3(0.25, 0.1, 0.1);
      m.useAlphaFromDiffuseTexture = true;
      m.backFaceCulling = false;
      m.disableDepthWrite = true;
      this.splatMats.push(m);
    }

    /* ---------------- pools ---------------- */
    const nTracer = low ? 10 : 20;
    for (let i = 0; i < nTracer; i++) {
      const m = MeshBuilder.CreateBox('fxTracer' + i, { width: 0.045, height: 0.045, depth: 1 }, scene);
      m.material = this.tracerMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.tracers.push({ mesh: m, life: 0, max: 0.06 });
    }
    const nFlash = low ? 5 : 8;
    for (let i = 0; i < nFlash; i++) {
      const p = MeshBuilder.CreatePlane('fxFlash' + i, { size: 0.62 }, scene);
      p.material = this.flashMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      const glow = MeshBuilder.CreatePlane('fxFlashGlow' + i, { size: 0.62 }, scene);
      glow.material = this.glowMat;
      glow.billboardMode = Mesh.BILLBOARDMODE_ALL;
      glow.isPickable = false;
      glow.setEnabled(false);
      this.muzzle.push({ star: p, glow, life: 0, size: 1, max: 0.06 });
    }
    const nBlood = low ? 44 : 110;
    for (let i = 0; i < nBlood; i++) {
      const p = MeshBuilder.CreatePlane('fxBlood' + i, { size: 1 }, scene);
      p.material = this.bloodMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.blood.push({ mesh: p, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.12, grav: 12, drag: 0, bounce: 0, grow: 1 });
    }
    const nSpark = low ? 18 : 48;
    for (let i = 0; i < nSpark; i++) {
      const p = MeshBuilder.CreatePlane('fxSpark' + i, { size: 1 }, scene);
      p.material = this.sparkMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.sparks.push({ mesh: p, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.08, grav: 16, drag: 0, bounce: 0.35, grow: 0.25 });
    }
    this.makePuffs(this.dust, 'fxDust', low ? 12 : 34, this.dustMat, scene);
    this.makePuffs(this.smoke, 'fxSmoke', low ? 34 : 96, this.smokeMat, scene);
    this.makePuffs(this.flames, 'fxFlame', low ? 12 : 26, this.flameMat, scene);
    for (let i = 0; i < 5; i++) {
      const p = MeshBuilder.CreatePlane('fxBlast' + i, { size: 1 }, scene);
      p.material = this.glowMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.blasts.push({ mesh: p, life: 0, max: 0.16, size: 3, grow: 1.5 });
    }
    for (let i = 0; i < 2; i++) {
      const p = MeshBuilder.CreateGround('fxRing' + i, { width: 1, height: 1 }, scene);
      p.material = this.ringMat;
      p.isPickable = false;
      p.setEnabled(false);
      this.rings.push({ mesh: p, life: 0, max: 0.5, size: 4, grow: 3.2 });
    }
    const nShell = low ? 12 : 24;
    for (let i = 0; i < nShell; i++) {
      const m = MeshBuilder.CreateCylinder('fxShell' + i, { diameter: 0.024, height: 0.055, tessellation: 8 }, scene);
      m.material = this.shellMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.shells.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, spin: 0, bounces: 0, rest: false });
    }
    const nDecal = low ? 24 : 48;
    for (let i = 0; i < nDecal; i++) {
      const g = MeshBuilder.CreateGround('fxDecal' + i, { width: 1, height: 1 }, scene);
      g.material = this.splatMats[i % this.splatMats.length];
      g.isPickable = false;
      g.setEnabled(false);
      g.position.y = 0.025 + i * 0.0006;
      this.decals.push({ mesh: g, life: 0, max: 45 });
    }
    const nMarks = low ? 18 : 44;
    for (let i = 0; i < nMarks; i++) {
      const p = MeshBuilder.CreatePlane('fxHole' + i, { size: 1 }, scene);
      p.material = this.holeMat;
      p.isPickable = false;
      p.setEnabled(false);
      this.marks.push({ mesh: p, life: 0, max: 14 });
    }
    for (let i = 0; i < 6; i++) {
      const g = MeshBuilder.CreateGround('fxScorch' + i, { width: 1, height: 1 }, scene);
      g.material = this.scorchMat;
      g.isPickable = false;
      g.setEnabled(false);
      g.position.y = 0.036 + i * 0.0008;
      this.scorches.push({ mesh: g, life: 0, max: 40 });
    }
    const nSkid = low ? 160 : 300;
    for (let i = 0; i < nSkid; i++) {
      const g = MeshBuilder.CreateGround('fxSkid' + i, { width: 1, height: 1 }, scene);
      g.material = this.skidMat;
      g.isPickable = false;
      g.setEnabled(false);
      g.position.y = 0.046 + (i % 24) * 0.0009;
      this.skids.push({ mesh: g, life: 0, max: 24, width: 0.28 });
    }
    // glass shards, debris chunks and light tyre smoke share small ring pools
    const nGlass = low ? 20 : 44;
    this.makePuffs(this.glass, 'fxGlass', nGlass, this.glassMat, scene);
    const nDebris = low ? 12 : 26;
    for (let i = 0; i < nDebris; i++) {
      const m = MeshBuilder.CreateBox('fxDebris' + i, { width: 0.12, height: 0.07, depth: 0.16 }, scene);
      m.material = this.debrisMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.debrisChunks.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, max: 3.2, spin: 0, bounces: 0, size: 1 });
    }
    this.makePuffs(this.tyrePuffs, 'fxTyreSmoke', low ? 18 : 40, this.tyreSmokeMat, scene);
  }

  private makePuffs(pool: Puff[], name: string, n: number, mat: StandardMaterial, scene: Scene): void {
    for (let i = 0; i < n; i++) {
      const p = MeshBuilder.CreatePlane(name + i, { size: 1 }, scene);
      p.material = mat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      pool.push({ mesh: p, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.2, grav: 0, drag: 0, bounce: 0, grow: 1 });
    }
  }

  private emit(
    pool: Puff[],
    idx: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    grav: number,
    drag: number,
    bounce: number,
    grow: number,
  ): void {
    const p = pool[idx % pool.length];
    p.mesh.position.set(x, y, z);
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = p.max = life;
    p.size = size;
    p.grav = grav;
    p.drag = drag;
    p.bounce = bounce;
    p.grow = grow;
    p.mesh.scaling.set(size, size, 1);
    p.mesh.setEnabled(true);
  }

  /* ------------------------------ weapons ------------------------------ */

  /** Bullet trail from the muzzle to the impact point. */
  tracer(from: Vector3, to: Vector3) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    const dir = to.subtract(from);
    const len = dir.length();
    if (len < 0.05) return;
    t.mesh.position.copyFrom(from).addInPlace(dir.scale(0.5));
    t.mesh.lookAt(to);
    t.mesh.scaling.set(1, 1, len);
    t.mesh.setEnabled(true);
    t.life = t.max;
    this.counts.tracers++;
  }

  /** Star-shaped muzzle flash + soft glow behind it, with a few forward sparks. */
  muzzleFlash(pos: Vector3, big = false) {
    if (this.muzzleLights.length === 0) {
      for (let i = 0; i < 2; i++) {
        this.muzzleLights.push(new PointLight('fxMuzzleLight' + i, this.scene));
        this.muzzleLightLife.push(0);
        this.muzzleLightMax.push(0.001);
        this.muzzleLightPower.push(0);
      }
    }
    {
      const li = this.muzzleLightIdx++ % this.muzzleLights.length;
      const L = this.muzzleLights[li];
      L.position.copyFrom(pos);
      L.range = big ? 20 : 13;
      this.muzzleLightPower[li] = big ? 3.4 : 2.6;
      this.muzzleLightMax[li] = big ? 0.07 : 0.05;
      this.muzzleLightLife[li] = this.muzzleLightMax[li];
      L.intensity = this.muzzleLightPower[li];
      L.diffuse = new Color3(1.0, 0.78, 0.42);
    }
    const m = this.muzzle[this.muzzleIdx++ % this.muzzle.length];
    const s = (big ? 2.0 : 1.3) * (0.85 + this.rng.next() * 0.3);
    m.star.position.copyFrom(pos);
    m.star.scaling.set(s, s, s);
    m.star.setEnabled(true);
    m.glow.position.copyFrom(pos);
    const gs = s * 1.7;
    m.glow.scaling.set(gs, gs, gs);
    m.glow.setEnabled(true);
    m.size = s;
    m.max = m.life = big ? 0.07 : 0.05;
    this.counts.muzzle++;
    // hot sparks thrown forward
    const n = this.low ? 2 : big ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const sp = 5 + this.rng.next() * (big ? 9 : 5);
      this.sparkIdx++;
      this.emit(
        this.sparks,
        this.sparkIdx,
        pos.x,
        pos.y,
        pos.z,
        (this.rng.next() - 0.5) * sp,
        (this.rng.next() - 0.2) * sp * 0.4,
        (this.rng.next() - 0.5) * sp,
        0.1 + this.rng.next() * 0.12,
        0.07 + this.rng.next() * 0.05,
        9,
        0,
        0.3,
        0.25,
      );
    }
    // thin wisp of propellant smoke
    if (!this.low) {
      this.smokeIdx++;
      this.emit(
        this.smoke,
        this.smokeIdx,
        pos.x,
        pos.y + 0.05,
        pos.z,
        (this.rng.next() - 0.5) * 0.5,
        0.5 + this.rng.next() * 0.4,
        (this.rng.next() - 0.5) * 0.5,
        0.4 + this.rng.next() * 0.25,
        big ? 0.2 : 0.14,
        0,
        1.2,
        0,
        2.4,
      );
    }
  }

  /** Ejected brass casing that spins, bounces and settles. */
  shell(pos: Vector3, rightX: number, rightZ: number, fwdX = 0, fwdZ = 0) {
    const s = this.shells[this.shellIdx++ % this.shells.length];
    s.mesh.position.copyFrom(pos);
    s.vx = rightX * (1.8 + this.rng.next() * 1.4) + fwdX * 0.8;
    s.vy = 2 + this.rng.next() * 1.4;
    s.vz = rightZ * (1.8 + this.rng.next() * 1.4) + fwdZ * 0.8;
    s.life = 2.4;
    s.spin = 10 + this.rng.next() * 14;
    s.bounces = 0;
    s.rest = false;
    s.mesh.rotationQuaternion = null;
    s.mesh.setEnabled(true);
    this.counts.shells++;
  }

  /* ------------------------------ impacts ------------------------------ */

  /** Red mist plus heavier droplets that fall to the ground. heavy = bigger splatter. */
  bloodBurst(pos: Vector3, dirX: number, dirZ: number, heavy = false) {
    if (!this.bloodEnabled) return;
    const n = this.low ? (heavy ? 9 : 5) : heavy ? 18 : 9;
    for (let i = 0; i < n; i++) {
      const sp = heavy ? 3.2 : 2.2;
      this.bloodIdx++;
      this.emit(
        this.blood,
        this.bloodIdx,
        pos.x + (this.rng.next() - 0.5) * 0.3,
        pos.y + (this.rng.next() - 0.5) * 0.5,
        pos.z + (this.rng.next() - 0.5) * 0.3,
        dirX * sp * (0.4 + this.rng.next()) + (this.rng.next() - 0.5) * 2.2,
        0.6 + this.rng.next() * (heavy ? 2.6 : 1.8),
        dirZ * sp * (0.4 + this.rng.next()) + (this.rng.next() - 0.5) * 2.2,
        0.32 + this.rng.next() * 0.38,
        (heavy ? 0.17 : 0.12) * (0.7 + this.rng.next() * 0.7),
        3.2,
        1.5,
        0,
        2.0,
      );
    }
    // droplets that arc and hit the floor
    const nd = this.low ? (heavy ? 5 : 3) : heavy ? 10 : 5;
    for (let i = 0; i < nd; i++) {
      const sp = heavy ? 4.4 : 3.2;
      this.bloodIdx++;
      this.emit(
        this.blood,
        this.bloodIdx,
        pos.x + (this.rng.next() - 0.5) * 0.15,
        pos.y + (this.rng.next() - 0.3) * 0.3,
        pos.z + (this.rng.next() - 0.5) * 0.15,
        dirX * sp * (0.3 + this.rng.next()) + (this.rng.next() - 0.5) * 1.8,
        0.8 + this.rng.next() * 2.2,
        dirZ * sp * (0.3 + this.rng.next()) + (this.rng.next() - 0.5) * 1.8,
        0.55 + this.rng.next() * 0.4,
        0.05 + this.rng.next() * 0.03,
        17,
        0,
        0.2,
        0.8,
      );
    }
    this.counts.blood += n + nd;
  }

  /** Random spark shower around a point. */
  sparkBurst(pos: Vector3, n = 6) {
    const k = this.low ? Math.max(2, Math.round(n * 0.6)) : n;
    for (let i = 0; i < k; i++) {
      this.sparkIdx++;
      this.emit(
        this.sparks,
        this.sparkIdx,
        pos.x,
        pos.y,
        pos.z,
        (this.rng.next() - 0.5) * 6,
        this.rng.next() * 3.5,
        (this.rng.next() - 0.5) * 6,
        0.16 + this.rng.next() * 0.22,
        0.07 + this.rng.next() * 0.06,
        16,
        0,
        0.35,
        0.25,
      );
    }
    this.counts.sparks += k;
  }

  /** Directional spark spray around a surface normal (richer metal hits). */
  sparkSpray(pos: Vector3, nx: number, ny: number, nz: number, n = 8) {
    const k = this.low ? Math.max(3, Math.round(n * 0.5)) : n;
    for (let i = 0; i < k; i++) {
      const sp = 3 + this.rng.next() * 8;
      this.sparkIdx++;
      this.emit(
        this.sparks,
        this.sparkIdx,
        pos.x + nx * 0.06,
        pos.y + ny * 0.06,
        pos.z + nz * 0.06,
        nx * sp + (this.rng.next() - 0.5) * 4.5,
        ny * sp + 0.8 + this.rng.next() * 2.4,
        nz * sp + (this.rng.next() - 0.5) * 4.5,
        0.16 + this.rng.next() * 0.3,
        0.07 + this.rng.next() * 0.07,
        17,
        0,
        0.4,
        0.2,
      );
    }
    this.counts.sparks += k;
  }

  /** Shower of glass shards (windscreens, side windows) thrown along (dx,dz). */
  glassBurst(pos: Vector3, dx = 0, dz = 0) {
    if (this.glass.length === 0) return;
    const n = this.low ? 7 : 15;
    for (let i = 0; i < n; i++) {
      const sp = 1.6 + this.rng.next() * 4.2;
      this.glassIdx++;
      this.emit(
        this.glass,
        this.glassIdx,
        pos.x + (this.rng.next() - 0.5) * 0.3,
        pos.y + (this.rng.next() - 0.5) * 0.3,
        pos.z + (this.rng.next() - 0.5) * 0.3,
        dx * sp + (this.rng.next() - 0.5) * 3.4,
        0.8 + this.rng.next() * 3.0,
        dz * sp + (this.rng.next() - 0.5) * 3.4,
        0.45 + this.rng.next() * 0.55,
        0.045 + this.rng.next() * 0.055,
        13,
        0.4,
        0.25,
        0.55,
      );
    }
    this.counts.glass += n;
  }

  /** Dark chunks of bodywork thrown out of an explosion. */
  debris(pos: Vector3, n = 14) {
    if (this.debrisChunks.length === 0) return;
    const k = this.low ? Math.max(4, Math.round(n * 0.45)) : n;
    for (let i = 0; i < k; i++) {
      const d = this.debrisChunks[this.debrisIdx++ % this.debrisChunks.length];
      const a = this.rng.next() * 6.283;
      const sp = 3 + this.rng.next() * 9;
      d.mesh.position.set(pos.x + (this.rng.next() - 0.5) * 0.4, pos.y + 0.25 + this.rng.next() * 0.5, pos.z + (this.rng.next() - 0.5) * 0.4);
      d.mesh.rotation.set(this.rng.next() * 3, this.rng.next() * 3, this.rng.next() * 3);
      d.vx = Math.cos(a) * sp;
      d.vy = 3 + this.rng.next() * 7;
      d.vz = Math.sin(a) * sp;
      d.life = d.max = 2.4 + this.rng.next() * 1.6;
      d.spin = 6 + this.rng.next() * 12;
      d.bounces = 0;
      d.size = 0.6 + this.rng.next() * 0.9;
      d.mesh.scaling.set(d.size, d.size, d.size);
      d.mesh.setEnabled(true);
    }
    this.counts.debris += k;
  }

  /** Tiny puff of dust kicked up by a running footstep (rate-capped). */
  footDust(x: number, y: number, z: number) {
    if (this.footCd > 0) return;
    this.footCd = this.low ? 0.42 : 0.16;
    this.dustIdx++;
    this.emit(
      this.dust,
      this.dustIdx,
      x + (this.rng.next() - 0.5) * 0.1,
      y + 0.04,
      z + (this.rng.next() - 0.5) * 0.1,
      (this.rng.next() - 0.5) * 0.5,
      0.25 + this.rng.next() * 0.3,
      (this.rng.next() - 0.5) * 0.5,
      0.35 + this.rng.next() * 0.2,
      0.1 + this.rng.next() * 0.06,
      -0.1,
      2.2,
      0,
      2.2,
    );
  }

  /** Light grey tyre smoke from a hard skid / burnout / flat tyre. strength 0..1. */
  tyreSmoke(x: number, y: number, z: number, strength = 1) {
    const k = Math.max(0, Math.min(1, strength));
    if (k <= 0.02 || this.tyrePuffs.length === 0) return;
    this.tyreAcc += k * (this.low ? 0.2 : 0.42);
    let guard = 0;
    while (this.tyreAcc >= 1 && guard++ < 2) {
      this.tyreAcc -= 1;
      this.tyreIdx++;
      this.emit(
        this.tyrePuffs,
        this.tyreIdx,
        x + (this.rng.next() - 0.5) * 0.2,
        y + 0.05,
        z + (this.rng.next() - 0.5) * 0.2,
        (this.rng.next() - 0.5) * 0.8,
        0.5 + this.rng.next() * 0.9,
        (this.rng.next() - 0.5) * 0.8,
        1.0 + this.rng.next() * 0.8,
        (0.6 + this.rng.next() * 0.35) * (0.8 + 0.4 * k),
        -0.15,
        1.4,
        0,
        2.6,
      );
      this.counts.smoke++;
    }
  }

  /** Puff of dust / debris kicked up where a bullet hits concrete or dirt. */
  dustPuff(pos: Vector3, nx: number, ny: number, nz: number, n = 2) {
    const k = this.low ? 1 : n;
    for (let i = 0; i < k; i++) {
      this.dustIdx++;
      this.emit(
        this.dust,
        this.dustIdx,
        pos.x + (this.rng.next() - 0.5) * 0.12,
        pos.y + (this.rng.next() - 0.5) * 0.12,
        pos.z + (this.rng.next() - 0.5) * 0.12,
        nx * (0.6 + this.rng.next()) + (this.rng.next() - 0.5) * 0.9,
        0.3 + this.rng.next() * 0.7 + Math.max(0, ny) * 0.6,
        nz * (0.6 + this.rng.next()) + (this.rng.next() - 0.5) * 0.9,
        0.45 + this.rng.next() * 0.35,
        0.14 + this.rng.next() * 0.1,
        0.4,
        1.8,
        0,
        2.4,
      );
    }
  }

  /** Grey smoke at a point (explosions, wrecked cars, big crashes). */
  smokePuff(pos: Vector3, dark = 1, size = 0.5) {
    this.smokeIdx++;
    this.emit(
      this.smoke,
      this.smokeIdx,
      pos.x + (this.rng.next() - 0.5) * 0.3,
      pos.y + this.rng.next() * 0.2,
      pos.z + (this.rng.next() - 0.5) * 0.3,
      (this.rng.next() - 0.5) * 0.7,
      1.0 + this.rng.next() * 1.2,
      (this.rng.next() - 0.5) * 0.7,
      1.2 + this.rng.next() * 1.1,
      size * (0.75 + this.rng.next() * 0.5) * (0.8 + 0.25 * dark),
      0,
      0.7,
      0,
      2.8,
    );
    this.counts.smoke++;
  }

  /**
   * Bullet hole / chip mark on a surface. Call once per impact.
   * kind: 'metal' sprays hot sparks, 'concrete' throws dust, 'glass' is a small burst.
   */
  impact(pos: Vector3, nx: number, ny: number, nz: number, kind: 'metal' | 'concrete' | 'glass' = 'concrete') {
    const l = Math.hypot(nx, ny, nz) || 1;
    const x = nx / l;
    const y = ny / l;
    const z = nz / l;
    if (kind === 'metal') {
      this.sparkSpray(pos, x, y, z, 9);
      if (!this.low) this.smokePuff(pos, 1.4, 0.16);
      this.impactMark(pos, x, y, z, 0.1);
    } else if (kind === 'glass') {
      this.sparkSpray(pos, x, y, z, 4);
      this.impactMark(pos, x, y, z, 0.12);
    } else {
      this.dustPuff(pos, x, y, z, 3);
      this.sparkBurst(pos, 2);
      this.impactMark(pos, x, y, z, 0.12);
    }
  }

  /** Small dark bullet-hole decal stuck to a surface (fades after ~14 s). */
  impactMark(pos: Vector3, nx: number, ny: number, nz: number, size = 0.12) {
    const m = this.marks[this.markIdx++ % this.marks.length];
    const l = Math.hypot(nx, ny, nz) || 1;
    const x = nx / l;
    const y = ny / l;
    const z = nz / l;
    m.mesh.rotationQuaternion = null;
    if (Math.abs(y) > 0.85) {
      m.mesh.position.set(pos.x, pos.y + (y > 0 ? 0.03 : -0.03), pos.z);
      m.mesh.rotation.set(y > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0);
    } else {
      m.mesh.position.set(pos.x + x * 0.03, pos.y + y * 0.03, pos.z + z * 0.03);
      m.mesh.rotation.set(0, 0, 0);
      this.tmp.set(pos.x + x, pos.y + y, pos.z + z);
      m.mesh.lookAt(this.tmp);
    }
    const s = size * (0.8 + this.rng.next() * 0.5);
    m.mesh.scaling.set(s, s, s);
    m.mesh.setEnabled(true);
    m.life = m.max;
  }

  /** Blood pool on the ground. */
  bloodDecal(x: number, z: number, size = 1.4, groundY = 0) {
    if (!this.bloodEnabled) return;
    const d = this.decals[this.decalIdx++ % this.decals.length];
    d.mesh.position.x = x;
    d.mesh.position.z = z;
    d.mesh.position.y = groundY + 0.028 + (this.decalIdx % 40) * 0.0004;
    d.mesh.rotation.y = this.rng.next() * Math.PI * 2;
    const s = size * (0.8 + this.rng.next() * 0.6);
    d.mesh.scaling.set(s, 1, s);
    d.mesh.setEnabled(true);
    d.life = d.max;
    this.counts.decals++;
  }

  /* ------------------------------ fire / smoke ------------------------------ */

  /**
   * Wreck / explosion: fireball with a flash and shockwave ring, a column of
   * dark smoke, flying sparks and a scorch mark on the ground.
   */
  explosion(pos: Vector3, scale = 1) {
    const S = Math.max(0.5, scale);
    // flash + hot core
    const b = this.blasts[this.blastIdx++ % this.blasts.length];
    b.mesh.position.copyFrom(pos);
    b.mesh.setEnabled(true);
    b.life = b.max = 0.17;
    b.size = 3.2 * S;
    b.grow = 1.6;
    b.mesh.scaling.set(b.size, b.size, b.size);
    // short hot white-out halo around the flash, then a second faint wave
    const halo = this.blasts[this.blastIdx++ % this.blasts.length];
    halo.mesh.position.copyFrom(pos);
    halo.mesh.setEnabled(true);
    halo.life = halo.max = 0.11;
    halo.size = 6.4 * S;
    halo.grow = 1.25;
    halo.mesh.scaling.set(halo.size, halo.size, halo.size);

    // bodywork chunks thrown across the road
    this.debris(pos, 16);

    const ring = this.rings[this.ringIdx++ % this.rings.length];
    ring.mesh.position.set(pos.x, 0.09, pos.z);
    ring.mesh.setEnabled(true);
    ring.life = ring.max = 0.5;
    ring.size = 1.6 * S;
    ring.grow = 4.2;
    ring.mesh.scaling.set(ring.size, 1, ring.size);

    // fireball: several teardrop flames that rise and swell
    const nf = this.low ? 5 : 11;
    for (let i = 0; i < nf; i++) {
      const a = this.rng.next() * 6.283;
      const r = this.rng.next() * 0.9 * S;
      this.flameIdx++;
      this.emit(
        this.flames,
        this.flameIdx,
        pos.x + Math.cos(a) * r,
        pos.y + 0.2 + this.rng.next() * 0.7 * S,
        pos.z + Math.sin(a) * r,
        Math.cos(a) * 1.2,
        1.4 + this.rng.next() * 2.6,
        Math.sin(a) * 1.2,
        0.32 + this.rng.next() * 0.5,
        (0.9 + this.rng.next() * 0.9) * S,
        0,
        1.2,
        0,
        0.35,
      );
    }
    // column of smoke that lingers
    const ns = this.low ? 8 : 18;
    for (let i = 0; i < ns; i++) {
      const a = this.rng.next() * 6.283;
      const r = this.rng.next() * 1.1 * S;
      this.smokeIdx++;
      this.emit(
        this.smoke,
        this.smokeIdx,
        pos.x + Math.cos(a) * r,
        pos.y + 0.3 + this.rng.next() * 1.4 * S,
        pos.z + Math.sin(a) * r,
        Math.cos(a) * (0.5 + this.rng.next()),
        1.3 + this.rng.next() * 2.2,
        Math.sin(a) * (0.5 + this.rng.next()),
        1.8 + this.rng.next() * 1.6,
        (0.7 + this.rng.next() * 0.7) * S,
        0,
        0.8,
        0,
        3.0,
      );
      this.counts.smoke++;
    }
    // sparks flying out
    const nsp = this.low ? 14 : 32;
    for (let i = 0; i < nsp; i++) {
      const a = this.rng.next() * 6.283;
      const sp = 5 + this.rng.next() * 13;
      this.sparkIdx++;
      this.emit(
        this.sparks,
        this.sparkIdx,
        pos.x,
        pos.y + 0.3,
        pos.z,
        Math.cos(a) * sp,
        2 + this.rng.next() * 8,
        Math.sin(a) * sp,
        0.3 + this.rng.next() * 0.6,
        0.08 + this.rng.next() * 0.08,
        15,
        0.4,
        0.4,
        0.2,
      );
    }
    this.counts.sparks += nsp;
    // scorch mark on the road
    const sc = this.scorches[this.scorchIdx++ % this.scorches.length];
    sc.mesh.position.x = pos.x;
    sc.mesh.position.z = pos.z;
    const ss = 4.2 * S;
    sc.mesh.scaling.set(ss, 1, ss);
    sc.mesh.rotation.y = this.rng.next() * 6.283;
    sc.mesh.setEnabled(true);
    sc.life = sc.max;
    this.counts.explosions++;
  }

  /**
   * Call every frame for a damaged/wrecked car. intensity 0..1: light grey
   * smoke at low values, thick dark smoke and flames above ~0.7.
   */
  carSmoke(x: number, y: number, z: number, intensity: number) {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.02) return;
    this.smokeAcc += k * (this.low ? 0.3 : 0.55);
    let guard = 0;
    while (this.smokeAcc >= 1 && guard++ < 3) {
      this.smokeAcc -= 1;
      this.smokeIdx++;
      this.emit(
        this.smoke,
        this.smokeIdx,
        x + (this.rng.next() - 0.5) * 0.35,
        y + this.rng.next() * 0.2,
        z + (this.rng.next() - 0.5) * 0.35,
        (this.rng.next() - 0.5) * 0.5,
        1.0 + this.rng.next() * 1.3 + k * 0.9,
        (this.rng.next() - 0.5) * 0.5,
        1.4 + this.rng.next() * 1.2,
        0.55 + this.rng.next() * 0.3 + k * 0.25,
        0,
        0.7,
        0,
        2.8,
      );
      this.counts.smoke++;
    }
    if (k > 0.68) {
      this.flameAcc += (k - 0.68) * (this.low ? 0.5 : 1.0);
      let fg = 0;
      while (this.flameAcc >= 1 && fg++ < 2) {
        this.flameAcc -= 1;
        this.flameIdx++;
        this.emit(
          this.flames,
          this.flameIdx,
          x + (this.rng.next() - 0.5) * 0.55,
          y + 0.05,
          z + (this.rng.next() - 0.5) * 0.55,
          (this.rng.next() - 0.5) * 0.5,
          1.5 + this.rng.next() * 1.5,
          (this.rng.next() - 0.5) * 0.5,
          0.26 + this.rng.next() * 0.3,
          0.32 + this.rng.next() * 0.22,
          0,
          1.0,
          0,
          0.35,
        );
      }
    }
  }

  /* ------------------------------ tyre marks ------------------------------ */

  /**
   * Lay one skid-mark quad from (x1,z1) to (x2,z2). width in metres (≈0.26 per
   * tyre), strength 0..1 scales the darkness/width. Ring-buffered: old marks
   * fade out after ~24 s.
   */
  skidSegment(x1: number, z1: number, x2: number, z2: number, width = 0.28, strength = 1) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05 || len > 14) return;
    const s = this.skids[this.skidIdx++ % this.skids.length];
    s.mesh.position.set((x1 + x2) * 0.5, s.mesh.position.y, (z1 + z2) * 0.5);
    s.mesh.rotation.y = Math.atan2(dx, dz);
    s.width = width * (0.72 + 0.28 * Math.max(0, Math.min(1, strength)));
    s.mesh.scaling.set(s.width, 1, len + 0.08);
    s.mesh.setEnabled(true);
    s.life = s.max;
    this.counts.skids++;
  }

  /** Short skid mark at a wheel position (yaw = car heading). */
  skid(x: number, z: number, yaw: number, width = 0.28, strength = 1) {
    const hx = Math.sin(yaw) * 0.3;
    const hz = Math.cos(yaw) * 0.3;
    this.skidSegment(x - hx, z - hz, x + hx, z + hz, width, strength);
  }

  /* ------------------------------ update ------------------------------ */

  private stepPuffs(arr: Puff[], dt: number) {
    for (const p of arr) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.setEnabled(false);
        continue;
      }
      p.vy -= p.grav * dt;
      if (p.drag > 0) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vz *= d;
      }
      const pos = p.mesh.position;
      pos.x += p.vx * dt;
      pos.y += p.vy * dt;
      pos.z += p.vz * dt;
      if (pos.y < 0.035 && p.vy < 0) {
        pos.y = 0.035;
        if (p.bounce > 0) {
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.55;
          p.vz *= 0.55;
          if (p.vy < 0.55) {
            p.vy = 0;
            p.bounce = 0;
            p.grav = 0;
            p.vx = 0;
            p.vz = 0;
          }
        } else {
          p.vy = 0;
          p.vx *= 0.4;
          p.vz *= 0.4;
        }
      }
      const k = p.life / p.max;
      const sz = p.size * (1 + (1 - k) * (p.grow - 1));
      p.mesh.scaling.set(sz, sz, 1);
    }
  }

  update(dt: number) {
    if (this.footCd > 0) this.footCd -= dt;
    for (let i = 0; i < this.muzzleLights.length; i++) {
      if (this.muzzleLightLife[i] <= 0) continue;
      this.muzzleLightLife[i] -= dt;
      const k = Math.max(0, this.muzzleLightLife[i] / this.muzzleLightMax[i]);
      this.muzzleLights[i].intensity = this.muzzleLightPower[i] * k * k;
    }
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) t.mesh.setEnabled(false);
    }
    for (const f of this.muzzle) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.star.setEnabled(false);
        f.glow.setEnabled(false);
        continue;
      }
      // shrink the flash as it dies; the sprite sits on a billboard so only scale changes show
      const k = f.life / f.max;
      const s = f.size * (0.45 + 0.55 * k);
      f.star.scaling.set(s, s, s);
      const gs = s * 1.7;
      f.glow.scaling.set(gs, gs, gs);
    }
    for (const b of this.blasts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.setEnabled(false);
        continue;
      }
      const k = b.life / b.max;
      const sz = b.size * (1 + (1 - k) * (b.grow - 1));
      b.mesh.scaling.set(sz, sz, sz);
    }
    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.setEnabled(false);
        continue;
      }
      const k = r.life / r.max;
      const sz = r.size * (1 + (1 - k) * (r.grow - 1));
      r.mesh.scaling.set(sz, 1, sz);
    }
    this.stepPuffs(this.blood, dt);
    this.stepPuffs(this.sparks, dt);
    this.stepPuffs(this.dust, dt);
    this.stepPuffs(this.smoke, dt);
    this.stepPuffs(this.flames, dt);
    this.stepPuffs(this.glass, dt);
    this.stepPuffs(this.tyrePuffs, dt);
    for (const d of this.debrisChunks) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.setEnabled(false);
        continue;
      }
      d.vy -= 20 * dt;
      const pos = d.mesh.position;
      pos.x += d.vx * dt;
      pos.y += d.vy * dt;
      pos.z += d.vz * dt;
      d.mesh.rotation.x += d.spin * dt;
      d.mesh.rotation.z += d.spin * 0.6 * dt;
      if (pos.y < 0.05 && d.vy < 0) {
        pos.y = 0.05;
        d.bounces++;
        if (d.bounces > 2 || Math.abs(d.vy) < 1.2) {
          d.vy = 0;
          d.vx *= 0.3;
          d.vz *= 0.3;
          d.spin *= 0.3;
        } else {
          d.vy = -d.vy * 0.32;
          d.vx *= 0.6;
          d.vz *= 0.6;
          d.spin *= 0.6;
        }
      }
      // shrink away at the end of life
      const k = d.life / d.max;
      const s = d.size * (k < 0.2 ? k / 0.2 : 1);
      d.mesh.scaling.set(s, s, s);
    }
    for (const s of this.shells) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.setEnabled(false);
        continue;
      }
      if (s.rest) continue;
      s.vy -= 14 * dt;
      const pos = s.mesh.position;
      pos.x += s.vx * dt;
      pos.y += s.vy * dt;
      pos.z += s.vz * dt;
      s.mesh.rotation.x += s.spin * dt;
      s.mesh.rotation.z += s.spin * 0.4 * dt;
      if (pos.y < 0.03) {
        pos.y = 0.03;
        s.bounces++;
        if (s.bounces > 2 || Math.abs(s.vy) < 0.9) {
          s.vy = 0;
          s.vx = 0;
          s.vz = 0;
          s.rest = true;
          s.mesh.rotation.x = Math.PI / 2;
        } else {
          s.vy = Math.abs(s.vy) * 0.32;
          s.vx *= 0.55;
          s.vz *= 0.55;
          s.spin *= 0.5;
        }
      }
    }
    for (const d of this.decals) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) d.mesh.setEnabled(false);
    }
    for (const m of this.marks) {
      if (m.life <= 0) continue;
      m.life -= dt;
      if (m.life <= 0) m.mesh.setEnabled(false);
    }
    for (const sc of this.scorches) {
      if (sc.life <= 0) continue;
      sc.life -= dt;
      if (sc.life <= 0) sc.mesh.setEnabled(false);
    }
    for (const s of this.skids) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.setEnabled(false);
        continue;
      }
      const tail = 3;
      if (s.life < tail) {
        const k = s.life / tail;
        s.mesh.scaling.x = s.width * (0.3 + 0.7 * k);
      }
    }
  }
}
