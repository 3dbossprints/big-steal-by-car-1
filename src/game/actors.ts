import {
  Color3,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  type ShadowGenerator,
  StandardMaterial,
  TransformNode,
} from './needle';
import { angleLerp, clamp, HALF, N, P, ROAD_HALF, wrapAngle } from './constants';
import type { Car } from './car';
import type { Physics } from './physics';
import { makeRng, type Rng } from './rng';
import {
  LOOKS,
  createFabricTexture,
  createHairTexture,
  createPantsTexture,
  createSkinTexture,
  type HumanLook,
} from './skins';
import type { World } from './world';

/* ------------------------------------------------------------------ */
/* Humans (player + pedestrians)                                       */
/* ------------------------------------------------------------------ */

export type HumanStyle = HumanLook;

export const COP_LOOK: HumanLook = {
  key: 'cop',
  build: 'jacket',
  shirt: '#1b2544',
  shirt2: '#d7e3ff',
  pants: '#141a2e',
  skin: '#d9a173',
  hair: '#16120f',
  hairStyle: 'cap',
  logo: 'VCPD',
  shorts: false,
  capColor: '#10162a',
};

export const COP_LOOK_B: HumanLook = {
  key: 'cop_b',
  build: 'jacket',
  shirt: '#233056',
  shirt2: '#f2f4f8',
  pants: '#161c30',
  skin: '#a8703f',
  hair: '#16120f',
  hairStyle: 'cap',
  logo: 'VCPD',
  shorts: false,
  capColor: '#0f1526',
};

export const THUG_LOOK: HumanLook = {
  key: 'thug',
  build: 'hoodie',
  shirt: '#1f2430',
  shirt2: '#c2243a',
  pants: '#15151c',
  skin: '#c4885a',
  hair: '#16120f',
  hairStyle: 'short',
  logo: '',
  shorts: false,
};

export interface Human {
  root: Mesh;
  torso: Mesh;
  head: Mesh;
  hair: Mesh;
  armP: TransformNode;
  armN: TransformNode;
  legP: TransformNode;
  legN: TransformNode;
  gun: Mesh;
  look: HumanLook;
}

function matFromTex(scene: Scene, name: string, tex: ReturnType<typeof createFabricTexture>, spec = 0.1): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.diffuseColor = new Color3(1, 1, 1);
  m.specularColor = new Color3(spec, spec, spec * 1.1);
  m.specularPower = 24;
  return m;
}

export class HumanFactory {
  private looks = new Map<string, { shirt: StandardMaterial; pants: StandardMaterial; skin: StandardMaterial; hair: StandardMaterial; shoe: StandardMaterial; cap: StandardMaterial }>();
  private gunMat: StandardMaterial;
  private stripeMat: StandardMaterial;
  private seed = 100;

  constructor(private scene: Scene, private shadow: ShadowGenerator | null) {
    this.gunMat = new StandardMaterial('handGunMat', scene);
    this.gunMat.diffuseColor = new Color3(0.07, 0.075, 0.09);
    this.gunMat.specularColor = new Color3(0.5, 0.5, 0.55);
    this.gunMat.specularPower = 80;
    this.stripeMat = new StandardMaterial('stripeMat', scene);
    this.stripeMat.diffuseColor = new Color3(0.9, 0.95, 1);
    this.stripeMat.emissiveColor = new Color3(0.25, 0.45, 0.55);
  }

  private matsFor(look: HumanLook) {
    let m = this.looks.get(look.key);
    if (m) return m;
    const s = this.seed++;
    const shoe = new StandardMaterial('shoe_' + look.key, this.scene);
    shoe.diffuseColor = new Color3(0.07, 0.07, 0.085);
    shoe.specularColor = new Color3(0.18, 0.18, 0.2);
    const cap = new StandardMaterial('cap_' + look.key, this.scene);
    cap.diffuseColor = Color3.FromHexString(look.capColor ?? look.hair);
    cap.specularColor = new Color3(0.15, 0.15, 0.18);
    m = {
      shirt: matFromTex(this.scene, 'shirt_' + look.key, createFabricTexture(this.scene, look, s)),
      pants: matFromTex(this.scene, 'pants_' + look.key, createPantsTexture(this.scene, look, s)),
      skin: matFromTex(this.scene, 'skin_' + look.key, createSkinTexture(this.scene, look.skin, s), 0.22),
      hair: matFromTex(this.scene, 'hair_' + look.key, createHairTexture(this.scene, look.hair, s), 0.18),
      shoe,
      cap,
    };
    this.looks.set(look.key, m);
    return m;
  }

