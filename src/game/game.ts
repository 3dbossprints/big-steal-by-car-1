import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  FreeCamera,
  GlowLayer,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from './needle';
import { BOUND, DAY_LENGTH, HALF, LANE, NODES, P, START_HOUR, angleLerp, clamp, nodePos, wrapAngle } from './constants';
import { loadGameAssets } from './assets';
import { CarFactory, NO_INPUT, type Car, type CarInput, type CarKind, type CarRole } from './car';
import { Player, PedSystem, HumanFactory, type Ped, type PedDirector } from './actors';
import { WEAPONS, WEAPON_ORDER, freshArsenal, type Arsenal, type WeaponId } from './weapons';
import { CombatFx } from './combat';
import { Hud2d, type Hud2dBar } from './hud2d';
import { createNeonTexture } from './textures';
import { Environment } from './env';
import { Input } from './input';
import { Minimap } from './minimap';
import { JOBS, MissionSystem, type MissionHost } from './missions';
import { Physics } from './physics';
import { GameAudio } from './audio';
import { makeRng, type Rng } from './rng';
import { DIRS, aiDriveTo, driveTraffic, placeTrafficCar, type AiContext } from './traffic';
import { freshSave, loadSave, writeSave } from './save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type SaveData, type Screen, type Settings, type Stats, type Toast } from './types';
import { World } from './world';
import { nearestRoad, primeLondonMap } from './londonGeo';
import { stepCar, resolveCarWorld, stepPhysicsCar } from './carPhysics';
import { GameExtras, type GameExtrasShape } from './gameExtras';
import { GameExtras2, type GameExtras2Shape } from './gameExtras2';
import { GameExtras3, type GameExtras3Shape } from './gameExtras3';
import { GameExtras4, type GameExtras4Shape } from './gameExtras4';
import { GameExtras5, type GameExtras5Shape } from './gameExtras5';
import { GameExtras6, type GameExtras6Shape } from './gameExtras6';
import { GameIntro } from './intro';
import { localAssetList, preloadFiles } from './preload';
import type { LoadInfo } from './types';
import { GamePolice, type GamePoliceShape } from './police';

export interface GameCallbacks {
  onHud: (h: HudState) => void;
  onPause: () => void;
  onOpenJobs: () => void;
  onEscapeBack: () => void;
}

interface Prop {
  mesh: Mesh;
  agg: PhysicsAggregate | null;
  home: Vector3;
  vx: number;
  vy: number;
  vz: number;
  sx: number;
  sy: number;
  sz: number;
  hit: boolean;
  hitT: number;
  mass: number;
  radius: number;
}

const TRAFFIC_KINDS: CarKind[] = ['sedan', 'sedan', 'taxi', 'taxi', 'van', 'sports', 'bus', 'lorry', 'sedan', 'suv', 'taxi', 'gt', 'sedan', 'bus', 'van', 'lorry'];

interface Pickup {
  kind: 'health' | 'armour' | 'ammo';
  x: number;
  z: number;
  mesh: TransformNode;
  taken: boolean;
  respawn: number;
  phase: number;
}

interface CashDrop {
  x: number;
  z: number;
  amount: number;
  mesh: Mesh;
  life: number;
}

export class Game implements MissionHost {
  engine: Engine;
  scene: Scene;
  camera: FreeCamera;
  input: Input;
  env!: Environment;
  world!: World;
  carFactory!: CarFactory;
  player!: Player;
  humans!: HumanFactory;
  peds!: PedSystem;
  missions!: MissionSystem;
  physics = new Physics();
  audio = new GameAudio();
  shadowGen: ShadowGenerator | null = null;
  glow: GlowLayer | null = null;
  pipeline: DefaultRenderingPipeline | null = null;
  rng: Rng = makeRng(1337);
  minimap: Minimap | null = null;

  cars: Car[] = [];
  carObj: Car | null = null;
  props: Prop[] = [];

  screen: Screen = 'title';
  loading = true;
  loadProgress = 0;
  ready = false;
  loadInfo!: LoadInfo;
  ownedVehicles!: string[];
  ownedProperties!: string[];
  routeTarget: { x: number; z: number } | null = null;
  routePts: { x: number; z: number }[] = [];
  routeMesh: Mesh | null = null;
  routeDist = 0;
  gpsMat: StandardMaterial | null = null;
  rentAcc = 0;
  rentPaid = 0;
  mapFromPause = false;
  mapData: any = null;
  voice: any = null;
  radioName = '';
  loaded = false;

