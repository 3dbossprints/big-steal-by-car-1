import {
  Color3,
  CubeTexture,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  type ShadowGenerator,
} from '@babylonjs/core';
import { CAR_NAMES, clamp } from './constants';
import { createCarDetailTexture } from './skins';
import type { World } from './world';

export type CarKind = 'sedan' | 'sports' | 'van' | 'taxi' | 'police' | 'gt';

export interface CarSpec {
  kind: CarKind;
  name: string;
  length: number;
  width: number;
  wheelBase: number;
  wheelRadius: number;
  maxSpeed: number; // m/s
  accel: number; // m/s^2
  brake: number;
  grip: number;
  steerMax: number;
  health: number;
  mass: number;
}

export const CAR_SPECS: Record<CarKind, CarSpec> = {
  sedan: { kind: 'sedan', name: CAR_NAMES.sedan, length: 4.6, width: 1.9, wheelBase: 2.8, wheelRadius: 0.36, maxSpeed: 36, accel: 10, brake: 24, grip: 8.6, steerMax: 0.62, health: 100, mass: 1.2 },
  sports: { kind: 'sports', name: CAR_NAMES.sports, length: 4.5, width: 2.0, wheelBase: 2.7, wheelRadius: 0.37, maxSpeed: 47, accel: 15, brake: 28, grip: 9.4, steerMax: 0.6, health: 95, mass: 1.1 },
  van: { kind: 'van', name: CAR_NAMES.van, length: 5.3, width: 2.15, wheelBase: 3.3, wheelRadius: 0.42, maxSpeed: 29, accel: 7.5, brake: 18, grip: 7.4, steerMax: 0.58, health: 150, mass: 1.9 },
  taxi: { kind: 'taxi', name: CAR_NAMES.taxi, length: 4.6, width: 1.9, wheelBase: 2.8, wheelRadius: 0.36, maxSpeed: 35, accel: 9.5, brake: 24, grip: 8.4, steerMax: 0.62, health: 100, mass: 1.2 },
  police: { kind: 'police', name: CAR_NAMES.police, length: 4.85, width: 1.98, wheelBase: 2.95, wheelRadius: 0.39, maxSpeed: 43, accel: 14, brake: 28, grip: 9.2, steerMax: 0.62, health: 140, mass: 1.5 },
  gt: { kind: 'gt', name: CAR_NAMES.gt, length: 4.6, width: 2.08, wheelBase: 2.75, wheelRadius: 0.38, maxSpeed: 50, accel: 17, brake: 30, grip: 9.8, steerMax: 0.58, health: 100, mass: 1.1 },
};

export const PAINT_COLORS = ['#ff4fa3', '#ff7a45', '#ffd166', '#39d9ff', '#5cff9d', '#e8e6f0', '#262a44', '#8f4dff', '#ff3b4e', '#4d7cff', '#f4f1ea', '#b8bcc8', '#2fd0b5', '#ff9ad5'];

export type CarRole = 'traffic' | 'parked' | 'police' | 'player' | 'mission' | 'rival';

export interface CarInput {
  throttle: number; // -1..1
  steer: number; // -1 left .. +1 right
  handbrake: boolean;
}

export const NO_INPUT: CarInput = { throttle: 0, steer: 0, handbrake: false };

export class Car {
  id: number;
  spec: CarSpec;
  root: TransformNode;
  body: Mesh;
  wheels: { pivot: TransformNode; mesh: Mesh }[] = [];
  frontPivots: TransformNode[] = [];
  tailMat: StandardMaterial;
  lightbar: { red: Mesh; blue: Mesh } | null = null;
  beams: Mesh[] = [];
  color: string;
  role: CarRole;

  x = 0;
  z = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  vf = 0;
  vl = 0;
  steer = 0;
  yawRate = 0;
  health: number;
  maxHealth: number;
  occupied = false;
  wrecked = false;
  wreckT = 0;
  lastHit = -10;
  /** physics visual state */
  roll = 0;
  pitch = 0;