  create(look: HumanLook): Human {
    const s = this.scene;
    const shadow = this.shadow;
    const mats = this.matsFor(look);
    const root = MeshBuilder.CreateBox('humanRoot', { width: 0.5, height: 1.74, depth: 0.34 }, s);
    root.isVisible = false;
    root.isPickable = false;
    const mk = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial, parent: TransformNode = root) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, s);
      b.position.set(x, y, z);
      b.material = m;
      b.parent = parent;
      b.isPickable = false;
      if (shadow) shadow.addShadowCaster(b, false);
      return b;
    };
    const sleeveMat = look.build === 'tank' ? mats.skin : mats.shirt;
    const torso = mk('torso', 0.46, 0.62, 0.27, 0, 1.2, 0, mats.shirt);
    // extra cloth layer: collar / belt / stripes to break up the flat box
    mk('hips', 0.4, 0.18, 0.25, 0, 0.92, 0, mats.pants);
    const belt = mk('belt', 0.42, 0.06, 0.265, 0, 1.0, 0, mats.shoe);
    void belt;
    mk('buckle', 0.07, 0.05, 0.02, 0, 1.0, 0.137, mats.cap);
    if (look.build === 'jacket' || look.build === 'hoodie' || look.build === 'suit') {
      mk('collar', 0.34, 0.07, 0.3, 0, 1.52, -0.005, mats.shirt);
    }
    if (look.build === 'hoodie') {
      // hood hanging behind the neck
      mk('hood', 0.34, 0.2, 0.12, 0, 1.5, -0.16, mats.shirt);
      mk('pocket', 0.3, 0.16, 0.03, 0, 1.02, 0.145, mats.shirt);
    }
    if (look.build === 'hivis') {
      // high-vis reflective band across the torso
      const band = new StandardMaterial('band_' + look.key, s);
      band.diffuseColor = new Color3(0.85, 0.88, 0.92);
      band.emissiveColor = new Color3(0.12, 0.13, 0.14);
      mk('reflBand', 0.475, 0.08, 0.28, 0, 1.24, 0, band);
    }
    const head = mk('head', 0.25, 0.27, 0.25, 0, 1.66, 0, mats.skin);
    // face details: eyes, brows, nose so heads do not read as blank blocks
    const eyeMat = new StandardMaterial('eyeMat', s);
    eyeMat.diffuseColor = new Color3(0.06, 0.05, 0.05);
    eyeMat.specularColor = new Color3(0.6, 0.6, 0.6);
    mk('eyeL', 0.045, 0.032, 0.012, 0.06, 1.69, 0.126, eyeMat);
    mk('eyeR', 0.045, 0.032, 0.012, -0.06, 1.69, 0.126, eyeMat);
    mk('browL', 0.06, 0.016, 0.014, 0.06, 1.722, 0.127, mats.hair);
    mk('browR', 0.06, 0.016, 0.014, -0.06, 1.722, 0.127, mats.hair);
    mk('nose', 0.04, 0.07, 0.045, 0, 1.645, 0.142, mats.skin);
    mk('mouth', 0.075, 0.016, 0.012, 0, 1.585, 0.127, eyeMat);

    // hair / headwear
    let hairMesh: Mesh;
    if (look.hairStyle === 'bald') {
      hairMesh = mk('hair', 0.26, 0.02, 0.26, 0, 1.792, -0.005, mats.skin);
    } else if (look.hairStyle === 'cap') {
      hairMesh = mk('cap', 0.275, 0.12, 0.275, 0, 1.8, -0.005, mats.cap);
      mk('visor', 0.25, 0.028, 0.14, 0, 1.755, 0.19, mats.cap, hairMesh);
      mk('badge', 0.07, 0.045, 0.015, 0, 1.81, 0.142, this.stripeMat, hairMesh);
    } else if (look.hairStyle === 'long') {
      hairMesh = mk('hair', 0.275, 0.12, 0.275, 0, 1.81, -0.01, mats.hair);
      mk('hairBack', 0.285, 0.42, 0.1, 0, 1.62, -0.14, mats.hair, hairMesh);
      mk('hairSideL', 0.045, 0.3, 0.2, 0.14, 1.68, -0.03, mats.hair, hairMesh);
      mk('hairSideR', 0.045, 0.3, 0.2, -0.14, 1.68, -0.03, mats.hair, hairMesh);
    } else if (look.hairStyle === 'bun') {
      hairMesh = mk('hair', 0.275, 0.11, 0.275, 0, 1.81, -0.01, mats.hair);
      const bun = MeshBuilder.CreateSphere('bun', { diameter: 0.14, segments: 6 }, s);
      bun.position.set(0, 1.9, -0.11);
      bun.material = mats.hair;
      bun.parent = hairMesh;
      bun.isPickable = false;
    } else if (look.hairStyle === 'mohawk') {
      hairMesh = mk('hair', 0.09, 0.16, 0.27, 0, 1.86, -0.01, mats.hair);
      mk('fringe', 0.27, 0.05, 0.05, 0, 1.745, 0.12, mats.hair, hairMesh);
    } else {
      hairMesh = mk('hair', 0.27, 0.11, 0.27, 0, 1.8, -0.01, mats.hair);
      mk('fringe', 0.27, 0.075, 0.06, 0, 1.745, 0.115, mats.hair, hairMesh);
      mk('sideburnL', 0.03, 0.1, 0.1, 0.132, 1.7, 0.03, mats.hair, hairMesh);
      mk('sideburnR', 0.03, 0.1, 0.1, -0.132, 1.7, 0.03, mats.hair, hairMesh);
    }

    const legacy = (name: string, x: number, y: number, mat: StandardMaterial, tipMat: StandardMaterial, h: number, w: number, d: number) => {
      const pivot = new TransformNode(name + 'P', s);
      pivot.parent = root;
      pivot.position.set(x, y, 0);
      const a = MeshBuilder.CreateBox(name + 'A', { width: w, height: h, depth: d }, s);
      a.position.set(0, -h / 2, 0);
      a.material = mat;
      const b = MeshBuilder.CreateBox(name + 'B', { width: w * 0.82, height: 0.12, depth: d * (h > 0.8 ? 1.45 : 0.95) }, s);
      b.position.set(0, -(h + 0.045), h > 0.8 ? 0.045 : 0);
      b.material = tipMat;
      const merged = Mesh.MergeMeshes([a, b], true, true, undefined, false, true)!;
      merged.parent = pivot;
      merged.isPickable = false;
      if (shadow) shadow.addShadowCaster(merged, false);
      return pivot;
    };
    const armP = legacy('armP', 0.31, 1.45, sleeveMat, look.build === 'tank' ? mats.skin : mats.skin, 0.64, 0.155, 0.17);
    const armN = legacy('armN', -0.31, 1.45, sleeveMat, mats.skin, 0.64, 0.155, 0.17);
    // cuff layer on long sleeves
    if (look.build !== 'tank') {
      const cuffMat = look.build === 'jacket' || look.build === 'suit' ? mats.pants : mats.shoe;
      for (const arm of [armP, armN]) {
        const cuff = MeshBuilder.CreateBox('cuff', { width: 0.17, height: 0.07, depth: 0.185 }, s);
        cuff.position.set(0, -0.56, 0);
        cuff.material = cuffMat;
        cuff.parent = arm;
        cuff.isPickable = false;
      }
    }
    const legP = legacy('legP', 0.12, 0.92, look.shorts ? mats.skin : mats.pants, mats.shoe, 0.9, 0.19, 0.21);
    const legN = legacy('legN', -0.12, 0.92, look.shorts ? mats.skin : mats.pants, mats.shoe, 0.9, 0.19, 0.21);
    if (look.shorts) {
      // short trouser leg layer over the upper thigh
      for (const leg of [legP, legN]) {
        const shortLeg = MeshBuilder.CreateBox('shortLeg', { width: 0.2, height: 0.34, depth: 0.225 }, s);
        shortLeg.position.set(0, -0.16, 0);
        shortLeg.material = mats.pants;
        shortLeg.parent = leg;
        shortLeg.isPickable = false;
      }
    }
    // hand-held weapon (shown when the person is armed and aiming)
    const gun = MeshBuilder.CreateBox('handGun', { width: 0.055, height: 0.08, depth: 0.3 }, s);
    gun.position.set(0.02, -0.69, 0.11);
    gun.rotation.x = Math.PI / 2;
    gun.material = this.gunMat;
    gun.parent = armP;
    gun.isPickable = false;
    gun.setEnabled(false);

    return { root, torso, head, hair: hairMesh, armP, armN, legP, legN, gun, look };
  }

  setGun(h: Human, visible: boolean) {
    h.gun.setEnabled(visible);
  }

  pose(h: Human, phase: number, amount: number, run = false) {
    const sw = Math.sin(phase);
    const cw = Math.cos(phase);
    const legAmp = run ? 0.95 : 0.72;
    const armAmp = run ? 0.85 : 0.58;
    h.legP.rotation.x = sw * legAmp * amount;
    h.legN.rotation.x = -sw * legAmp * amount;
    // slight outward swing gives the walk a more natural silhouette
    h.legP.rotation.z = 0.03;
    h.legN.rotation.z = -0.03;
    h.armP.rotation.x = -sw * armAmp * amount + (run ? -0.35 : 0);
    h.armN.rotation.x = sw * armAmp * amount + (run ? -0.35 : 0);
    h.armP.rotation.z = -0.06 - (run ? 0.08 : 0);
    h.armN.rotation.z = 0.06 + (run ? 0.08 : 0);
    const bob = Math.abs(cw) * (run ? 0.05 : 0.03) * amount;
    h.torso.position.y = 1.2 + bob;
    h.head.position.y = 1.66 + bob;
    h.hair.position.y = (1.8 + bob) * 1 + (h.look.hairStyle === 'bald' ? -0.008 : 0.0);
    h.torso.rotation.x = run ? 0.1 * amount : 0.03 * amount;
    h.torso.rotation.z = sw * 0.04 * amount;
  }

  /** Arms forward, holding the weapon. `armed` shows the pistol in the hand. */
  poseAim(h: Human, aim: boolean, armed = true) {
    if (aim) {
      h.armP.rotation.x = -Math.PI / 2 - 0.08;
      h.armN.rotation.x = -Math.PI / 2 + 0.22;
      h.armN.rotation.z = 0.42;
      h.armP.rotation.z = 0.08;
      h.legP.rotation.x = 0.12;
      h.legN.rotation.x = -0.14;
      h.legP.rotation.z = 0.04;
      h.legN.rotation.z = -0.04;
      h.torso.rotation.x = 0.05;
      h.torso.rotation.z = 0;
      h.torso.position.y = 1.2;
      h.head.position.y = 1.66;
      h.hair.position.y = 1.8;
      h.gun.setEnabled(armed);
    } else {
      h.gun.setEnabled(false);
    }
  }

  /** Both arms raised to guard / punch pose. */
  poseFight(h: Human, t: number) {
    const punch = Math.sin(t * 14) * 0.5 + 0.5;
    h.armP.rotation.x = -1.5 - punch * 1.1;
    h.armN.rotation.x = -1.3;
    h.armP.rotation.z = 0.25;
    h.armN.rotation.z = -0.25;
    h.legP.rotation.x = 0.3;
    h.legN.rotation.x = -0.3;
    h.torso.rotation.x = 0.12;
    h.torso.rotation.z = 0;
    h.gun.setEnabled(false);
  }

  /** A short punch swing from the player. */
  posePunch(h: Human, t: number) {
    // t: 0..1 over the swing
    const ext = Math.sin(Math.PI * clamp(t, 0, 1));
    h.armP.rotation.x = -1.2 - ext * 0.9;
    h.armP.rotation.z = 0.12;
    h.armN.rotation.x = -0.9;
    h.armN.rotation.z = -0.2;
    h.torso.rotation.z = -ext * 0.16;
    h.torso.rotation.x = 0.06;
    h.gun.setEnabled(false);
  }
}