  clock = START_HOUR;
  money = 500;
  stats: Stats = { ...DEFAULT_STATS };
  settings: Settings = { ...DEFAULT_SETTINGS };
  wanted = 0;
  heat = 0;
  private heatTimer = 0;
  health = 100;
  time = 0;
  private realTime = 0;
  toasts: Toast[] = [];
  private toastId = 1;
  result: HudState['result'] = null;
  private resultUntil = 0;
  prompt = '';
  nearCar: Car | null = null;

  // weapons / combat / health
  arsenal: Arsenal = freshArsenal();
  weapon: WeaponId = 'pistol';
  reloadT = 0;
  fireCd = 0;
  aiming = false;
  recoil = 0;
  armour = 0;
  hitT = 0;
  hitKill = false;
  hurtFlash = 0;
  hurtDir: number | null = null;
  fx: CombatFx | null = null;
  hud2d: Hud2d | null = null;
  private hud2dCanvas: HTMLCanvasElement | null = null;
  footCops: Ped[] = [];
  private footCopCd = 0;
  private hitTargetPeds = new Set<number>();
  pickups: Pickup[] = [];
  cashDrops: CashDrop[] = [];
  storePos = { x: 9.6, z: 28 };
  private lastGunWanted = -20;
  private dryClickT = 0;

  hasSave = false;
  savedMoney = 0;
  saveNote = '';
  private saveTimer = 0;
  private copSpawnCd = 0;
  private bustT = 0;
  private downTimer = 0;
  private downReason: 'busted' | 'wasted' = 'busted';
  private hpHurtCd = 0;
  private pedHitCd = 0;
  private crashCd = 0;
  private hornCd = 0;
  private recycleT = 0;
  private newWantedNotice = 0;
  private wasLocked = false;
  private qualityPref: 'high' | 'low' = 'high';
  private voicePreloadEnabled = false;
  private voicePreloadDevice: 'webgpu' | 'wasm' | undefined = undefined;
  private savedRoute: { x: number; z: number } | null = null;
  private lastFrameAt = 0;

  // camera
  private camYaw = 0;
  private camPitch = 0.24;
  private camOrbit = 0;
  private camOrbitT = 0;
  private camPos = new Vector3(0, 12, -14);
  private camTarget = new Vector3(0, 1.6, 0);
  private camFov = 0.92;
  private attractT = 0;

  private hudTimer = 0;
  private hudDirty = true;
  private lastT = 0;
  private beforeUnload = () => {
    if (this.screen === 'playing' || this.screen === 'paused') this.saveNow(false);
  };

  constructor(private canvas: HTMLCanvasElement, quality: 'high' | 'low', private cb: GameCallbacks) {
    this.engine = new Engine(canvas, quality);
    this.engine.setHardwareScalingLevel(1 / Math.min(1.5, window.devicePixelRatio || 1));
    this.scene = new Scene(this.engine);
    this.camera = new FreeCamera('camera', new Vector3(0, 40, -150), this.scene);
    this.camera.minZ = 0.25;
    this.camera.maxZ = 2800;
    this.camera.fov = 0.92;
    this.scene.activeCamera = this.camera;
    this.input = new Input(canvas);
    this.input.onEscape = () => {
      if (this.screen === 'intro') (this as any).endIntro();
      else if (this.screen === 'playing') this.cb.onPause();
      else if (this.screen === 'paused' || this.screen === 'jobs' || this.screen === 'controls' || this.screen === 'map') this.cb.onEscapeBack();
    };
    this.input.onLockLost = () => {
      if (this.screen === 'playing' && document.hasFocus() && !(this as any).aiDialogueState?.open) this.cb.onPause();
    };
    canvas.addEventListener('click', () => {
      if (this.screen === 'playing' && !this.input.locked) this.input.requestLock();
    });
    window.addEventListener('beforeunload', this.beforeUnload);
    (window as unknown as { __GVH__?: Game; __BSC__?: Game }).__GVH__ = this;
    (window as unknown as { __GVH__?: Game; __BSC__?: Game }).__BSC__ = this;
    this.engine.runRenderLoop(() => this.frame());
    void this.init(quality);
  }