  // AI state
  ai: 'none' | 'traffic' | 'police' | 'rival' = 'none';
  nodeI = 0;
  nodeJ = 0;
  nextI = 0;
  nextJ = 0;
  aiTarget: { x: number; z: number } | null = null;
  aiSpeed = 12;
  aiStuck = 0;
  aiReversed = 0;
  aiHorn = 0;
  aiTurn = 0;

  // identity
  isPlayer = false;
  marker: Mesh | null = null;

  constructor(id: number, spec: CarSpec, color: string, role: CarRole, root: TransformNode, body: Mesh, wheels: { pivot: TransformNode; mesh: Mesh }[], tailMat: StandardMaterial) {
    this.id = id;
    this.spec = spec;
    this.color = color;
    this.role = role;
    this.root = root;
    this.body = body;
    this.wheels = wheels;
    this.frontPivots = [wheels[0].pivot, wheels[1].pivot];
    this.tailMat = tailMat;
    this.health = spec.health;
    this.maxHealth = spec.health;
  }

  get radius(): number {
    return this.spec.width * 0.6;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  place(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.vf = 0;
    this.vl = 0;
    this.steer = 0;
    this.yawRate = 0;
    this.wrecked = false;
    this.wreckT = 0;
    this.health = this.maxHealth;
    this.root.setEnabled(true);
    this.sync(0);
  }

  sync(dt: number) {
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.yaw;
    this.body.rotation.z = this.roll;
    this.body.rotation.x = this.pitch;
    const spin = (this.vf / this.spec.wheelRadius) * dt;
    for (const w of this.wheels) w.mesh.rotation.x += spin;
    for (const p of this.frontPivots) p.rotation.y = this.steer * 0.9;
    // brake lights
    const braking = this.isPlayer && this.vf > 1 && this.health > 0;
    this.tailMat.emissiveColor.set(braking ? 4.5 : 1.7, braking ? 0.4 : 0.1, braking ? 0.3 : 0.08);
  }

  dispose() {
    this.root.dispose(false, true);
  }

  get forward(): [number, number] {
    return [Math.sin(this.yaw), Math.cos(this.yaw)];
  }

  get right(): [number, number] {
    return [Math.cos(this.yaw), -Math.sin(this.yaw)];
  }
}

/* ------------------------------------------------------------------ */
/* Visual factory                                                      */
/* ------------------------------------------------------------------ */

export class CarFactory {
  private paints = new Map<string, StandardMaterial>();
  private glass: StandardMaterial;
  private trim: StandardMaterial;
  private chrome: StandardMaterial;
  private tire: StandardMaterial;
  private rim: StandardMaterial;
  private headlight: StandardMaterial;
  private cube: CubeTexture | null = null;
  private beamMat: StandardMaterial;
  private barRed: StandardMaterial;
  private barBlue: StandardMaterial;
  private detail: Texture;
  private nextId = 1;