export function randomHumanStyle(rng: Rng): HumanLook {
  return rng.pick(LOOKS);
}

/* ------------------------------------------------------------------ */
/* Player on foot                                                      */
/* ------------------------------------------------------------------ */

export interface MoveInput {
  mx: number; // strafe, -1 left .. +1 right (camera relative)
  mz: number; // forward, -1 back .. +1 forward
  sprint: boolean;
  jump: boolean;
  crouch?: boolean;
  aim?: boolean;
  armed?: boolean;
}

export class Player {
  human: Human;
  x = 10.4;
  z = 10.4;
  y = 0.14;
  vy = 0;
  yaw = Math.PI * 0.75;
  vx = 0;
  vz = 0;
  onGround = true;
  phase = 0;
  moveAmt = 0;
  inCar = false;
  lastHurt = -10;
  crouched = false;
  private punchT = -1;

  constructor(scene: Scene, factory: HumanFactory) {
    this.human = factory.create(LOOKS[0]);
    // a bright glowing shoulder stripe so the player reads well at night
    const stripe = MeshBuilder.CreateBox('jacketStripe', { width: 0.47, height: 0.06, depth: 0.29 }, scene);
    stripe.parent = this.human.root;
    stripe.position.set(0, 1.36, 0);
    const m = new StandardMaterial('jacketStripe', scene);
    m.diffuseColor = new Color3(0.9, 0.95, 1);
    m.emissiveColor = new Color3(0.25, 0.45, 0.55);
    stripe.material = m;
    stripe.isPickable = false;
  }