  /* ================================================================== */
  /* Loading                                                             */
  /* ================================================================== */

  private async init(quality: 'high' | 'low') {
    this.qualityPref = quality;
    const saved = loadSave();
    if (saved) {
      this.hasSave = true;
      this.savedMoney = saved.money;
      this.money = saved.money;
      this.stats = saved.stats;
      this.settings = saved.settings;
      this.clock = saved.clock;
      this.ownedVehicles = saved.ownedVehicles ?? [];
      this.ownedProperties = saved.properties ?? [];
      this.savedRoute = saved.route ?? null;
    }
    this.audio.soundOn = this.settings.audio;
    this.audio.musicOn = this.settings.music;
    this.audio.setMasterVolume(this.settings.volume ?? 0.7);
    await this.pass6Init();
    if (saved?.route) {
      this.routeTarget = { x: saved.route.x, z: saved.route.z };
    }
    const ok = await this.runPreload(quality);
    if (!ok) {
      this.pushHud(true);
      return;
    }
    await this.finishInit(quality);
  }

  /** Download every local file (and the voice pack when AI mode was on before) with real progress. */
  private async runPreload(quality: 'high' | 'low'): Promise<boolean> {
    this.loading = true;
    this.loadInfo = {
      loadedFiles: 0,
      totalFiles: 0,
      bytes: 0,
      totalBytes: 0,
      label: 'Starting download…',
      percent: 0,
      stage: 'files',
      voice: false,
      failed: [],
      error: false,
      note: '',
    };
    this.loadProgress = 0;
    this.pushHud(true);
    await new Promise<void>((r) => setTimeout(r, 30));
    const items = localAssetList(quality);
    const voiceItems = await this.voicePreloadList();
    this.voicePreloadEnabled = voiceItems.length > 0;
    this.loadInfo.voice = this.voicePreloadEnabled;
    items.push(...voiceItems);
    this.loadInfo.totalFiles = items.length;
    let lastPush = 0;
    const res = await preloadFiles(items, (p) => {
      const now = performance.now();
      this.loadInfo.loadedFiles = p.loadedFiles;
      this.loadInfo.totalFiles = p.totalFiles;
      this.loadInfo.bytes = p.bytes;
      this.loadInfo.totalBytes = p.totalBytes;
      this.loadInfo.label = p.currentLabel;
      this.loadInfo.percent = p.percent * 0.82;
      this.loadProgress = this.loadInfo.percent;
      if (now - lastPush > 80) {
        lastPush = now;
        this.pushHud(false);
      }
    });
    const hard = res.failed.filter((f) => !f.optional);
    this.loadInfo.failed = res.failed.map((f) => ({ label: f.label, error: f.error }));
    if (hard.length > 0) {
      this.loadInfo.error = true;
      this.loadInfo.note = `${hard.length} file${hard.length === 1 ? '' : 's'} could not be downloaded. Check your connection, then retry, or continue without the missing files.`;
      this.loadInfo.label = 'Download failed';
      this.pushHud(true);
      return false;
    }
    if (res.failed.length > 0) {
      this.loadInfo.note = 'The voice pack did not download. The game will use the browser voice for AI replies.';
      this.voicePreloadEnabled = false;
    }
    this.loadInfo.percent = 0.82;
    this.loadProgress = 0.82;
    this.loadInfo.label = 'Downloads complete';
    this.pushHud(true);
    return true;
  }

  /** Loading screen Retry button. */
  async retryLoad() {
    if (this.ready || !this.loading) return;
    const ok = await this.runPreload(this.qualityPref);
    if (ok) await this.finishInit(this.qualityPref);
  }

  /** Loading screen "Continue anyway" button: build the world with whatever loaded. */
  async continueAnyway() {
    if (this.ready) return;
    this.loadInfo.error = false;
    this.loadInfo.percent = Math.max(this.loadInfo.percent, 0.82);
    await this.finishInit(this.qualityPref);
  }