  constructor(private scene: Scene, private shadow: ShadowGenerator | null) {
    // shared paint detail layer: dust, scratches, stone chips and clearcoat noise
    this.detail = createCarDetailTexture(scene);
    this.glass = new StandardMaterial('carGlass', scene);
    this.glass.diffuseColor = new Color3(0.012, 0.018, 0.03);
    this.glass.specularColor = new Color3(0.95, 0.97, 1);
    this.glass.specularPower = 260;
    this.glass.emissiveColor = new Color3(0.008, 0.012, 0.022);

    this.trim = new StandardMaterial('carTrim', scene);
    this.trim.diffuseColor = new Color3(0.045, 0.045, 0.055);
    this.trim.specularColor = new Color3(0.25, 0.25, 0.3);

    this.chrome = new StandardMaterial('carChrome', scene);
    this.chrome.diffuseColor = new Color3(0.55, 0.57, 0.62);
    this.chrome.specularColor = new Color3(1, 1, 1);
    this.chrome.specularPower = 160;

    this.tire = new StandardMaterial('carTire', scene);
    this.tire.diffuseColor = new Color3(0.028, 0.028, 0.032);
    this.tire.specularColor = new Color3(0.08, 0.08, 0.1);

    this.rim = new StandardMaterial('carRim', scene);
    this.rim.diffuseColor = new Color3(0.62, 0.64, 0.7);
    this.rim.specularColor = new Color3(1, 1, 1);
    this.rim.specularPower = 140;

    this.headlight = new StandardMaterial('carHeadlight', scene);
    this.headlight.diffuseColor = new Color3(0.2, 0.2, 0.2);
    this.headlight.emissiveColor = new Color3(2.6, 2.4, 1.9);
    this.headlight.disableLighting = true;

    this.barRed = new StandardMaterial('barRed', scene);
    this.barRed.disableLighting = true;
    this.barRed.emissiveColor = new Color3(0.4, 0.05, 0.05);
    this.barBlue = new StandardMaterial('barBlue', scene);
    this.barBlue.disableLighting = true;
    this.barBlue.emissiveColor = new Color3(0.05, 0.08, 0.4);

    this.beamMat = new StandardMaterial('carBeam', scene);
    this.beamMat.diffuseTexture = this.makeBeamTexture();
    this.beamMat.emissiveTexture = this.beamMat.diffuseTexture;
    this.beamMat.diffuseColor = new Color3(0, 0, 0);
    this.beamMat.specularColor = new Color3(0, 0, 0);
    this.beamMat.emissiveColor = new Color3(0.62, 0.56, 0.42);
    this.beamMat.alpha = 0.22;
    this.beamMat.alphaMode = 1; // additive
    this.beamMat.disableLighting = true;
    this.beamMat.backFaceCulling = false;
  }