  /** Start a punch swing animation. */
  punch() {
    this.punchT = 0;
  }

  place(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.y = 0.14;
    this.vy = 0;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.onGround = true;
    this.inCar = false;
    this.crouched = false;
    this.punchT = -1;
    this.human.root.setEnabled(true);
    this.human.root.scaling.set(1, 1, 1);
    this.sync();
  }

  setInCar(v: boolean) {
    this.inCar = v;
    this.human.root.setEnabled(!v);
    if (v) {
      this.vx = 0;
      this.vz = 0;
      this.crouched = false;
      this.human.root.scaling.set(1, 1, 1);
    }
  }

  sync() {
    this.human.root.position.set(this.x, this.y, this.z);
    this.human.root.rotation.y = this.yaw;
    this.human.root.rotation.x = 0;
  }

  update(dt: number, inp: MoveInput, camYaw: number, world: World, cars: Car[], factory: HumanFactory) {
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw);
    const rz = -Math.sin(camYaw);
    let wx = fx * inp.mz + rx * inp.mx;
    let wz = fz * inp.mz + rz * inp.mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.01) {
      wx /= wl;
      wz /= wl;
    }
    this.crouched = !!inp.crouch && this.onGround;
    const crouchMul = this.crouched ? 0.55 : 1;
    const targetSpeed = wl > 0.01 ? (inp.sprint && !this.crouched ? 7.4 : 4.4) * crouchMul : 0;
    const k = 1 - Math.exp(-(wl > 0.01 ? 13 : 16) * dt);
    this.vx += (wx * targetSpeed - this.vx) * k;
    this.vz += (wz * targetSpeed - this.vz) * k;

    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    // buildings and world edge
    const col = world.collideCircle(nx, nz, 0.36);
    if (col.hit) {
      nx = col.x;
      nz = col.z;
    }
    // cars (oriented boxes)
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      const dx = nx - c.x;
      const dz = nz - c.z;
      if (Math.abs(dx) > 4.5 || Math.abs(dz) > 4.5) continue;
      const cfx = Math.sin(c.yaw);
      const cfz = Math.cos(c.yaw);
      const crx = Math.cos(c.yaw);
      const crz = -Math.sin(c.yaw);
      const lx = dx * crx + dz * crz;
      const lz = dx * cfx + dz * cfz;
      const hw = c.spec.width / 2 + 0.3;
      const hl = c.spec.length / 2 + 0.3;
      if (Math.abs(lx) < hw && Math.abs(lz) < hl) {
        const px = hw - Math.abs(lx);
        const pz = hl - Math.abs(lz);
        if (px < pz) {
          const s = Math.sign(lx) || 1;
          nx += crx * px * s;
          nz += crz * px * s;
        } else {
          const s = Math.sign(lz) || 1;
          nx += cfx * pz * s;
          nz += cfz * pz * s;
        }
      }
    }
    this.x = nx;
    this.z = nz;
    const speed = Math.hypot(this.vx, this.vz);
    const aiming = !!inp.aim && !this.crouched ? true : !!inp.aim;
    if (aiming && !this.inCar) {
      // face where the camera looks while aiming or punching
      this.yaw = angleLerp(this.yaw, camYaw, 1 - Math.exp(-18 * dt));
    } else if (speed > 0.2) {
      const targetYaw = Math.atan2(this.vx, this.vz);
      this.yaw = angleLerp(this.yaw, targetYaw, 1 - Math.exp(-15 * dt));
    }
    // vertical
    const g = world.groundY(this.x, this.z);
    if (inp.jump && this.onGround) {
      this.vy = 7.4;
      this.onGround = false;
    }
    this.y += this.vy * dt;
    this.vy -= 25 * dt;
    if (this.y <= g) {
      this.y = g;
      this.vy = 0;
      this.onGround = true;
    } else if (this.onGround && this.y < g + 0.2) {
      this.y = g;
      this.vy = 0;
    } else {
      this.onGround = false;
    }
    this.phase += dt * (2.2 + speed * 1.35);
    const amt = clamp(speed / 7.2 + (speed > 0.4 ? 0.22 : 0), 0, 1);
    this.moveAmt += (amt - this.moveAmt) * Math.min(1, 10 * dt);
    this.human.root.scaling.y += ((this.crouched ? 0.78 : 1) - this.human.root.scaling.y) * Math.min(1, 14 * dt);

    if (this.punchT >= 0) {
      this.punchT += dt / 0.28;
      if (this.punchT >= 1) this.punchT = -1;
    }
    if (this.punchT >= 0) {
      factory.posePunch(this.human, this.punchT);
    } else if (inp.aim && inp.armed) {
      factory.poseAim(this.human, true, true);
      this.human.legP.rotation.x = 0;
      this.human.legN.rotation.x = 0;
      this.human.legP.rotation.z = 0.04;
      this.human.legN.rotation.z = -0.04;
    } else {
      factory.poseAim(this.human, false, false);
      factory.pose(this.human, this.phase, this.moveAmt, speed > 5.5);
      // keep the gun hidden unless aiming
      this.human.gun.setEnabled(false);
    }
    this.sync();
  }
}

