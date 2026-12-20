import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  FreeCamera,
  GlowLayer,
  ImageProcessingConfiguration,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { BOUND, DAY_LENGTH, HALF, LANE, NODES, P, START_HOUR, angleLerp, clamp, nodePos, wrapAngle } from './constants';
import { CarFactory, NO_INPUT, type Car, type CarInput, type CarKind, type CarRole } from './car';
import { Player, PedSystem, HumanFactory } from './actors';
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
import { stepCar, resolveCarWorld, stepPhysicsCar } from './carPhysics';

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

const TRAFFIC_KINDS: CarKind[] = ['sedan', 'sedan', 'sedan', 'taxi', 'van', 'sports', 'sedan', 'taxi'];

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
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, antialias: quality === 'high', powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }, true);
    this.engine.setHardwareScalingLevel(1 / Math.min(1.5, window.devicePixelRatio || 1));
    this.scene = new Scene(this.engine);
    this.camera = new FreeCamera('camera', new Vector3(0, 40, -150), this.scene);
    this.camera.minZ = 0.25;
    this.camera.maxZ = 2800;
    this.camera.fov = 0.92;
    this.scene.activeCamera = this.camera;
    this.input = new Input(canvas);
    this.input.onEscape = () => {
      if (this.screen === 'playing') this.cb.onPause();
      else if (this.screen === 'paused' || this.screen === 'jobs' || this.screen === 'controls') this.cb.onEscapeBack();
    };
    this.input.onLockLost = () => {
      if (this.screen === 'playing' && document.hasFocus()) this.cb.onPause();
    };
    canvas.addEventListener('click', () => {
      if (this.screen === 'playing' && !this.input.locked) this.input.requestLock();
    });
    window.addEventListener('beforeunload', this.beforeUnload);
    (window as unknown as { __BSC__?: Game }).__BSC__ = this;
    this.engine.runRenderLoop(() => this.frame());
    void this.init(quality);
  }

  /* ================================================================== */
  /* Loading                                                             */
  /* ================================================================== */

  private async init(quality: 'high' | 'low') {
    const step = async (p: number) => {
      this.loadProgress = p;
      this.pushHud(true);
      await new Promise<void>((r) => setTimeout(r, 16));
    };
    const saved = loadSave();
    if (saved) {
      this.hasSave = true;
      this.savedMoney = saved.money;
      this.money = saved.money;
      this.stats = saved.stats;
      this.settings = saved.settings;
      this.clock = saved.clock;
    }
    this.audio.soundOn = this.settings.audio;
    this.audio.musicOn = this.settings.music;

    await step(0.08);
    this.env = new Environment(this.scene, null);
    if (quality === 'high') {
      this.shadowGen = new ShadowGenerator(2048, this.env.sun);
      this.shadowGen.usePercentageCloserFiltering = true;
      this.shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      this.shadowGen.bias = 0.0015;
      this.shadowGen.normalBias = 0.02;
      this.shadowGen.setDarkness(0.35);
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
        pipe.imageProcessing.exposure = 1.12;
        pipe.imageProcessing.contrast = 1.14;
        pipe.imageProcessing.vignetteEnabled = true;
        pipe.imageProcessing.vignetteWeight = 1.35;
        pipe.imageProcessing.vignetteStretch = 0.35;
        pipe.imageProcessing.vignetteColor = new Color4(0.03, 0.0, 0.08, 1);
        pipe.imageProcessing.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
        this.pipeline = pipe;
      } catch (e) {
        console.warn('[BSC] post pipeline unavailable', e);
        this.pipeline = null;
      }
    }
    await step(0.24);

    this.world = new World(this.scene, quality);
    this.carFactory = new CarFactory(this.scene, this.shadowGen);
    this.humans = new HumanFactory(this.scene, this.shadowGen);
    this.env.onCubes = (road, water, car) => {
      this.world.setReflection(road, water);
      this.carFactory.setReflection(car);
    };
    this.env.refreshNow();
    await step(0.5);

    await this.physics.init(this.scene);
    await step(0.62);

    this.player = new Player(this.scene, this.humans);
    this.player.place(this.world.spawn.x, this.world.spawn.z, 0.6);
    this.peds = new PedSystem(this.scene, this.humans, this.physics, this.world, quality === 'high' ? 34 : 18);
    this.missions = new MissionSystem(this);
    this.spawnStaticWorld(quality);
    await step(0.82);

    // parked cars
    const parkedCount = quality === 'high' ? 16 : 10;
    const spots = [...this.world.parking];
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (let i = 0; i < parkedCount && i < spots.length; i++) {
      const sp = spots[i];
      const kind = this.rng.pick<CarKind>(['sedan', 'sedan', 'sports', 'van', 'taxi', 'sedan']);
      const car = this.carFactory.create(kind, undefined, 'parked');
      car.place(sp.x, sp.z, sp.yaw);
      this.cars.push(car);
    }
    // traffic
    const trafficCount = quality === 'high' ? 14 : 9;
    for (let i = 0; i < trafficCount; i++) this.spawnTraffic(40, 190);
    await step(0.94);

    const mm = document.getElementById('bsc-minimap') as HTMLCanvasElement | null;
    if (mm) this.minimap = new Minimap(mm);

    // start camera behind the player
    this.camYaw = 0.6;
    this.camPos.set(this.player.x - Math.sin(this.camYaw) * 5.4, 2.6, this.player.z - Math.cos(this.camYaw) * 5.4);
    this.camTarget.set(this.player.x, 1.7, this.player.z);
    this.ready = true;
    this.loading = false;
    this.loadProgress = 1;
    this.lastT = performance.now();
    this.pushHud(true);
  }

  /* ================================================================== */
  /* World entities                                                      */
  /* ================================================================== */

  private spawnStaticWorld(quality: 'high' | 'low') {
    const scene = this.scene;
    const rng = makeRng(7171);
    // dynamic street props (Havok when available)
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
    const count = quality === 'high' ? 34 : 16;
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

  private spawnTraffic(minD: number, maxD: number): Car {
    const kind = this.rng.pick(TRAFFIC_KINDS);
    const car = this.carFactory.create(kind, undefined, 'traffic');
    car.occupied = true;
    car.ai = 'traffic';
    car.aiSpeed = this.rng.range(10.5, 14.5);
    const px = this.player.x;
    const pz = this.player.z;
    placeTrafficCar(car, this.rng, px, pz, minD, maxD);
    this.cars.push(car);
    return car;
  }

  private spawnPolice(): Car | null {
    if (this.cars.filter((c) => c.role === 'police').length > 9) return null;
    const px = this.player.x;
    const pz = this.player.z;
    for (let tries = 0; tries < 30; tries++) {
      const i = this.rng.int(0, NODES - 1);
      const j = this.rng.int(0, NODES - 1);
      const x = nodePos(i);
      const z = nodePos(j);
      const d = Math.hypot(x - px, z - pz);
      if (d < 70 || d > 150) continue;
      // avoid spawning on top of another car
      if (this.cars.some((c) => !c.wrecked && Math.hypot(c.x - x, c.z - z) < 9)) continue;
      const car = this.carFactory.create('police', '#141a2e', 'police');
      car.occupied = true;
      car.ai = 'police';
      car.health = car.maxHealth = 140 + this.wanted * 12;
      car.place(x, z, Math.atan2(px - x, pz - z));
      // nudge into the correct lane on the approach road
      car.aiSpeed = 30 + this.wanted * 1.5;
      this.cars.push(car);
      return car;
    }
    return null;
  }

  spawnMissionCar(kind: CarKind, x: number, z: number, yaw: number, role: CarRole, color: string): Car {
    const car = this.carFactory.create(kind, color, role);
    car.occupied = role === 'rival' || role === 'police';
    car.place(x, z, yaw);
    this.cars.push(car);
    return car;
  }

  removeCar(car: Car) {
    const idx = this.cars.indexOf(car);
    if (idx >= 0) this.cars.splice(idx, 1);
    if (this.carObj === car) {
      this.carObj = null;
      this.player.setInCar(false);
    }
    if (this.nearCar === car) this.nearCar = null;
    car.dispose();
  }

  /* ================================================================== */
  /* MissionHost                                                         */
  /* ================================================================== */

  px(): number {
    return this.carObj ? this.carObj.x : this.player ? this.player.x : 0;
  }
  pz(): number {
    return this.carObj ? this.carObj.z : this.player ? this.player.z : 0;
  }
  playerCar(): Car | null {
    return this.carObj;
  }
  addMoney(n: number) {
    this.money = Math.max(0, this.money + Math.round(n));
    this.hudDirty = true;
  }
  addWanted(n: number) {
    if (n <= 0) return;
    const next = Math.min(5, this.wanted + n);
    if (next === this.wanted) return;
    this.wanted = next;
    this.heatTimer = 0;
    this.stats.bestWanted = Math.max(this.stats.bestWanted, this.wanted);
    this.audio.star();
    this.toast(`WANTED LEVEL ${'★'.repeat(this.wanted)}`, 'bad');
    this.hudDirty = true;
  }
  setWanted(n: number, silent = false) {
    this.wanted = clamp(n, 0, 5);
    this.heatTimer = 0;
    if (this.wanted > 0) this.stats.bestWanted = Math.max(this.stats.bestWanted, this.wanted);
    if (!silent && this.wanted === 0) this.toast('You are off the radar', 'good');
    this.hudDirty = true;
  }
  toast(text: string, kind: 'cash' | 'info' | 'bad' | 'good' = 'info') {
    this.toasts.push({ id: this.toastId++, text, kind, until: this.time + 4.2 });
    if (this.toasts.length > 6) this.toasts.shift();
    this.hudDirty = true;
  }
  pickupSfx() {
    this.audio.pickup();
  }
  cashSfx() {
    this.audio.cash();
  }
  failSfx() {
    this.audio.fail();
  }
  finish(ok: boolean, money: number, title: string, detail: string) {
    if (ok) {
      this.money += money;
      this.stats.missions++;
      if (title === 'Sunset Sprint') this.stats.races++;
      this.audio.cash();
      this.toast(`+$${money.toLocaleString()}`, 'cash');
      this.result = { ok: true, title: `${title} complete`, detail: `${detail} · Payout $${money.toLocaleString()}` };
    } else {
      this.audio.fail();
      this.result = { ok: false, title: `${title} failed`, detail };
    }
    this.resultUntil = this.time + 7;
    this.saveNow();
    this.pushHud(true);
  }

  /* ================================================================== */
  /* Public controls (called from React)                                 */
  /* ================================================================== */

  startGame(mode: 'new' | 'continue') {
    if (!this.ready) return;
    this.audio.init();
    this.audio.resume();
    this.applySettings();
    let data: SaveData;
    if (mode === 'continue' && loadSave()) {
      data = loadSave()!;
    } else {
      data = freshSave();
      this.saveNow(true);
    }
    this.money = data.money;
    this.stats = { ...DEFAULT_STATS, ...data.stats };
    this.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    this.clock = data.clock;
    this.applySettings();
    this.wanted = 0;
    this.heat = 0;
    this.heatTimer = 0;
    this.health = 100;
    this.toasts = [];
    this.result = null;
    this.missions.active = null;
    // remove police cars & mission cars from a previous run
    for (const c of [...this.cars]) {
      if (c.role === 'police' || c.role === 'mission' || c.role === 'rival' || c.role === 'player') this.removeCar(c);
    }
    this.carObj = null;
    this.player.place(this.world.spawn.x, this.world.spawn.z, 0.6);
    this.camYaw = 0.6;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.bustT = 0;
    this.copSpawnCd = 0;
    this.toast('Welcome to Sunset City. Press M for jobs.', 'info');
    this.toast(mode === 'continue' ? 'Save loaded.' : 'New game started with $500.', 'good');
    this.screen = 'playing';
    this.input.requestLock();
    this.saveNow(false);
    this.pushHud(true);
  }

  pause() {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.input.exitLock();
    this.audio.suspend();
    this.saveNow(false);
    this.pushHud(true);
  }

  resume() {
    if (this.screen === 'title') return;
    this.screen = 'playing';
    this.input.requestLock();
    this.audio.resume();
    this.pushHud(true);
  }

  setScreen(s: Screen) {
    this.screen = s;
    if (s !== 'playing') {
      this.input.exitLock();
      this.audio.suspend();
    }
    this.pushHud(true);
  }

  quitToTitle() {
    if (this.missions.active) this.missions.fail('Job abandoned');
    if (this.carObj) this.exitCar();
    for (const c of [...this.cars]) {
      if (c.role === 'police' || c.role === 'mission' || c.role === 'rival') this.removeCar(c);
    }
    this.wanted = 0;
    this.result = null;
    this.screen = 'title';
    this.input.exitLock();
    this.audio.suspend();
    this.clock = START_HOUR;
    this.pushHud(true);
  }

  startMission(kind: MissionKind) {
    if (!this.ready) return;
    this.audio.init();
    this.audio.resume();
    if (this.screen !== 'playing') this.screen = 'playing';
    // put the right neighbour on the phone
    for (const c of [...this.cars]) if (c.role === 'rival') this.removeCar(c);
    this.missions.start(kind);
    this.result = null;
    this.input.requestLock();
    this.toast(`Job started: ${JOBS.find((j) => j.kind === kind)?.title}`, 'info');
    this.pushHud(true);
  }

  applySettings() {
    this.audio.soundOn = this.settings.audio;
    this.audio.musicOn = this.settings.music;
  }

  updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    this.applySettings();
    this.saveNow(false);
    this.pushHud(true);
  }

  saveNow(silent = true) {
    const data: SaveData = { v: 1, money: this.money, stats: this.stats, settings: this.settings, clock: this.clock };
    if (writeSave(data)) {
      this.hasSave = true;
      this.savedMoney = this.money;
      const t = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      this.saveNote = `Saved at ${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
    }
    if (!silent) this.hudDirty = true;
  }

  wipeSave() {
    this.money = 500;
    this.stats = { ...DEFAULT_STATS };
    this.saveNow(false);
  }

  /** Test hook: used by headless checks. */
  debugState() {
    return {
      ready: this.ready,
      screen: this.screen,
      frame: this.frameCount,
      time: this.time,
      inCar: !!this.carObj,
      cars: this.cars.length,
      peds: this.peds?.peds.length ?? 0,
      physics: this.physics.ready,
      player: { x: this.player?.x, z: this.player?.z },
      money: this.money,
      wanted: this.wanted,
      heat: Math.round(this.heat * 100) / 100,
      mission: this.missions?.active?.kind ?? null,
      buildings: this.world?.buildings.length ?? 0,
      simMs: Math.round(this.perfSim * 10) / 10,
      envMs: Math.round(this.perfEnv * 10) / 10,
      worldMs: Math.round(this.perfWorld * 10) / 10,
      viewMs: Math.round(this.perfView * 10) / 10,
      renderMs: Math.round(this.perfRender * 10) / 10,
      wantedCops: this.cars.filter((c) => c.role === 'police').length,
    };
  }

  dispose() {
    window.removeEventListener('beforeunload', this.beforeUnload);
    this.input.dispose();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }

  /* ================================================================== */
  /* Car enter / exit                                                    */
  /* ================================================================== */

  private findNearCar(): Car | null {
    let best: Car | null = null;
    let bestD = 4.4;
    for (const c of this.cars) {
      if (c.wrecked || c === this.carObj || c.role === 'rival') continue;
      const d = Math.hypot(c.x - this.player.x, c.z - this.player.z);
      const reach = 2.6 + c.spec.length * 0.36;
      if (d < reach && d < bestD + c.spec.length * 0.3) {
        best = c;
        bestD = Math.min(bestD, d);
      }
    }
    return best;
  }

  private enterCar(car: Car) {
    if (car === this.carObj || car.wrecked || car.role === 'rival') return;
    const wasTraffic = car.role === 'traffic' || car.occupied;
    if (car.role === 'police') {
      this.addWanted(2);
      this.toast('You stole a police cruiser!', 'bad');
    } else if (car.role === 'traffic') {
      this.addWanted(1);
      car.occupied = false;
      // scare people nearby
      for (const p of this.peds.peds) {
        if (Math.hypot(p.x - car.x, p.z - car.z) < 14) this.peds.scare(p, car.x, car.z);
      }
    } else if (car.role === 'parked' && this.missions.active?.target !== car) {
      if (this.rng.chance(0.35)) {
        this.addWanted(1);
        this.toast('Someone called the cops on you!', 'bad');
      }
    }
    if (car.role === 'mission') {
      // the mission script adds the wanted level at the right moment
    }
    if (this.carObj) this.releasePlayerCar(this.carObj);
    car.isPlayer = true;
    car.ai = 'none';
    if (car.role !== 'mission') car.role = 'player';
    car.occupied = true;
    this.carObj = car;
    this.player.setInCar(true);
    this.stats.stolen++;
    this.camYaw = car.yaw;
    this.camOrbit = 0;
    this.camPitch = 0.2;
    if (wasTraffic) this.audio.click();
    this.camPos.set(car.x - Math.sin(car.yaw) * 8, 4.2, car.z - Math.cos(car.yaw) * 8);
    this.hudDirty = true;
  }

  private releasePlayerCar(car: Car) {
    car.isPlayer = false;
    car.occupied = false;
    if (car.role === 'player') car.role = 'parked';
    if (car.ai === 'traffic') car.ai = 'none';
  }

  private exitCar() {
    const car = this.carObj;
    if (!car) return;
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const side = car.spec.width / 2 + 0.7;
    const cands: [number, number][] = [
      [car.x - rx * side + fx * 0.3, car.z - rz * side + fz * 0.3],
      [car.x + rx * side - fx * 0.3, car.z + rz * side - fz * 0.3],
      [car.x - fx * (car.spec.length / 2 + 0.9), car.z - fz * (car.spec.length / 2 + 0.9)],
    ];
    let px = cands[0][0];
    let pz = cands[0][1];
    for (const [cx, cz] of cands) {
      if (!this.world.blocked(cx, cz, 0.5) && Math.abs(cx) < BOUND && Math.abs(cz) < BOUND) {
        px = cx;
        pz = cz;
        break;
      }
    }
    this.releasePlayerCar(car);
    if (car.role === 'mission') car.role = 'mission';
    car.vx *= 0.25;
    car.vz *= 0.25;
    this.carObj = null;
    this.player.place(px, pz, car.yaw);
    this.player.y = this.world.groundY(px, pz);
    this.camYaw = car.yaw;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.camPos.set(px - Math.sin(this.camYaw) * 5.4, this.player.y + 2.7, pz - Math.cos(this.camYaw) * 5.4);
    this.hudDirty = true;
  }

  /* ================================================================== */
  /* Main frame                                                          */
  /* ================================================================== */

  private frameCount = 0;

  private frame() {
    const now = performance.now();
    let dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (!(dt > 0)) dt = 0.016;
    // clamp long frames so physics stays stable, but keep slow machines close to real time
    dt = Math.min(dt, 0.1);
    const tStart = performance.now();
    this.realTime += dt;
    this.frameCount++;
    if (!this.ready) {
      this.pushHud(false);
      this.scene.render();
      return;
    }
    if (this.screen === 'playing') {
      this.time += dt;
      this.sim(dt);
    } else if (this.screen === 'title') {
      this.time += dt;
      this.simAmbient(dt);
      this.updateAttractCamera(dt);
    } else if (this.screen === 'busted' || this.screen === 'wasted') {
      this.time += dt;
      this.simAmbient(dt);
      this.downTimer -= dt;
      if (this.downTimer <= 0) this.respawnAfterDown();
    }
    const tA = performance.now();
    if (this.screen !== 'paused' && this.screen !== 'jobs' && this.screen !== 'controls') {
      this.clock = (this.clock + (dt * 24) / DAY_LENGTH) % 24;
      const fx = this.screen === 'playing' ? this.player.x : 40;
      const fz = this.screen === 'playing' ? this.player.z : 40;
      const ta = performance.now();
      this.env.update(this.clock, dt, fx, fz);
      const tb = performance.now();
      this.world.update(dt, this.env.state.night);
      const tB = performance.now();
      this.perfWorld += (tB - tb - this.perfWorld) * 0.05;
      if (this.carObj) this.camOrbitT += dt;
      if (this.screen === 'playing') {
        this.updateCamera(dt);
        this.drawMinimap();
      }
      if (this.screen === 'playing') this.simAudio(dt);
      this.perfEnv += (tb - ta - this.perfEnv) * 0.05;
      this.perfView += (performance.now() - tB - this.perfView) * 0.05;
    }
    // HUD throttling
    this.hudTimer += dt;
    const keepResult = this.result && this.time < this.resultUntil;
    if (this.result && this.time >= this.resultUntil) {
      this.result = null;
      this.hudDirty = true;
    }
    void keepResult;
    if (this.hudTimer > 0.1 || this.hudDirty) {
      this.pushHud(false);
      this.hudTimer = 0;
    }
    // menus sit on top of a frozen frame: skip rendering so the overlay stays responsive
    if (this.screen === 'paused' || this.screen === 'jobs' || this.screen === 'controls') {
      this.input.endFrame();
      return;
    }
    const tSim = performance.now();
    this.scene.render();
    const tEnd = performance.now();
    this.perfSim += (tA - tStart - this.perfSim) * 0.08;
    this.perfRender += (tEnd - tSim - this.perfRender) * 0.08;
    this.input.endFrame();
  }

  private perfSim = 0;
  private perfRender = 0;
  private perfEnv = 0;
  private perfView = 0;
  private perfWorld = 0;

  /* ------------------------------------------------------------------ */
  /* Ambient simulation: traffic + peds only                             */
  /* ------------------------------------------------------------------ */

  private ambientAcc = 0;

  private simAmbient(dt: number) {
    const ctx: AiContext = { cars: this.cars, world: this.world, rng: this.rng.next, px: this.player.x, pz: this.player.z, dt, time: this.time };
    for (const car of this.cars) {
      if (car.isPlayer) continue;
      if (car.wrecked) {
        stepPhysicsCar(car, dt, this.world);
        continue;
      }
      let inp: CarInput = NO_INPUT;
      if (car.ai === 'traffic') inp = driveTraffic(car, ctx);
      else if (car.ai === 'police') inp = NO_INPUT;
      stepCar(car, inp, dt);
      resolveCarWorld(car, this.world);
    }
    this.collideCars(dt, false);
    for (const car of this.cars) car.sync(dt);
    // peds move a little even behind the title screen
    this.ambientAcc += dt;
    if (this.ambientAcc > 0.033) {
      this.peds.update(this.ambientAcc, this.player.x, this.player.z, null);
      this.ambientAcc = 0;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Full simulation                                                     */
  /* ------------------------------------------------------------------ */

  private sim(dt: number) {
    const input = this.input;
    this.hpHurtCd -= dt;
    this.pedHitCd -= dt;
    this.crashCd -= dt;
    this.hornCd -= dt;
    this.copSpawnCd -= dt;

    // ---- mouse look
    const mdx = input.mouseDX;
    const mdy = input.mouseDY;
    if (this.carObj) {
      if (mdx || mdy) {
        this.camOrbit -= mdx * 0.0032;
        this.camOrbit = clamp(this.camOrbit, -2.6, 2.6);
        this.camOrbitT = 0;
        this.camPitch = clamp(this.camPitch + mdy * 0.0022, 0.02, 0.8);
      } else if (this.camOrbitT > 1.4) {
        this.camOrbit *= Math.exp(-2.6 * dt);
      }
    } else {
      if (mdx) this.camYaw -= mdx * 0.0028;
      if (mdy) this.camPitch = clamp(this.camPitch + mdy * 0.0022, -0.22, 1.05);
    }

    // ---- interactions
    if (input.wasPressed('KeyF') || input.wasPressed('KeyE')) {
      if (this.carObj) this.exitCar();
      else {
        const near = this.findNearCar();
        if (near) this.enterCar(near);
      }
    }
    if (input.wasPressed('KeyM')) {
      this.cb.onOpenJobs();
      return;
    }
    if (this.carObj && input.wasPressed('KeyH') && this.hornCd <= 0) {
      this.audio.horn();
      this.hornCd = 0.5;
    }

    // ---- player
    let playerInp: CarInput = NO_INPUT;
    if (this.carObj) {
      const car = this.carObj;
      const throttle = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
      const steer = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
      const handbrake = input.isDown('Space');
      playerInp = { throttle, steer, handbrake };
      // move traffic-scared pedestrians check
      const speed = car.speed;
      if (speed > 8) {
        for (const p of this.peds.peds) {
          if (p.state !== 'walk' && p.state !== 'idle') continue;
          const dx = p.x - car.x;
          const dz = p.z - car.z;
          if (dx * dx + dz * dz < 90) {
            // only if the car is heading roughly toward the ped
            const fx = Math.sin(car.yaw);
            const fz = Math.cos(car.yaw);
            if (dx * fx + dz * fz > 2) this.peds.scare(p, car.x, car.z);
          }
        }
      }
    } else {
      const mx = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
      const mz = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
      const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
      const jump = input.wasPressed('Space');
      this.player.update(dt, { mx, mz, sprint, jump }, this.camYaw, this.world, this.cars, this.humans);
    }

    // ---- wanted / police management
    this.updatePoliceSpawn(dt);

    // ---- cars
    const ctx: AiContext = { cars: this.cars, world: this.world, rng: this.rng.next, px: this.px(), pz: this.pz(), dt, time: this.time };
    for (const car of this.cars) {
      if (car.isPlayer) {
        stepCar(car, playerInp, dt);
      } else if (car.wrecked) {
        stepPhysicsCar(car, dt, this.world);
        car.wreckT += dt;
        continue;
      } else {
        let inp: CarInput = NO_INPUT;
        if (car.ai === 'traffic') inp = driveTraffic(car, ctx);
        else if (car.ai === 'police') inp = this.policeCopInput(car, dt);
        else if (car.ai === 'rival') inp = this.rivalInput(car, dt);
        stepCar(car, inp, dt);
      }
      const res = resolveCarWorld(car, this.world);
      if (res.impact > 4) {
        this.damageCar(car, (res.impact - 4) * 1.5, 'wall');
        if (car.isPlayer && res.impact > 5 && this.crashCd <= 0) {
          this.audio.crash(res.impact);
          this.crashCd = 0.25;
        }
      }
    }
    this.collideCars(dt, true);
    this.handlePropHits();
    this.handlePedHits(dt);
    if (!this.carObj) this.handlePlayerHurt(dt);
    for (const car of this.cars) car.sync(dt);

    // remove old wrecks
    for (const car of [...this.cars]) {
      if (car.wrecked && car.wreckT > 9) {
        if (car.isPlayer) {
          this.wasted('Your car was wrecked');
          break;
        }
        this.removeCar(car);
      }
    }

    // ---- peds
    let nearFast: { x: number; z: number; vx: number; vz: number; speed: number } | null = null;
    if (this.carObj && this.carObj.speed > 8) nearFast = { x: this.carObj.x, z: this.carObj.z, vx: this.carObj.vx, vz: this.carObj.vz, speed: this.carObj.speed };
    this.peds.update(dt, this.player.x, this.player.z, nearFast);

    // ---- police behaviour
    this.updateWanted(dt);

    // ---- missions
    this.missions.update(dt);

    // ---- traffic recycling
    this.recycleT += dt;
    if (this.recycleT > 1.5) {
      this.recycleT = 0;
      this.recycleTraffic();
    }

    // ---- player car upkeep
    if (this.carObj) {
      const car = this.carObj;
      this.stats.distance += car.speed * dt;
      this.carFactory.setHeadlights(car, true, this.env.state.night - 0.35);
      if (car.health <= 0 && !car.wrecked) {
        car.wrecked = true;
        car.wreckT = 0;
        this.wasted('Your car was wrecked');
      }
      // fallback if the car somehow ends up inside geometry
      if (Math.abs(car.x) > BOUND + 6 || Math.abs(car.z) > BOUND + 6) car.place(this.world.spawn.x, 40, 0);
      // dust/tyre mark feedback for heavy drift is in audio
    } else {
      // player on foot health
      if (this.health <= 0) this.wasted('You were beaten up');
    }
    for (const car of this.cars) {
      if (car.role === 'police' && !car.wrecked) this.carFactory.setSiren(car, this.time, true);
    }
    this.nearCar = this.carObj ? null : this.findNearCar();
    if (this.carObj) {
      this.prompt = '[E] Exit car   ·   [H] Horn   ·   [M] Jobs';
    } else if (this.nearCar) {
      this.prompt = `[F] ${this.nearCar.occupied ? 'Steal' : 'Enter'} ${this.nearCar.spec.name}`;
    } else {
      this.prompt = '';
    }

    // ---- autosave
    this.saveTimer += dt;
    if (this.saveTimer > 8) {
      this.saveTimer = 0;
      this.saveNow(true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* AI helpers                                                          */
  /* ------------------------------------------------------------------ */

  private updatePoliceSpawn(dt: number) {
    if (this.wanted === 0) {
      // released: drop police cars
      for (const c of [...this.cars]) if (c.role === 'police') this.removeCar(c);
      return;
    }
    const active = this.cars.filter((c) => c.role === 'police' && !c.wrecked).length;
    const want = [0, 1, 2, 3, 4, 5][this.wanted];
    if (active < want && this.copSpawnCd <= 0) {
      this.spawnPolice();
      this.copSpawnCd = 2.2;
    }
    // recycle police cars that fell far behind
    const px = this.px();
    const pz = this.pz();
    for (const c of this.cars) {
      if (c.role !== 'police' || c.wrecked) continue;
      if (Math.hypot(c.x - px, c.z - pz) > 230) {
        this.cars.splice(this.cars.indexOf(c), 1);
        c.dispose();
      }
    }
    void dt;
  }

  private policeCopInput(car: Car, dt: number): CarInput {
    const px = this.px();
    const pz = this.pz();
    let tx = px;
    let tz = pz;
    let playerSpeed = 0;
    if (this.carObj) {
      tx += this.carObj.vx * 0.32;
      tz += this.carObj.vz * 0.32;
      playerSpeed = this.carObj.speed;
    } else {
      playerSpeed = Math.hypot(this.player.vx, this.player.vz);
    }
    const dist = Math.hypot(tx - car.x, tz - car.z);
    const diff = wrapAngle(Math.atan2(tx - car.x, tz - car.z) - car.yaw);

    // reversing recovery
    if (car.aiReversed > 0) {
      car.aiReversed -= dt;
      return { throttle: -1, steer: car.aiTurn || 1, handbrake: false };
    }
    if (Math.abs(car.vf) < 1.1 && dist > 12) car.aiStuck += dt;
    else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
    if (car.aiStuck > 1.7) {
      car.aiStuck = 0;
      car.aiReversed = 1.25;
      car.aiTurn = Math.abs(diff) > 0.5 ? -Math.sign(diff) : car.steer > 0 ? 1 : -1;
      return { throttle: -1, steer: car.aiTurn, handbrake: false };
    }

    const topSpeed = 27 + this.wanted * 1.8;
    if (dist < 9) {
      // close in: park next to a slow suspect, ram a fast one
      if (playerSpeed > 4) {
        const inp = aiDriveTo(car, tx, tz, Math.min(topSpeed, 10 + dist * 2.2), false, 2.6);
        return { throttle: Math.max(0.25, inp.throttle), steer: inp.steer, handbrake: false };
      }
      if (dist < 4.2) {
        // stop and hold position
        return { throttle: car.vf > 0.5 ? -1 : 0, steer: clamp(diff * 1.4, -1, 1) * 0.4, handbrake: true };
      }
      return aiDriveTo(car, tx, tz, Math.min(9, dist * 1.3), true, 2.4);
    }
    const speed = Math.min(topSpeed, 12 + dist * 0.45);
    return aiDriveTo(car, tx, tz, speed, false, 2.4);
  }

  private rivalInput(car: Car, dt: number): CarInput {
    const tgt = this.missions.rivalTarget();
    if (!tgt) {
      // before the race starts (or after finishing) the rival waits on the grid
      return { throttle: car.vf > 0.3 ? -1 : 0, steer: 0, handbrake: true };
    }
    if (car.aiReversed > 0) {
      car.aiReversed -= dt;
      return { throttle: -1, steer: car.aiTurn || 1, handbrake: false };
    }
    const diff = wrapAngle(Math.atan2(tgt.x - car.x, tgt.z - car.z) - car.yaw);
    if (Math.abs(car.vf) < 0.8) car.aiStuck += dt;
    else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
    if (car.aiStuck > 1.2) {
      car.aiStuck = 0;
      car.aiReversed = 1.1;
      car.aiTurn = Math.abs(diff) > 0.5 ? -Math.sign(diff) : 1;
      return { throttle: -1, steer: car.aiTurn, handbrake: false };
    }
    const inp = aiDriveTo(car, tgt.x, tgt.z, this.missions.rivalSpeed(), false, 2.5);
    return inp;
  }

  private damageCar(car: Car, dmg: number, cause: 'wall' | 'car' | 'player') {
    if (car.wrecked) return;
    car.health -= dmg;
    car.lastHit = this.time;
    if (car.health <= 0) {
      car.health = 0;
      car.wrecked = true;
      car.wreckT = 0;
      car.ai = car.ai === 'traffic' ? 'none' : car.ai;
      if (car.isPlayer) {
        this.toast('Your car is wrecked!', 'bad');
      } else if (cause === 'player' || car.role === 'police') {
        this.audio.crash(9);
      }
    }
  }

  private collideCars(dt: number, withDamage: boolean) {
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (a.wrecked) continue;
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j];
        if (b.wrecked) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const ra = a.spec.width * 0.6 + 0.12;
        const rb = b.spec.width * 0.6 + 0.12;
        const minD = ra + rb;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        const ma = a.spec.mass;
        const mb = b.spec.mass;
        const tot = ma + mb;
        // player's car is heavy so AI cars get shoved away
        let shareA = mb / tot;
        let shareB = ma / tot;
        if (a.isPlayer && !b.isPlayer) {
          shareA = 0.18;
          shareB = 0.82;
        } else if (b.isPlayer && !a.isPlayer) {
          shareB = 0.18;
          shareA = 0.82;
        }
        a.x -= nx * overlap * shareA;
        a.z -= nz * overlap * shareA;
        b.x += nx * overlap * shareB;
        b.z += nz * overlap * shareB;
        const rvn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (rvn < 0) {
          const imp = (-(1.28) * rvn) / (1 / ma + 1 / mb);
          a.vx -= (nx * imp) / ma;
          a.vz -= (nz * imp) / ma;
          b.vx += (nx * imp) / mb;
          b.vz += (nz * imp) / mb;
          const impact = -rvn;
          if (withDamage && impact > 2.5) {
            const playerHit = a.isPlayer || b.isPlayer;
            if (playerHit) {
              // the player's car takes the worst of it
              const pa = a.isPlayer ? a : b;
              const other = a.isPlayer ? b : a;
              const otherIsCop = other.role === 'police';
              this.damageCar(pa, impact * (otherIsCop ? 1.5 : 0.8), 'car');
              this.damageCar(other, impact * (otherIsCop ? 0.55 : 0.7), 'player');
              if (impact > 3.5 && this.crashCd <= 0) {
                this.audio.crash(impact);
                this.crashCd = 0.3;
              }
              if (other.role === 'police' && impact > 7 && this.pedHitCd <= 0) {
                this.pedHitCd = 1.5;
                this.addWanted(1);
              }
            } else if (impact > 6) {
              this.damageCar(a, impact * 0.4, 'car');
              this.damageCar(b, impact * 0.4, 'car');
            }
          }
        }
      }
    }
    void dt;
  }

  private handlePedHits(dt: number) {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 3.6) continue;
      for (const ped of this.peds.peds) {
        if (ped.state === 'down' || ped.state === 'flee') continue;
        const dx = ped.x - car.x;
        const dz = ped.z - car.z;
        if (dx * dx + dz * dz > 6.2) continue;
        this.peds.knockdown(ped, car.vx, car.vz);
        if (car.isPlayer) {
          car.vx *= 0.93;
          car.vz *= 0.93;
          if (this.pedHitCd <= 0) {
            this.pedHitCd = 2;
            this.addWanted(1);
            this.toast('Hit and run!', 'bad');
            this.audio.crash(8);
          }
        } else if (car.ai === 'police' && this.carObj && Math.hypot(car.x - this.carObj.x, car.z - this.carObj.z) < 40) {
          // cop cars occasionally clip a panicking pedestrian: funny, no penalty
        }
      }
    }
    void dt;
  }

  private handlePlayerHurt(dt: number) {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 3) continue;
      const dx = this.player.x - car.x;
      const dz = this.player.z - car.z;
      const rr = car.radius + 0.35;
      if (dx * dx + dz * dz < rr * rr) {
        if (this.hpHurtCd <= 0) {
          const dmg = Math.min(45, car.speed * 2.2);
          this.health -= dmg;
          this.hpHurtCd = 0.9;
          this.audio.crash(car.speed * 0.5);
          const l = Math.hypot(dx, dz) || 1;
          const push = this.player;
          push.x = car.x + (dx / l) * (rr + 0.9);
          push.z = car.z + (dz / l) * (rr + 0.9);
          push.vx = (dx / l) * 6 + car.vx * 0.5;
          push.vz = (dz / l) * 6 + car.vz * 0.5;
          // make sure we did not get pushed into a wall
          const col = this.world.collideCircle(push.x, push.z, 0.36);
          push.x = col.x;
          push.z = col.z;
          if (this.health <= 0) {
            this.health = 0;
            this.wasted('You were run over');
            return;
          }
        }
      }
    }
    void dt;
  }

  private handlePropHits() {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 2.5) continue;
      for (const p of this.props) {
        if (p.hit && this.time - p.hitT < 1.5) continue;
        const dx = p.mesh.position.x - car.x;
        const dz = p.mesh.position.z - car.z;
        const rr = car.radius + p.radius;
        if (dx * dx + dz * dz > rr * rr) continue;
        p.hit = true;
        p.hitT = this.time;
        if (p.agg) {
          this.physics.impulse(p.agg, car.vx * p.mass * 0.9, p.mass * 3.2 + car.speed * 0.2, car.vz * p.mass * 0.9, 0, 0.25, 0);
          this.physics.angularImpulse(p.agg, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4);
        } else {
          p.vx = car.vx * 1.15 + dx * 0.3;
          p.vz = car.vz * 1.15 + dz * 0.3;
          p.vy = 3.2 + car.speed * 0.08;
          p.sx = (Math.random() - 0.5) * 8;
          p.sz = (Math.random() - 0.5) * 8;
        }
        if (car.isPlayer) {
          car.vx *= 0.985;
          car.vz *= 0.985;
        }
      }
    }
    // fallback (non-physics) prop motion
    for (const p of this.props) {
      if (p.agg) continue;
      if (!p.hit) continue;
      p.vy -= 14 * (1 / 60);
      p.mesh.position.x += p.vx / 60;
      p.mesh.position.z += p.vz / 60;
      p.mesh.position.y += p.vy / 60;
      p.mesh.rotation.x += p.sx / 60;
      p.mesh.rotation.z += p.sz / 60;
      if (p.mesh.position.y < 0.3) {
        p.mesh.position.y = 0.3;
        p.vy = 0;
        p.vx *= 0.9;
        p.vz *= 0.9;
        p.sx *= 0.9;
        p.sz *= 0.9;
      }
    }
  }

  private recycleTraffic() {
    const px = this.px();
    const pz = this.pz();
    for (const c of this.cars) {
      if (c.ai !== 'traffic' || c.isPlayer) continue;
      if (Math.hypot(c.x - px, c.z - pz) > 185) {
        c.aiTurn = 0;
        c.aiStuck = 0;
        placeTrafficCar(c, this.rng, px, pz, 85, 185);
      }
    }
    const wantTraffic = this.settings.quality === 'high' ? 14 : 9;
    const have = this.cars.filter((c) => c.ai === 'traffic' && !c.isPlayer).length;
    if (have < wantTraffic) this.spawnTraffic(80, 170);
    // trim very old abandoned cars if the list grows
    const parked = this.cars.filter((c) => c.role === 'parked' && !c.wrecked);
    if (this.cars.length > 42 && parked.length > 4) {
      let far: Car | null = null;
      let farD = 60;
      for (const c of parked) {
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d > farD && c !== this.missions.active?.target) {
          far = c;
          farD = d;
        }
      }
      if (far) this.removeCar(far);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Wanted level                                                        */
  /* ------------------------------------------------------------------ */

  private updateWanted(dt: number) {
    if (this.wanted === 0) {
      this.heat = 0;
      return;
    }
    const px = this.px();
    const pz = this.pz();
    const cops = this.cars.filter((c) => c.role === 'police' && !c.wrecked);
    let seen = false;
    let closest = 999;
    let copNearSlow = false;
    for (const c of cops) {
      const d = Math.hypot(c.x - px, c.z - pz);
      closest = Math.min(closest, d);
      if (d < 34) seen = true;
      if (d < 6.4 && c.speed < 9) copNearSlow = true;
    }
    // escaping cooldown
    const threshold = 11 + this.wanted * 3;
    if (!seen) {
      this.heatTimer += dt;
      if (this.heatTimer > threshold) {
        this.heatTimer = 0;
        this.wanted = clamp(this.wanted - 1, 0, 5);
        this.heat = 0;
        if (this.wanted === 0) {
          this.toast('You lost the cops!', 'good');
        } else {
          this.toast('The heat is cooling off…', 'info');
        }
        this.hudDirty = true;
        return;
      }
    } else {
      this.heatTimer = Math.max(0, this.heatTimer - dt * 2);
    }
    this.heat = clamp(this.heatTimer / threshold, 0, 1);

    // busted check
    const playerSpeed = this.carObj ? this.carObj.speed : Math.hypot(this.player.vx, this.player.vz);
    if (copNearSlow && playerSpeed < 3.2) {
      this.bustT += dt;
      if (this.bustT > 1.9) {
        this.bustT = 0;
        this.busted();
        return;
      }
    } else {
      this.bustT = Math.max(0, this.bustT - dt * 1.5);
    }
    void closest;
  }

  private busted() {
    this.audio.fail();
    this.missions.onPlayerDown();
    const fine = Math.min(this.money, 200 + 60 * this.wanted);
    this.money -= fine;
    this.stats.busted++;
    this.downReason = 'busted';
    this.downTimer = 4.2;
    this.screen = 'busted';
    this.input.exitLock();
    this.bustT = 0;
    this.result = { ok: false, title: 'BUSTED', detail: `The cops grabbed you. Fine: $${fine}.` };
    this.audio.suspend();
    this.saveNow(true);
    this.pushHud(true);
  }

  private wasted(reason: string) {
    if (this.screen === 'wasted' || this.screen === 'busted') return;
    this.audio.fail();
    this.missions.onPlayerDown();
    const bill = Math.min(this.money, 250);
    this.money -= bill;
    this.downReason = 'wasted';
    this.downTimer = 4.2;
    this.screen = 'wasted';
    this.input.exitLock();
    this.result = { ok: false, title: 'WASTED', detail: `${reason}. Hospital bill: $${bill}.` };
    this.audio.suspend();
    this.saveNow(true);
    this.pushHud(true);
  }

  private respawnAfterDown() {
    if (this.carObj) this.exitCar();
    this.carObj = null;
    this.player.place(this.world.spawn.x, this.world.spawn.z, 0.6);
    this.health = 100;
    this.wanted = 0;
    this.bustT = 0;
    this.heat = 0;
    this.heatTimer = 0;
    this.result = null;
    for (const c of [...this.cars]) if (c.role === 'police') this.removeCar(c);
    this.camYaw = 0.6;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.camPos.set(this.player.x - Math.sin(this.camYaw) * 5.4, 2.7, this.player.z - Math.cos(this.camYaw) * 5.4);
    this.screen = 'playing';
    this.audio.resume();
    this.input.requestLock();
    this.toast('Patched up. Back on the street.', 'info');
    this.pushHud(true);
  }

  /* ------------------------------------------------------------------ */
  /* Camera                                                              */
  /* ------------------------------------------------------------------ */

  private updateAttractCamera(dt: number) {
    this.attractT += dt;
    const a = this.attractT * 0.045 + 0.5;
    const cx = 40;
    const cz = 40;
    const r = 205;
    const h = 78 + Math.sin(this.attractT * 0.11) * 12;
    const pos = new Vector3(cx + Math.cos(a) * r, h, cz + Math.sin(a) * r);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(new Vector3(40, 26 + Math.sin(this.attractT * 0.07) * 6, 30));
    if (Math.abs(this.camera.fov - 0.86) > 0.005) this.camera.fov = 0.86;
  }

  private updateCamera(dt: number) {
    const car = this.carObj;
    let tx: number;
    let ty: number;
    let tz: number;
    let dist: number;
    let fovTarget: number;
    if (car) {
      // chase camera: yaw follows the car, mouse orbits and recentres
      const wantYaw = car.yaw + this.camOrbit;
      this.camYaw = angleLerp(this.camYaw, wantYaw, 1 - Math.exp(-6.5 * dt));
      const sp = clamp(car.speed / car.spec.maxSpeed, 0, 1);
      dist = 8.2 + sp * 1.9;
      tx = car.x + car.vx * 0.06;
      tz = car.z + car.vz * 0.06;
      ty = 1.5;
      fovTarget = 0.9 + sp * 0.14;
      ty += 0;
    } else {
      dist = 4.9;
      tx = this.player.x;
      ty = this.player.y + 1.5;
      tz = this.player.z;
      fovTarget = 0.92;
      // gently recentre the camera behind the player while walking
      const moving = Math.hypot(this.player.vx, this.player.vz) > 1;
      if (moving && this.camOrbitT > 2.5) {
        // no auto recentre on foot: GTA style free look feels better
      }
    }
    const pitch = clamp(this.camPitch, -0.25, 1.1);
    const cy = Math.cos(pitch);
    const sy = Math.sin(pitch);
    let d = dist;
    const backX = Math.sin(this.camYaw);
    const backZ = Math.cos(this.camYaw);
    // keep the camera out of buildings: march from the target toward the camera and stop before a wall
    let dx = tx - backX * d * cy;
    let dz = tz - backZ * d * cy;
    if (this.world.blocked(dx, dz, 0.5)) {
      let lo = 0.12;
      let hi = 1;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        const mx = tx - backX * d * cy * mid;
        const mz = tz - backZ * d * cy * mid;
        if (this.world.blocked(mx, mz, 0.5)) hi = mid;
        else lo = mid;
      }
      d *= lo;
      dx = tx - backX * d * cy;
      dz = tz - backZ * d * cy;
    }
    let dy = ty + d * sy + 0.45;
    if (dy < 0.7) dy = 0.7;
    // smooth
    const kp = 1 - Math.exp(-(car ? 11 : 16) * dt);
    const kt = 1 - Math.exp(-(car ? 13 : 20) * dt);
    this.camPos.x += (dx - this.camPos.x) * kp;
    this.camPos.y += (dy - this.camPos.y) * kp;
    this.camPos.z += (dz - this.camPos.z) * kp;
    this.camTarget.x += (tx - this.camTarget.x) * kt;
    this.camTarget.y += (ty - this.camTarget.y) * kt;
    this.camTarget.z += (tz - this.camTarget.z) * kt;
    this.camFov += (fovTarget - this.camFov) * Math.min(1, 4 * dt);
    this.camera.position.copyFrom(this.camPos);
    this.camera.setTarget(new Vector3(this.camTarget.x, this.camTarget.y + (car ? 0.35 : 0.15), this.camTarget.z));
    if (Math.abs(this.camera.fov - this.camFov) > 0.0005) this.camera.fov = this.camFov;
    // the pointer-lock hint: if the lock was lost, pause
    if (this.wasLocked && !this.input.locked && this.screen === 'playing' && document.hasFocus()) {
      this.wasLocked = false;
    }
    if (this.input.locked) this.wasLocked = true;
  }

  private drawMinimap() {
    if (!this.minimap) return;
    const px = this.px();
    const pz = this.pz();
    this.minimap.draw({
      px,
      pz,
      yaw: this.carObj ? this.carObj.yaw : this.player.yaw,
      inCar: !!this.carObj,
      cars: this.cars.map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, role: c.role, wrecked: c.wrecked, isPlayer: c.isPlayer })),
      peds: this.peds.peds.map((p) => ({ x: p.x, z: p.z })),
      markers: this.missions.getMarkers(),
      buildings: this.world.buildings,
      time: this.time,
      range: this.carObj ? 190 : 140,
    });
  }

  /* ------------------------------------------------------------------ */
  /* Audio                                                               */
  /* ------------------------------------------------------------------ */

  private simAudio(dt: number) {
    const car = this.carObj;
    const active = this.screen === 'playing';
    let rpm = 0;
    let throttle = 0;
    let slipping = 0;
    if (car) {
      const sp = clamp(Math.abs(car.vf) / car.spec.maxSpeed, 0, 1);
      const gear = Math.abs(car.vf) < 7 ? 0 : Math.abs(car.vf) < 16 ? 1 : Math.abs(car.vf) < 26 ? 2 : 3;
      const base = [0.1, 0.3, 0.55, 0.8][gear];
      rpm = clamp(base + sp * 0.4 + (gear === 0 ? sp * 1.4 : 0), 0, 1.2);
      throttle = this.input.isDown('KeyW') || this.input.isDown('ArrowUp') ? 1 : 0;
      slipping = clamp((Math.abs(car.steer) * Math.abs(car.vf) * 0.16 + Math.abs(car.vl) * 1.8 + (this.input.isDown('Space') ? Math.abs(car.vf) * 0.2 : 0)) * (Math.abs(car.vf) > 2 ? 1 : 0), 0, 8);
    }
    let siren = false;
    if (this.wanted > 0) {
      for (const c of this.cars) {
        if (c.role === 'police' && !c.wrecked && Math.hypot(c.x - this.player.x, c.z - this.player.z) < 95) {
          siren = true;
          break;
        }
      }
    }
    this.audio.update(dt, { rpm, throttle, slipping, siren, active, sirenPulse: (Math.sin(this.time * 7) + 1) / 2 });
  }

  /* ------------------------------------------------------------------ */
  /* HUD push                                                            */
  /* ------------------------------------------------------------------ */

  private pushHud(force: boolean) {
    void force;
    const now = this.time;
    const car = this.carObj;
    const h = ((this.clock % 24) + 24) % 24;
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const clockStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const hud: HudState = {
      screen: this.screen,
      loading: this.loading,
      loadProgress: this.loadProgress,
      money: this.money,
      wanted: this.wanted,
      heat: this.heat,
      health: Math.max(0, Math.round(this.health)),
      inCar: !!car,
      carName: car ? car.spec.name : '',
      speedKmh: car ? Math.round(car.speed * 3.6) : 0,
      carHealth: car ? Math.max(0, Math.round((car.health / car.maxHealth) * 100)) : 0,
      prompt: this.prompt,
      mission: this.missions ? this.missions.view() : null,
      clock: clockStr,
      phase: this.env ? this.env.state.phase : 'Sunset',
      district: this.world && this.player ? this.world.districtName(this.px(), this.pz()) : '',
      toasts: this.toasts.filter((t) => t.until > now).map((t) => ({ id: t.id, text: t.text, kind: t.kind, at: t.until - 4.2 })),
      stats: { ...this.stats },
      settings: { ...this.settings },
      hasSave: this.hasSave,
      savedMoney: this.savedMoney,
      saveNote: this.saveNote,
      result: this.result,
      showHelp: false,
    };
    this.hudDirty = false;
    this.cb.onHud(hud);
  }
}