  /** Build the world after the download stage. */
  private async finishInit(quality: 'high' | 'low') {
    const step = async (p: number, label?: string) => {
      this.loadProgress = p;
      this.loadInfo.percent = p;
      this.loadInfo.stage = 'world';
      if (label) this.loadInfo.label = label;
      this.pushHud(false);
      await new Promise<void>((r) => setTimeout(r, 16));
    };
    await step(0.83, 'Decoding models and textures…');
    await loadGameAssets(quality);
    await step(0.87, 'Setting up light and sky…');
    this.env = new Environment(this.scene, null);
    // (Pass 11 colour grade lives in needleCore.ts: ACES tone mapping + GradeShader lift, split-tone and vignette.)
    // Real cast shadows in both modes: 2048 map on high, 1024 on low (cheap and still grounds cars and people)
    this.shadowGen = new ShadowGenerator(quality === 'high' ? 4096 : 1024, this.env.sun);
    this.shadowGen.usePercentageCloserFiltering = true;
    this.shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    this.shadowGen.bias = 0.0015;
    this.shadowGen.normalBias = 0.02;
    this.shadowGen.setDarkness(0.35);
    if (quality === 'high') {
      try {
        this.glow = new GlowLayer('glow', this.scene, { blurKernelSize: 40 });
        this.glow.intensity = 0.62;
      } catch {
        this.glow = null;
      }
      try {
        const pipe = new DefaultRenderingPipeline('bscPipe', true, this.scene, [this.camera]);
        pipe.fxaaEnabled = true;
        pipe.bloomEnabled = false;
        pipe.imageProcessingEnabled = true;
        pipe.imageProcessing.toneMappingEnabled = true;
        pipe.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
        pipe.imageProcessing.exposure = 1.02;
        pipe.imageProcessing.contrast = 1.14;
        pipe.imageProcessing.vignetteEnabled = true;
        pipe.imageProcessing.vignetteWeight = 0.85;
        pipe.imageProcessing.vignetteStretch = 0.4;
        pipe.imageProcessing.vignetteColor = new Color4(0.02, 0.015, 0.06, 1);
        pipe.imageProcessing.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
        this.pipeline = pipe;
      } catch (e) {
        console.warn('[GVH] post pipeline unavailable', e);
        this.pipeline = null;
      }
    }
    await step(0.89, 'Mapping London inside the M25…');
    await primeLondonMap();
    await step(0.9, 'Building London…');

    this.world = new World(this.scene, quality);
    this.carFactory = new CarFactory(this.scene, this.shadowGen);
    this.humans = new HumanFactory(this.scene, this.shadowGen);
    this.env.onCubes = (road, water, car) => {
      this.world.setReflection(road, water);
      this.carFactory.setReflection(car);
    };
    this.env.refreshNow();
    await step(0.94, 'Waking up the streets…');
    await this.physics.init(this.scene);
    await step(0.95);
    this.player = new Player(this.scene, this.humans);
    this.player.place(this.world.spawn.x, this.world.spawn.z, 0.6);
    this.peds = new PedSystem(this.scene, this.humans, this.physics, this.world, quality === 'high' ? 64 : 24);
    this.missions = new MissionSystem(this);
    this.spawnStaticWorld(quality);
    this.fx = new CombatFx(this.scene, quality === 'low');
    this.fx.bloodEnabled = this.settings.blood;
    this.buildStore();
    this.spawnPickups();
    const fxCanvas = document.getElementById('gvh-fx') as HTMLCanvasElement | null;
    if (fxCanvas) {
      this.hud2dCanvas = fxCanvas;
      this.hud2d = new Hud2d(fxCanvas);
    }
    await step(0.96, 'Placing traffic and people…');

    // parked cars
    const parkedCount = quality === 'high' ? 30 : 10;
    const spots = [...this.world.parking];
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (let i = 0; i < parkedCount && i < spots.length; i++) {
      const sp = spots[i];
      const kind = this.rng.pick<CarKind>(['sedan', 'sedan', 'sports', 'suv', 'van', 'taxi', 'taxi', 'courier', 'sedan']);
      const car = this.carFactory.create(kind, undefined, 'parked');
      car.place(sp.x, sp.z, sp.yaw);
      this.cars.push(car);
    }
    // traffic
    // pass 9: the street network is much bigger, so more cars keep the roads around the player busy
    // pass 11: denser, London-flavoured mix (cabs, red buses, vans, a rare sports car) after the research pass
    const trafficCount = quality === 'high' ? 44 : 20;
    for (let i = 0; i < trafficCount; i++) this.spawnTraffic(40, 200);
    // extra London traffic around the player + parked cars along the kerbs
    const extra = quality === 'high' ? 20 : 8;
    for (let i = 0; i < extra; i++) this.spawnTraffic(50, 200);
    this.spawnRingParked(quality === 'high' ? 22 : 8);
    await step(0.975, 'Setting the route…');

    const mm = document.getElementById('bsc-minimap') as HTMLCanvasElement | null;
    if (mm) this.minimap = new Minimap(mm);

    // start camera behind the player
    this.camYaw = 0.6;
    this.camPos.set(this.player.x - Math.sin(this.camYaw) * 5.4, 2.6, this.player.z - Math.cos(this.camYaw) * 5.4);
    this.camTarget.set(this.player.x, 1.7, this.player.z);
    // restore a saved GPS route once the world exists
    if (this.routeTarget) {
      this.plotRoute(this.routeTarget.x, this.routeTarget.z, true);
    }
    // Load the local voice engine from the loading screen only when AI mode was enabled before.
    if (this.voicePreloadEnabled && !this.loadInfo.error) {
      this.loadInfo.stage = 'voice';
      this.loadInfo.label = 'Loading the local voice engine…';
      this.loadInfo.percent = 0.985;
      this.loadProgress = 0.985;
      this.pushHud(true);
      await new Promise<void>((r) => setTimeout(r, 20));
      await this.voiceLoad();
    }
    this.ready = true;
    this.loading = false;
    this.loadProgress = 1;
    this.loadInfo.stage = 'done';
    this.loadInfo.percent = 1;
    this.loadInfo.label = 'Ready';
    this.lastT = performance.now();
    this.initAiNpc();
    this.initPass10();
    this.autoAssign();
    this.pushHud(true);
  }