/* ------------------------------------------------------------------ */
/* Pedestrians                                                         */
/* ------------------------------------------------------------------ */

export type PedState = 'walk' | 'idle' | 'flee' | 'down' | 'fight' | 'aim';
export type PedFaction = 'civilian' | 'cop' | 'thug';

export interface Ped {
  id: number;
  human: Human;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: PedState;
  timer: number;
  corner: number;
  target: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  fleeX: number;
  fleeZ: number;
  agg: PhysicsAggregate | null;
  downVx: number;
  downVz: number;
  fallSpin: number;
  active: boolean;
  // combat
  faction: PedFaction;
  look: HumanLook;
  health: number;
  maxHealth: number;
  dead: boolean;
  wounded: boolean;
  armed: boolean;
  hostile: boolean;
  provoked: number;
  gunCd: number;
  meleeCd: number;
  shootT: number;
  strafeDir: number;
  cash: number;
  dynamic: boolean;
  lastHit: number;
}

export interface PedDirector {
  px: number;
  pz: number;
  wanted: number;
  /** Called when an armed cop fires at the player. */
  onCopShoot: (ped: Ped) => void;
  /** Called when a hostile ped lands a melee hit on the player. */
  onPedPunch: (ped: Ped, dmg: number) => void;
  onCopArrived?: (ped: Ped) => void;
}

function cornerPos(bx: number, bz: number, c: number): [number, number] {
  const x0 = bx * P - HALF;
  const z0 = bz * P - HALF;
  const a = x0 + ROAD_HALF + 2;
  const b = x0 + P - ROAD_HALF - 2;
  const a2 = z0 + ROAD_HALF + 2;
  const b2 = z0 + P - ROAD_HALF - 2;
  switch (c & 3) {
    case 0:
      return [a, a2];
    case 1:
      return [b, a2];
    case 2:
      return [b, b2];
    default:
      return [a, b2];
  }
}

export class PedSystem {
  peds: Ped[] = [];
  private rng: Rng;
  private physics: Physics;
  private factory: HumanFactory;
  private scene: Scene;
  private world: World;
  private nextId = 1000;

  constructor(scene: Scene, factory: HumanFactory, physics: Physics, world: World, count: number) {
    this.scene = scene;
    this.factory = factory;
    this.physics = physics;
    this.world = world;
    this.rng = makeRng(880022);
    for (let i = 0; i < count; i++) {
      const look = randomHumanStyle(this.rng);
      const human = factory.create(look);
      const ped = this.makePed(i, human, look, 'civilian', false);
      this.peds.push(ped);
      this.placeOnRing(ped, 0, 0, 20, 150);
    }
  }

  private makePed(id: number, human: Human, look: HumanLook, faction: PedFaction, armed: boolean): Ped {
    return {
      id,
      human,
      x: 0,
      y: 0.14,
      z: 0,
      yaw: 0,
      state: 'walk',
      timer: 0,
      corner: 0,
      target: 1,
      dir: 1,
      speed: this.rng.range(1.15, 1.9),
      phase: this.rng.range(0, 6),
      fleeX: 0,
      fleeZ: 0,
      agg: null,
      downVx: 0,
      downVz: 0,
      fallSpin: 0,
      active: true,
      faction,
      look,
      health: faction === 'civilian' ? 60 : faction === 'cop' ? 90 : 75,
      maxHealth: faction === 'civilian' ? 60 : faction === 'cop' ? 90 : 75,
      dead: false,
      wounded: false,
      armed,
      hostile: faction !== 'civilian',
      provoked: 0,
      gunCd: this.rng.range(0.4, 1.2),
      meleeCd: 0,
      shootT: 0,
      strafeDir: this.rng.chance(0.5) ? 1 : -1,
      cash: Math.round(this.rng.range(8, 55)),
      dynamic: faction !== 'civilian',
      lastHit: -10,
    };
  }

  /** Spawn a hostile cop or thug on foot near (x, z). */
  spawnHostile(faction: 'cop' | 'thug', x: number, z: number, armed: boolean, hostile = true): Ped {
    const look = faction === 'cop' ? (this.rng.chance(0.5) ? COP_LOOK : COP_LOOK_B) : THUG_LOOK;
    const human = this.factory.create(look);
    const ped = this.makePed(this.nextId++, human, look, faction, armed);
    ped.x = x;
    ped.z = z;
    ped.y = this.world.groundY(x, z);
    ped.state = 'walk';
    ped.hostile = hostile;
    ped.speed = faction === 'cop' ? 4.6 : 4.2;
    ped.human.root.position.set(x, ped.y, z);
    ped.human.root.rotation.y = 0;
    ped.human.root.setEnabled(true);
    this.peds.push(ped);
    return ped;
  }