  private makeBeamTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,235,190,0.95)');
    gr.addColorStop(0.45, 'rgba(255,225,170,0.35)');
    gr.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 128);
    // soften the sides
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)');
    side.addColorStop(0.2, 'rgba(0,0,0,0)');
    side.addColorStop(0.8, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side;
    g.fillRect(0, 0, 64, 128);
    const tex = new Texture(c.toDataURL('image/png'), this.scene, false, true);
    tex.hasAlpha = true;
    return tex;
  }

  /** Sky-reflection cube shared by glass, chrome, rims and all car paints. */
  setReflection(cube: CubeTexture) {
    this.cube = cube;
    this.glass.reflectionTexture = cube;
    this.chrome.reflectionTexture = cube;
    this.rim.reflectionTexture = cube;
    for (const m of this.paints.values()) m.reflectionTexture = cube;
  }

  private paint(hex: string): StandardMaterial {
    let m = this.paints.get(hex);
    if (m) return m;
    m = new StandardMaterial('paint_' + hex, this.scene);
    m.diffuseColor = Color3.FromHexString(hex);
    // detail map multiplies the paint colour: dust low down, fine scratches, chips
    m.diffuseTexture = this.detail;
    m.specularColor = new Color3(0.78, 0.78, 0.84);
    m.specularPower = 190;
    m.emissiveColor = Color3.FromHexString(hex).scale(0.05);
    m.reflectionTexture = this.cube;
    if (m.reflectionTexture) m.reflectionTexture.level = 0.42;
    this.paints.set(hex, m);
    return m;
  }

  create(kind: CarKind, colorHex?: string, role: CarRole = 'parked'): Car {
    const spec = CAR_SPECS[kind];
    const s = this.scene;
    const color = colorHex ?? (kind === 'police' ? '#141a2e' : kind === 'taxi' ? '#ffc21a' : kind === 'gt' ? '#ff4fa3' : PAINT_COLORS[this.nextId % PAINT_COLORS.length]);
    const paint = this.paint(color);
    const L = spec.length;
    const W = spec.width;
    const wr = spec.wheelRadius;
    const root = new TransformNode(`car${this.nextId}`, s);
    const parts: Mesh[] = [];
    const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial, rotX = 0) => {
      const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, s);
      m.position.set(x, y, z);
      if (rotX) m.rotation.x = rotX;
      m.material = mat;
      m.isPickable = false;
      parts.push(m);
      return m;
    };

    const clearance = wr * 0.5;
    let bodyTop = 0;
    if (kind === 'van') {
      const hBody = 1.0;
      box('lower', W, hBody, L, 0, clearance + hBody / 2, 0, paint);
      box('glassBand', W * 0.9, 0.5, L * 0.72, 0, clearance + hBody + 0.25, -L * 0.06, this.glass);
      box('roof', W * 0.93, 0.1, L * 0.76, 0, clearance + hBody + 0.55, -L * 0.06, paint);
      bodyTop = clearance + hBody + 0.6;
      box('bumperF', W * 1.0, 0.2, 0.16, 0, clearance + 0.12, L / 2 - 0.02, this.trim);
      box('bumperR', W * 1.0, 0.2, 0.16, 0, clearance + 0.12, -L / 2 + 0.02, this.trim);
    } else {
      const lowH = kind === 'sports' || kind === 'gt' ? 0.46 : 0.52;
      const lowY = clearance + lowH / 2 + 0.06;
      // main body with a slightly narrower hood/trunk lip
      box('lower', W, lowH, L, 0, lowY, 0, paint);
      box('skirt', W * 0.98, 0.16, L * 0.9, 0, clearance + 0.02, 0, this.trim);
      const glassH = kind === 'sports' || kind === 'gt' ? 0.34 : 0.42;
      const glassLen = kind === 'sports' || kind === 'gt' ? L * 0.36 : L * 0.44;
      const glassZ = kind === 'sports' || kind === 'gt' ? -L * 0.06 : -L * 0.04;
      const lowTop = lowY + lowH / 2;
      box('glass', W * 0.86, glassH, glassLen, 0, lowTop + glassH / 2 - 0.02, glassZ, this.glass);
      const roofLen = glassLen * 0.78;
      const roofY = lowTop + glassH - 0.02 + 0.045;
      box('roof', W * 0.8, 0.09, roofLen, 0, roofY, glassZ - 0.05, paint);
      bodyTop = roofY + 0.05;
      // pillars
      box('pillarL', 0.06, glassH, 0.1, -W * 0.42, lowTop + glassH / 2 - 0.02, glassZ - glassLen * 0.48, paint);
      box('pillarR', 0.06, glassH, 0.1, W * 0.42, lowTop + glassH / 2 - 0.02, glassZ - glassLen * 0.48, paint);
      // mirrors
      box('mirrorL', 0.2, 0.1, 0.12, -W / 2 - 0.08, lowTop + 0.12, glassZ + glassLen * 0.42, this.trim);
      box('mirrorR', 0.2, 0.1, 0.12, W / 2 + 0.08, lowTop + 0.12, glassZ + glassLen * 0.42, this.trim);
      // bumpers
      box('bumperF', W * 1.01, 0.18, 0.18, 0, clearance + 0.1, L / 2 - 0.03, this.trim);
      box('bumperR', W * 1.01, 0.18, 0.18, 0, clearance + 0.1, -L / 2 + 0.03, this.trim);
      box('grille', W * 0.42, 0.14, 0.05, 0, lowY + 0.02, L / 2 + 0.001, this.chrome);
      // chrome door handles + window trim for an extra layer of detail
      box('handleL', 0.03, 0.045, 0.2, -W / 2 - 0.008, lowTop - 0.1, glassZ + 0.45, this.chrome);
      box('handleR', 0.03, 0.045, 0.2, W / 2 + 0.008, lowTop - 0.1, glassZ + 0.45, this.chrome);
      box('trimL', 0.025, 0.035, glassLen * 1.02, -W * 0.435, lowTop + 0.03, glassZ, this.chrome);
      box('trimR', 0.025, 0.035, glassLen * 1.02, W * 0.435, lowTop + 0.03, glassZ, this.chrome);
      if (kind === 'sports' || kind === 'gt') {
        box('spoiler', W * 0.88, 0.06, 0.34, 0, lowTop + 0.26, -L / 2 + 0.22, paint);
        box('spoilerL', 0.07, 0.2, 0.12, -W * 0.32, lowTop + 0.14, -L / 2 + 0.24, this.trim);
        box('spoilerR', 0.07, 0.2, 0.12, W * 0.32, lowTop + 0.14, -L / 2 + 0.24, this.trim);
        box('stripe', 0.26, 0.012, L * 0.96, 0, lowY + lowH / 2 + 0.004, 0, kind === 'gt' ? this.chrome : this.trim);
      }
      if (kind === 'taxi') {
        box('taxiSign', 0.62, 0.17, 0.24, 0, roofY + 0.13, glassZ - 0.05, this.headlight);
      }
      if (kind === 'police') {
        box('pushBar', W * 0.7, 0.3, 0.08, 0, clearance + 0.3, L / 2 + 0.08, this.trim);
        box('pushBarV1', 0.07, 0.36, 0.08, -W * 0.25, clearance + 0.3, L / 2 + 0.08, this.trim);
        box('pushBarV2', 0.07, 0.36, 0.08, W * 0.25, clearance + 0.3, L / 2 + 0.08, this.trim);
        // white door stripes
        box('stripeL', 0.02, 0.34, L * 0.5, -W / 2 - 0.005, lowY, 0.1, this.chrome);
        box('stripeR', 0.02, 0.34, L * 0.5, W / 2 + 0.005, lowY, 0.1, this.chrome);
      }
    }
    // headlights
    const hy = clearance + (kind === 'van' ? 0.55 : 0.26);
    box('headL', 0.36, 0.13, 0.07, -W / 2 + 0.34, hy, L / 2 + 0.005, this.headlight);
    box('headR', 0.36, 0.13, 0.07, W / 2 - 0.34, hy, L / 2 + 0.005, this.headlight);

    const tailMat = new StandardMaterial(`tail${this.nextId}`, s);
    tailMat.disableLighting = true;
    tailMat.emissiveColor = new Color3(1.7, 0.1, 0.08);
    box('tailL', 0.44, 0.11, 0.07, -W / 2 + 0.36, hy + 0.05, -L / 2 - 0.005, tailMat);
    box('tailR', 0.44, 0.11, 0.07, W / 2 - 0.36, hy + 0.05, -L / 2 - 0.005, tailMat);

    // merge the static body parts into one multi-material mesh
    const body = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
    if (!body) throw new Error('car merge failed');
    body.name = `carBody${this.nextId}`;
    body.parent = root;
    body.isPickable = false;
    if (this.shadow) this.shadow.addShadowCaster(body, false);
    body.receiveShadows = false;

    // wheels
    const wheels: { pivot: TransformNode; mesh: Mesh }[] = [];
    const halfTrack = W / 2 - 0.1;
    const zFront = spec.wheelBase / 2;
    const zRear = -spec.wheelBase / 2;
    const positions: [number, number, boolean][] = [
      [-halfTrack, zFront, true],
      [halfTrack, zFront, true],
      [-halfTrack, zRear, false],
      [halfTrack, zRear, false],
    ];
    const wheelProto = this.makeWheel(wr);
    for (let i = 0; i < positions.length; i++) {
      const [wx, wz, front] = positions[i];
      const pivot = new TransformNode(`wheelPivot${i}`, s);
      pivot.parent = root;
      pivot.position.set(wx, wr, wz);
      let mesh: Mesh;
      if (i === 0) {
        wheelProto.parent = pivot;
        mesh = wheelProto;
      } else {
        mesh = wheelProto.clone(`wheel${this.nextId}_${i}`);
        if (!mesh) throw new Error('wheel clone failed');
        mesh.parent = pivot;
      }
      mesh.isPickable = false;
      wheels.push({ pivot, mesh });
      void front;
    }

    const car = new Car(this.nextId++, spec, color, role, root, body, wheels, tailMat);

    if (kind === 'police') {
      const base = MeshBuilder.CreateBox('barBase', { width: 1.02, height: 0.07, depth: 0.28 }, s);
      base.parent = root;
      base.position.set(0, bodyTop + 0.04, -0.1);
      base.material = this.trim;
      base.isPickable = false;
      const red = MeshBuilder.CreateBox('barRed', { width: 0.42, height: 0.14, depth: 0.26 }, s);
      red.parent = root;
      red.position.set(-0.27, bodyTop + 0.14, -0.1);
      red.material = this.barRed;
      red.isPickable = false;
      const blue = MeshBuilder.CreateBox('barBlue', { width: 0.42, height: 0.14, depth: 0.26 }, s);
      blue.parent = root;
      blue.position.set(0.27, bodyTop + 0.14, -0.1);
      blue.material = this.barBlue;
      blue.isPickable = false;
      car.lightbar = { red, blue };
    }

    // headlight ground beams (used by player and police)
    for (const side of [-1, 1]) {
      const beam = MeshBuilder.CreateGround(`beam${car.id}_${side}`, { width: 2.1, height: 9 }, s);
      beam.parent = root;
      beam.position.set(side * 0.58, 0.05, L / 2 + 4.1);
      beam.material = this.beamMat;
      beam.isPickable = false;
      beam.setEnabled(false);
      car.beams.push(beam);
    }
    return car;
  }

  private makeWheel(r: number): Mesh {
    const s = this.scene;
    const tire = MeshBuilder.CreateCylinder('tire', { diameter: 2 * r, height: 0.3, tessellation: 14 }, s);
    tire.rotation.z = Math.PI / 2;
    tire.bakeCurrentTransformIntoVertices();
    tire.material = this.tire;
    tire.isPickable = false;
    const rim = MeshBuilder.CreateCylinder('rim', { diameter: 2 * r * 0.64, height: 0.315, tessellation: 10 }, s);
    rim.rotation.z = Math.PI / 2;
    rim.bakeCurrentTransformIntoVertices();
    rim.material = this.rim;
    rim.isPickable = false;
    const hub = MeshBuilder.CreateCylinder('hub', { diameter: 2 * r * 0.2, height: 0.33, tessellation: 8 }, s);
    hub.rotation.z = Math.PI / 2;
    hub.bakeCurrentTransformIntoVertices();
    hub.material = this.trim;
    hub.isPickable = false;
    const m = Mesh.MergeMeshes([tire, rim, hub], true, true, undefined, false, true);
    if (!m) throw new Error('wheel merge failed');
    return m;
  }

  setHeadlights(car: Car, on: boolean, flicker = 0) {
    for (let i = 0; i < car.beams.length; i++) {
      car.beams[i].setEnabled(on && flicker > 0.2);
    }
  }

  setSiren(car: Car, t: number, active: boolean) {
    if (!car.lightbar) return;
    if (!active) {
      this.barRed.emissiveColor.set(0.25, 0.03, 0.03);
      this.barBlue.emissiveColor.set(0.03, 0.05, 0.25);
      return;
    }
    const phase = Math.floor(t * 6) % 2;
    // flash each lens: red on/off, blue on/off
    const pulse = (t * 6) % 1 < 0.55;
    this.barRed.emissiveColor.set(pulse ? 4.5 : 0.3, pulse ? 0.35 : 0.02, pulse ? 0.25 : 0.02);
    this.barBlue.emissiveColor.set(pulse ? 0.25 : 0.3, pulse ? 0.5 : 0.03, pulse ? 5.0 : 0.25);
    void phase;
  }
}