  /* ================================================================== */
  /* World entities                                                      */
  /* ================================================================== */

  private spawnStaticWorld(quality: 'high' | 'low') {
    const scene = this.scene;
    const rng = makeRng(7171);
    // dynamic street props (built-in physics)
    const orange = new StandardMaterial('coneOrange', scene);
    orange.diffuseColor = new Color3(1, 0.42, 0.08);
    orange.emissiveColor = new Color3(0.1, 0.03, 0);
    const white = new StandardMaterial('coneWhite', scene);
    white.diffuseColor = new Color3(0.92, 0.92, 0.95);
    const binGreen = new StandardMaterial('binGreen', scene);
    binGreen.diffuseColor = new Color3(0.1, 0.32, 0.24);
    binGreen.specularColor = new Color3(0.2, 0.25, 0.22);

    const coneProto = () => {
      const a = MeshBuilder.CreateCylinder('coneA', { diameterTop: 0.06, diameterBottom: 0.46, height: 0.74, tessellation: 10 }, scene);
      a.position.y = 0.39;
      a.material = orange;
      const b = MeshBuilder.CreateCylinder('coneB', { diameterTop: 0.2, diameterBottom: 0.27, height: 0.14, tessellation: 10 }, scene);
      b.position.y = 0.43;
      b.material = white;
      const c = MeshBuilder.CreateBox('coneC', { width: 0.56, height: 0.05, depth: 0.56 }, scene);
      c.position.y = 0.025;
      c.material = orange;
      return Mesh.MergeMeshes([a, b, c], true, true, undefined, false, true) as Mesh;
    };
    const count = quality === 'high' ? 48 : 16;
    for (let i = 0; i < count; i++) {
      const isCone = i % 3 !== 0;
      let mesh: Mesh;
      let mass = 2.2;
      let radius = 0.45;
      let height = 0.8;
      if (isCone) {
        mesh = coneProto();
        mesh.name = 'cone' + i;
      } else {
        const bin = MeshBuilder.CreateCylinder('bin' + i, { diameter: 0.72, height: 1.05, tessellation: 12 }, scene);
        bin.material = binGreen;
        mesh = bin;
        mass = 8;
        radius = 0.5;
        height = 1.05;
      }
      // place on a corner or beside a lamp post
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 30; tries++) {
        const bx = rng.int(0, 5);
        const bz = rng.int(0, 5);
        if (bx === 1 && bz === 4) continue;
        const x0 = bx * P - HALF;
        const z0 = bz * P - HALF;
        const side = rng.int(0, 3);
        const t = rng.range(18, 102);
        if (side === 0) {
          x = x0 + t;
          z = z0 + 8 + 1.3;
        } else if (side === 1) {
          x = x0 + t;
          z = z0 + 112 - 1.3;
        } else if (side === 2) {
          x = x0 + 8 + 1.3;
          z = z0 + t;
        } else {
          x = x0 + 112 - 1.3;
          z = z0 + t;
        }
        if (Math.hypot(x - this.world.spawn.x, z - this.world.spawn.z) > 14) break;
      }
      mesh.position.set(x, 0.14 + height / 2, z);
      mesh.rotation.y = rng.range(0, 6.28);
      mesh.isPickable = false;
      let agg: PhysicsAggregate | null = null;
      if (this.physics.ready) {
        agg = this.physics.addBox(scene, mesh, mass, isCone ? PhysicsShapeType.BOX : PhysicsShapeType.CYLINDER, 0.6, 0.25);
      }
      this.props.push({ mesh, agg, home: mesh.position.clone(), vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, hit: false, hitT: -10, mass, radius });
    }
  }

  /* ================================================================== */
  /* Weapons, pickups, gun store and combat                              */
  /* ================================================================== */

  /** Give the player a weapon (used by pickups, the store and tests). */
  giveWeapon(id: WeaponId, reserve?: number) {
    const spec = WEAPONS[id];
    const st = this.arsenal[id];
    st.owned = true;
    st.clip = spec.clipSize;
    st.reserve = Math.max(st.reserve, Math.min(spec.reserveMax, reserve ?? spec.pickup));
    if (id !== 'fists') this.weapon = id;
    this.reloadT = 0;
    this.hudDirty = true;
  }

  selectWeapon(id: WeaponId) {
    if (!this.arsenal[id].owned) {
      this.toast(`${WEAPONS[id].name} not owned`, 'info');
      return;
    }
    if (this.weapon === id) return;
    this.weapon = id;
    this.reloadT = 0;
    this.aiming = false;
    this.audio.click();
    this.hudDirty = true;
  }

  private cycleWeapon(dir: number) {
    const owned = WEAPON_ORDER.filter((id) => this.arsenal[id].owned);
    if (owned.length < 2) return;
    const idx = owned.indexOf(this.weapon);
    const next = owned[(idx + dir + owned.length) % owned.length];
    this.selectWeapon(next);
  }

  private startReload() {
    const spec = WEAPONS[this.weapon];
    if (spec.id === 'fists') return;
    const st = this.arsenal[spec.id];
    if (this.reloadT > 0 || st.clip >= spec.clipSize || st.reserve <= 0) return;
    this.reloadT = spec.reloadTime;
    this.audio.reload();
    this.hudDirty = true;
  }

  /** Player takes damage. Armour absorbs 60% until it is gone. */
  damagePlayer(dmg: number, fromX: number, fromZ: number) {
    if (this.screen !== 'playing') return;
    // Kevlar Vest upgrade: armour soaks 75% of each hit instead of the standard 60%
    const absFrac = this.hasUpgrade && this.hasUpgrade('kevlar') ? 0.75 : 0.6;
    const abs = Math.min(this.armour, dmg * absFrac);
    this.armour -= abs;
    const real = dmg - abs;
    this.health -= real;
    this.hurtFlash = 1;
    this.hurtDir = wrapAngle(Math.atan2(fromX - this.px(), fromZ - this.pz()) - this.camYaw);
    this.hitT = Math.max(this.hitT, 0.1);
    this.hitKill = false;
    this.hudDirty = true;
    if (this.health <= 0) {
      this.health = 0;
      this.wasted('You were shot down');
    }
  }

  private onCopShoot = (ped: Ped) => {
    if (this.screen !== 'playing' || !this.fx) return;
    const px = this.px();
    const pz = this.pz();
    const dist = Math.hypot(px - ped.x, pz - ped.z);
    const fx = Math.sin(ped.yaw);
    const fz = Math.cos(ped.yaw);
    const muzzle = new Vector3(ped.x + fx * 0.55, ped.y + 1.38, ped.z + fz * 0.55);
    this.fx.muzzleFlash(muzzle, false);
    let chance = clamp(0.32 + this.wanted * 0.05 - dist * 0.006, 0.06, 0.62);
    if (this.player.crouched && !this.carObj) chance *= 0.45;
    if (this.carObj) chance *= 0.5;
    const hit = this.rng.chance(chance);
    let ex = px;
    let ey = this.carObj ? 1.3 : this.player.y + 1.2;
    let ez = pz;
    if (!hit) {
      ex += (this.rng.next() - 0.5) * 3.4;
      ey += (this.rng.next() - 0.5) * 1.2 + 0.3;
      ez += (this.rng.next() - 0.5) * 3.4;
    }
    this.fx.tracer(muzzle, new Vector3(ex, ey, ez));
    if (hit) {
      this.fx.sparkBurst(new Vector3(ex, ey, ez), 3);
      this.fx.bloodBurst(new Vector3(ex, ey, ez), (px - ped.x) / (dist || 1), (pz - ped.z) / (dist || 1), false);
    }
    this.audio.shotFar();
    if (this.carObj) {
      if (hit) {
        this.damageCar(this.carObj, 5 + this.wanted, 'car');
        this.damagePlayer(4 + this.wanted, ped.x, ped.z);
      }
    } else if (hit) {
      this.damagePlayer(7 + this.rng.next() * 6 + this.wanted * 0.8, ped.x, ped.z);
      this.audio.bulletHit();
    }
    this.peds.panic(px, pz, 18);
  };

  private onPedPunch = (ped: Ped, dmg: number) => {
    if (this.screen !== 'playing' || this.carObj) return;
    const d = Math.hypot(ped.x - this.player.x, ped.z - this.player.z);
    if (d > 2.9) return;
    this.audio.shot(3);
    this.damagePlayer(dmg, ped.x, ped.z);
    // shove the player back a little
    const l = d || 1;
    this.player.vx += ((this.player.x - ped.x) / l) * 4;
    this.player.vz += ((this.player.z - ped.z) / l) * 4;
  };

  /** Buy ammo or armour at the gun store with E. */
  private buyAtStore() {
    const ownedGuns = WEAPON_ORDER.filter((id) => id !== 'fists' && this.arsenal[id].owned);
    const ammoFull = ownedGuns.every((id) => {
      const sp = WEAPONS[id];
      const st = this.arsenal[id];
      return st.clip >= sp.clipSize && st.reserve >= sp.reserveMax;
    });
    if (!ammoFull) {
      if (this.money < 120) {
        this.toast('Not enough cash for ammo ($120)', 'bad');
        this.audio.dry();
        return;
      }
      this.money -= 120;
      for (const id of ownedGuns) {
        const sp = WEAPONS[id];
        const st = this.arsenal[id];
        st.clip = sp.clipSize;
        st.reserve = sp.reserveMax;
      }
      this.audio.reload();
      this.audio.cash();
      this.toast('Ammo refilled', 'good');
    } else if (this.armour < 100) {
      if (this.money < 250) {
        this.toast('Not enough cash for armour ($250)', 'bad');
        this.audio.dry();
        return;
      }
      this.money -= 250;
      this.armour = 100;
      this.audio.pickup();
      this.toast('Body armour equipped', 'good');
    } else {
      this.toast('You are fully stocked', 'info');
    }
    this.hudDirty = true;
  }

  private buildStore() {
    const scene = this.scene;
    // find a free spot on the sidewalk near the spawn
    // sit the kiosk on the pavement beside the street nearest the player spawn, facing the road
    let sx = this.storePos.x;
    let sz = this.storePos.z;
    let syaw = 0;
    const h = nearestRoad(this.world.spawn.x, this.world.spawn.z, 4, 80) || nearestRoad(this.world.spawn.x, this.world.spawn.z, 5, 160);
    if (h) {
      const nx = Math.cos(h.yaw);
      const nz = -Math.sin(h.yaw);
      let placed = false;
      for (const extra of [2.2, 2.6, 3.0, 3.6, 1.8]) {
        for (const side of [-1, 1]) {
          const off = h.w / 2 + extra;
          const cx = h.x + nx * side * off;
          const cz = h.z + nz * side * off;
          if (Math.hypot(cx - this.world.spawn.x, cz - this.world.spawn.z) < 2.6) continue;
          if (this.world.blocked(cx, cz, 1.3)) continue;
          sx = cx;
          sz = cz;
          // local -Z (the sign side) must point back toward the road
          syaw = Math.atan2(nx * side, nz * side);
          placed = true;
          break;
        }
        if (placed) break;
      }
    } else {
      for (let tries = 0; tries < 40; tries++) {
        if (!this.world.blocked(sx, sz, 0.9)) break;
        sz += 4;
      }
    }
    this.storePos = { x: sx, z: sz };
    const root = new TransformNode('gunStore', scene);
    root.position.set(sx, this.world.groundY(sx, sz), sz);
    root.rotation.y = syaw;
    const body = MeshBuilder.CreateBox('storeBody', { width: 2.6, height: 2.7, depth: 1.9 }, scene);
    body.position.y = 1.35;
    body.parent = root;
    body.isPickable = false;
    const bm = new StandardMaterial('storeBodyMat', scene);
    bm.diffuseColor = new Color3(0.06, 0.08, 0.14);
    bm.specularColor = new Color3(0.3, 0.35, 0.4);
    body.material = bm;
    const roofMat = new StandardMaterial('storeRoofMat', scene);
    roofMat.diffuseColor = new Color3(0.12, 0.1, 0.16);
    roofMat.emissiveColor = new Color3(0.02, 0.02, 0.03);
    const roof = MeshBuilder.CreateBox('storeRoof', { width: 3.0, height: 0.16, depth: 2.3 }, scene);
    roof.position.y = 2.8;
    roof.parent = root;
    roof.material = roofMat;
    roof.isPickable = false;
    // neon sign facing the street (south, toward the spawn)
    const signMat = new StandardMaterial('storeSignMat', scene);
    const tex = createNeonTexture(scene, 'GUNS', '#39d9ff', false);
    signMat.diffuseTexture = tex;
    signMat.emissiveTexture = tex;
    signMat.emissiveColor = new Color3(1, 1, 1);
    signMat.diffuseColor = new Color3(0, 0, 0);
    signMat.useAlphaFromDiffuseTexture = true;
    signMat.backFaceCulling = false;
    const sign = MeshBuilder.CreatePlane('storeSign', { width: 2.5, height: 0.78 }, scene);
    sign.position.set(0, 2.3, -0.98);
    sign.rotation.y = Math.PI;
    sign.parent = root;
    sign.material = signMat;
    sign.isPickable = false;
    const barMat = new StandardMaterial('storeBarMat', scene);
    barMat.disableLighting = true;
    barMat.emissiveColor = new Color3(0.15, 1.4, 2.0);
    const bar = MeshBuilder.CreateBox('storeBar', { width: 2.2, height: 0.07, depth: 0.05 }, scene);
    bar.position.set(0, 1.85, -0.99);
    bar.parent = root;
    bar.material = barMat;
    bar.isPickable = false;
    const winMat = new StandardMaterial('storeWinMat', scene);
    winMat.diffuseColor = new Color3(0.03, 0.05, 0.08);
    winMat.emissiveColor = new Color3(0.05, 0.2, 0.28);
    winMat.specularColor = new Color3(0.8, 0.9, 1);
    winMat.specularPower = 180;
    const win = MeshBuilder.CreateBox('storeWin', { width: 1.9, height: 0.9, depth: 0.05 }, scene);
    win.position.set(0, 1.2, -0.97);
    win.parent = root;
    win.material = winMat;
    win.isPickable = false;
  }
  /* fields used by the mixed-in parts of the class (gameExtras*.ts) */
  private frameCount = 0;
  private perfSim = 0;
  private perfRender = 0;
  private perfEnv = 0;
  private perfView = 0;
  private perfWorld = 0;
  private ambientAcc = 0;
}

export interface Game extends GameExtrasShape, GameExtras2Shape, GameExtras3Shape, GamePoliceShape, GameExtras4Shape, GameExtras5Shape, GameExtras6Shape {}
Object.assign(Game.prototype, GameExtras, GameExtras2, GameExtras3, GamePolice, GameExtras4, GameExtras5, GameExtras6, GameIntro);