  removePed(ped: Ped) {
    const idx = this.peds.indexOf(ped);
    if (idx >= 0) this.peds.splice(idx, 1);
    if (ped.agg) {
      this.physics.disposeAgg(ped.agg);
      ped.agg = null;
    }
    ped.active = false;
    ped.human.root.dispose(false, true);
  }

  private placeOnRing(ped: Ped, px: number, pz: number, minD: number, maxD: number) {
    for (let tries = 0; tries < 30; tries++) {
      const bx = this.rng.int(0, N - 1);
      const bz = this.rng.int(0, N - 1);
      const midX = bx * P - HALF + P / 2;
      const midZ = bz * P - HALF + P / 2;
      const d = Math.hypot(midX - px, midZ - pz);
      if (d < minD || d > maxD) continue;
      const c = this.rng.int(0, 3);
      const dir: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
      const target = (c + dir + 4) % 4;
      const [ax, az] = cornerPos(bx, bz, c);
      const [bx2, bz2] = cornerPos(bx, bz, target);
      const t = this.rng.next();
      ped.x = ax + (bx2 - ax) * t;
      ped.z = az + (bz2 - az) * t;
      ped.y = 0.14;
      ped.corner = c;
      ped.target = target;
      ped.dir = dir;
      ped.state = 'walk';
      ped.timer = 0;
      ped.yaw = Math.atan2(bx2 - ax, bz2 - az);
      ped.speed = this.rng.range(1.15, 1.9);
      ped.phase = this.rng.range(0, 6);
      if (ped.agg) {
        this.physics.disposeAgg(ped.agg);
        ped.agg = null;
      }
      ped.human.root.rotationQuaternion = null;
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.setEnabled(true);
      return;
    }
    const [ax, az] = cornerPos(3, 3, 0);
    ped.x = ax + 8;
    ped.z = az;
    ped.state = 'walk';
  }

  /** Knock a pedestrian down. vx/vz = hit velocity of the car or bullet. */
  knockdown(ped: Ped, vx: number, vz: number) {
    if (ped.state === 'down' || !ped.active) return;
    ped.state = 'down';
    ped.timer = 0;
    ped.fallSpin = 0;
    ped.human.gun.setEnabled(false);
    ped.downVx = vx * 0.85;
    ped.downVz = vz * 0.85;
    if (this.physics.ready) {
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.position.set(ped.x, Math.max(0.2, ped.y) + 0.88, ped.z);
      const agg = this.physics.addBox(this.scene, ped.human.root, 55, PhysicsShapeType.BOX, 0.6, 0.05);
      if (agg) {
        ped.agg = agg;
        this.physics.impulse(agg, ped.downVx * 55, 55 * 2.6, ped.downVz * 55, 0, 0.3, 0);
        this.physics.angularImpulse(agg, ped.downVz * 22, (Math.random() - 0.5) * 20, -ped.downVx * 22);
        return;
      }
    }
    // fallback: simple scripted tumble (no physics engine)
    ped.fallSpin = 0;
  }

  /**
   * Apply weapon damage. Returns true when this hit killed the ped.
   * dirX/dirZ is the bullet direction (used for the knock-down push).
   */
  damage(ped: Ped, dmg: number, dirX: number, dirZ: number, knock = 1, now = 0): boolean {
    if (!ped.active || ped.dead) return false;
    ped.health -= dmg;
    ped.lastHit = now;
    if (ped.faction === 'civilian') {
      // civilians nearby panic when someone gets shot
      this.panic(ped.x, ped.z, 26, 0, 0);
      if (this.rng.chance(0.22) && ped.health > 0 && !ped.provoked) {
        ped.provoked = 6;
        ped.state = 'fight';
        ped.timer = 6;
      }
    }
    if (ped.health <= 0) {
      ped.health = 0;
      ped.dead = true;
      ped.hostile = false;
      this.knockdown(ped, dirX * 5.5 * knock, dirZ * 5.5 * knock);
      return true;
    }
    // wounded: limp and run away (or keep fighting if hostile)
    if (ped.health < ped.maxHealth * 0.45) ped.wounded = true;
    if (ped.faction === 'civilian' && ped.provoked <= 0) {
      this.scare(ped, ped.x - dirX * 4, ped.z - dirZ * 4);
      ped.speed = 2.4;
    }
    return false;
  }

  /** Make every calm pedestrian near (x, z) run away. */
  panic(x: number, z: number, radius: number, _vx = 0, _vz = 0) {
    for (const ped of this.peds) {
      if (!ped.active || ped.faction !== 'civilian' || ped.state === 'down') continue;
      const d = Math.hypot(ped.x - x, ped.z - z);
      if (d > radius) continue;
      if (ped.provoked > 0) continue;
      this.scare(ped, x, z);
    }
  }

  scare(ped: Ped, fromX: number, fromZ: number) {
    if (ped.state === 'walk' || ped.state === 'idle' || ped.state === 'aim') {
      const dx = ped.x - fromX;
      const dz = ped.z - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      ped.state = 'flee';
      ped.timer = 3.2 + Math.random() * 2.5;
      ped.fleeX = dx / d;
      ped.fleeZ = dz / d;
      ped.speed = 2.4 + Math.random() * 1.2;
    } else if (ped.state === 'flee') {
      ped.timer = Math.max(ped.timer, 2.5);
    }
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    carSpeedNear: { x: number; z: number; vx: number; vz: number; speed: number } | null,
    director: PedDirector | null = null,
    now = 0,
  ) {
    const rng = this.rng;
    for (const ped of [...this.peds]) {
      if (!ped.active) continue;
      if (ped.faction !== 'civilian') {
        this.updateHostile(ped, dt, director, now);
        continue;
      }
      if (ped.state === 'down') {
        ped.timer += dt;
        if (ped.agg) {
          // the physics body drives the knocked-down person
        } else {
          ped.fallSpin = Math.min(1, ped.fallSpin + dt * 4);
          ped.human.root.rotation.x = (-Math.PI / 2) * ped.fallSpin;
          ped.x += ped.downVx * dt;
          ped.z += ped.downVz * dt;
          ped.downVx *= Math.exp(-3 * dt);
          ped.downVz *= Math.exp(-3 * dt);
          ped.human.root.position.set(ped.x, 0.2 + 0.25 * ped.fallSpin, ped.z);
        }
        if (ped.timer > (ped.dead ? 7 : 4.5)) {
          const [lx, lz] = [ped.x, ped.z];
          if (ped.agg) {
            this.physics.disposeAgg(ped.agg);
            ped.agg = null;
          }
          ped.human.root.rotationQuaternion = null;
          ped.human.root.rotation.set(0, 0, 0);
          ped.human.root.position.set(0, -50, 0);
          ped.dead = false;
          ped.health = ped.maxHealth;
          ped.wounded = false;
          ped.provoked = 0;
          this.placeOnRing(ped, playerX, playerZ, 45, 160);
          void lx;
          void lz;
        }
        continue;
      }
      if (ped.provoked > 0 && ped.state !== 'flee') {
        // angry civilian squares up and swings at the player
        ped.provoked -= dt;
        ped.meleeCd -= dt;
        const dx = playerX - ped.x;
        const dz = playerZ - ped.z;
        const d = Math.hypot(dx, dz);
        ped.yaw = Math.atan2(dx, dz);
        if (d > 1.7) {
          const sp = 4.2 * (ped.wounded ? 0.6 : 1);
          const nx = ped.x + (dx / d) * sp * dt;
          const nz = ped.z + (dz / d) * sp * dt;
          const col = this.world.collideCircle(nx, nz, 0.36);
          ped.x = col.x;
          ped.z = col.z;
          ped.phase += dt * 12;
          this.factory.pose(ped.human, ped.phase, 1, true);
        } else if (ped.meleeCd <= 0) {
          ped.meleeCd = 1.1;
          director?.onPedPunch(ped, 6);
        }
        this.factory.poseFight(ped.human, ped.phase);
        ped.phase += dt * 2;
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (ped.provoked <= 0) {
          this.scare(ped, playerX, playerZ);
        }
        continue;
      }
      if (ped.state === 'flee') {
        ped.timer -= dt;
        const fleeSpeed = ped.wounded ? 2.6 : 4.9;
        let nx = ped.x + ped.fleeX * fleeSpeed * dt;
        let nz = ped.z + ped.fleeZ * fleeSpeed * dt;
        const col = this.world.collideCircle(nx, nz, 0.36);
        if (col.hit) {
          // slide along the wall
          nx = col.x;
          nz = col.z;
          ped.fleeX += -col.nz * 0.02;
          ped.fleeZ += col.nx * 0.02;
          const l = Math.hypot(ped.fleeX, ped.fleeZ) || 1;
          ped.fleeX /= l;
          ped.fleeZ /= l;
        }
        ped.x = nx;
        ped.z = nz;
        ped.y = this.world.groundY(ped.x, ped.z);
        ped.yaw = Math.atan2(ped.fleeX, ped.fleeZ);
        ped.phase += dt * (ped.wounded ? 8 : 13);
        this.factory.pose(ped.human, ped.phase, ped.wounded ? 0.55 : 1, !ped.wounded);
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (ped.timer <= 0) {
          ped.wounded = false;
          ped.health = ped.maxHealth;
          this.placeOnRing(ped, playerX, playerZ, 25, 120);
        }
        // scared again by a fast car
        if (carSpeedNear && carSpeedNear.speed > 9) {
          const d = Math.hypot(ped.x - carSpeedNear.x, ped.z - carSpeedNear.z);
          if (d < 11) {
            ped.fleeX = (ped.x - carSpeedNear.x) / (d || 1);
            ped.fleeZ = (ped.z - carSpeedNear.z) / (d || 1);
          }
        }
        continue;
      }
      // walking the sidewalk ring
      if (ped.state === 'idle') {
        ped.timer -= dt;
        this.factory.pose(ped.human, ped.phase, 0.05);
        if (ped.timer <= 0) {
          ped.state = 'walk';
          ped.corner = ped.target;
          ped.target = (ped.corner + ped.dir + 4) % 4;
        }
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        continue;
      }
      // find the block from the ped's position
      const bx = clamp(Math.floor((ped.x + HALF) / P), 0, N - 1);
      const bz = clamp(Math.floor((ped.z + HALF) / P), 0, N - 1);
      const [tx, tz] = cornerPos(bx, bz, ped.target);
      const dx = tx - ped.x;
      const dz = tz - ped.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        ped.x = tx;
        ped.z = tz;
        ped.corner = ped.target;
        if (rng.chance(0.16)) {
          ped.state = 'idle';
          ped.timer = rng.range(1.2, 3.5);
          continue;
        }
        if (rng.chance(0.12)) ped.dir = ped.dir === 1 ? -1 : 1;
        ped.target = (ped.corner + ped.dir + 4) % 4;
        const [nx, nz] = cornerPos(bx, bz, ped.target);
        ped.yaw = Math.atan2(nx - ped.x, nz - ped.z);
      } else {
        const step = Math.min(d, ped.speed * dt);
        ped.x += (dx / d) * step;
        ped.z += (dz / d) * step;
        ped.yaw = angleLerp(ped.yaw, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
      }
      ped.y = this.world.groundY(ped.x, ped.z);
      ped.phase += dt * (2.4 + ped.speed * 2.4);
      this.factory.pose(ped.human, ped.phase, 0.8);
      ped.human.root.position.set(ped.x, ped.y, ped.z);
      ped.human.root.rotation.y = ped.yaw;
      // recycle far away peds
      const pd = Math.hypot(ped.x - playerX, ped.z - playerZ);
      if (pd > 230) this.placeOnRing(ped, playerX, playerZ, 55, 160);
      else if (pd < 5 && carSpeedNear && carSpeedNear.speed > 8) {
        this.scare(ped, carSpeedNear.x, carSpeedNear.z);
      }
    }
  }

  /** Cops on foot and thugs: chase the player, shoot or punch. */
  private updateHostile(ped: Ped, dt: number, director: PedDirector | null, now: number) {
    if (ped.state === 'down') {
      ped.timer += dt;
      if (ped.agg) {
        // physics drives the body
      } else {
        ped.fallSpin = Math.min(1, ped.fallSpin + dt * 4);
        ped.human.root.rotation.x = (-Math.PI / 2) * ped.fallSpin;
        ped.x += ped.downVx * dt;
        ped.z += ped.downVz * dt;
        ped.downVx *= Math.exp(-3 * dt);
        ped.downVz *= Math.exp(-3 * dt);
        ped.human.root.position.set(ped.x, 0.2 + 0.25 * ped.fallSpin, ped.z);
      }
      if (ped.timer > 14) this.removePed(ped);
      return;
    }
    // a calm thug (for example the marked hit target) just waits on the spot
    if (ped.faction === 'thug' && !ped.hostile) {
      ped.phase += dt * 1.6;
      ped.yaw += Math.sin(ped.phase * 0.6) * dt * 0.8;
      this.factory.pose(ped.human, ped.phase, 0.12);
      ped.human.root.position.set(ped.x, ped.y, ped.z);
      ped.human.root.rotation.y = ped.yaw;
      return;
    }
    const px = director?.px ?? ped.x;
    const pz = director?.pz ?? ped.z;
    const dx = px - ped.x;
    const dz = pz - ped.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const wantWanted = director?.wanted ?? 0;
    const canShoot = ped.armed && ped.faction === 'cop' && wantWanted >= 3;
    const wantYaw = Math.atan2(dx, dz);
    ped.yaw = angleLerp(ped.yaw, wantYaw, 1 - Math.exp(-10 * dt));
    ped.meleeCd -= dt;
    ped.gunCd -= dt;

    // cops back off when the player is clean; thugs always fight
    if (ped.faction === 'cop' && wantWanted === 0) {
      this.scare(ped, px, pz);
      ped.human.root.position.set(ped.x, ped.y, ped.z);
      ped.human.root.rotation.y = ped.yaw;
      return;
    }

    const shouldHold = canShoot && dist < 26 && dist > 5 && ped.hostile;
    if (shouldHold) {
      // stand, take aim and fire
      ped.state = 'aim';
      // side-step a bit so they are not static targets
      const sx = (-dz / dist) * ped.strafeDir;
      const sz = (dx / dist) * ped.strafeDir;
      const nx = ped.x + sx * 1.5 * dt;
      const nz = ped.z + sz * 1.5 * dt;
      const col = this.world.collideCircle(nx, nz, 0.36);
      ped.x = col.x;
      ped.z = col.z;
      if (Math.random() < dt * 0.4) ped.strafeDir *= -1;
      this.factory.poseAim(ped.human, true, true);
      ped.human.legP.rotation.x = 0;
      ped.human.legN.rotation.x = 0;
      if (ped.gunCd <= 0 && director) {
        ped.gunCd = 0.75 + Math.random() * 0.8;
        ped.shootT = 0.18;
        director.onCopShoot(ped);
      }
    } else {
      // chase and hit
      const chase = dist > 1.7;
      if (chase) {
        const sp = ped.speed * (ped.wounded ? 0.65 : 1);
        const nx = ped.x + (dx / dist) * sp * dt;
        const nz = ped.z + (dz / dist) * sp * dt;
        const col = this.world.collideCircle(nx, nz, 0.36);
        ped.x = col.x;
        ped.z = col.z;
        ped.phase += dt * 13;
        this.factory.pose(ped.human, ped.phase, 1, true);
      } else {
        this.factory.poseFight(ped.human, ped.phase);
        ped.phase += dt * 2;
        if (ped.meleeCd <= 0 && ped.hostile) {
          ped.meleeCd = 1.0;
          if (director) director.onPedPunch(ped, ped.faction === 'cop' ? 8 : 7);
        }
      }
      ped.state = 'walk';
      if (ped.armed && ped.faction === 'cop') {
        this.factory.poseAim(ped.human, false, false);
      }
    }
    ped.y = this.world.groundY(ped.x, ped.z);
    ped.human.root.position.set(ped.x, ped.y, ped.z);
    ped.human.root.rotation.y = ped.yaw;
    ped.lastHit = ped.lastHit || now;
    void wrapAngle;
  }
}
