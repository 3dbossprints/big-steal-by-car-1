import * as THREE from 'three';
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
import { chainPointAt, graphNeighbours, nearestRoad, randomRoadSpot, roadChains } from './londonGeo';
import type { Car } from './car';
import type { Physics } from './physics';
import { makeRng, type Rng } from './rng';
import { createModelHuman, poseModelHuman, poseAimModelHuman, posePunchModelHuman, poseFightModelHuman, applyFlinchModelHuman } from './humanModels';
import {
  LOOKS,
  createFabricTexture,
  createFaceTexture,
  createHairTexture,
  createPantsTexture,
  createSkinTexture,
  type HumanLook,
} from './skins';
import type { World } from './world';
import type { NavGrid } from './nav';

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
  elbowP: TransformNode;
  elbowN: TransformNode;
  legP: TransformNode;
  legN: TransformNode;
  kneeP: TransformNode;
  kneeN: TransformNode;
  footP: TransformNode;
  footN: TransformNode;
  face: Mesh;
  gun: Mesh;
  look: HumanLook;
}

/** Body landmarks (metres, root at the feet, facing +Z). */
const TORSO_Y = 1.02; // waist origin of the torso node
const HIP_Y = 0.94;
const KNEE_Y = 0.42;
const ELBOW_Y = 0.27;

function xform(
  geo: THREE.BufferGeometry,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  return geo;
}

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const src of geos) {
    const g = src.index ? src.toNonIndexed() : src;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i));
      else nor.push(0, 1, 0);
      if (u) uv.push(u.getX(i), u.getY(i));
      else uv.push(0, 0);
    }
    if (g !== src) g.dispose();
    src.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** Tapered limb hanging down from the node origin, optional ball joint at the bottom. */
function limbGeo(rTop: number, rBot: number, len: number, radial = 8, ballR = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // thetaStart = -PI puts texture u=0.5 on the front (+Z) so logos and lapels face forward
  parts.push(xform(new THREE.CylinderGeometry(rTop, rBot, len, radial, 1, false, -Math.PI, Math.PI * 2), 0, -len / 2, 0));
  if (ballR > 0) parts.push(xform(ballGeo(ballR, radial), 0, -len, 0));
  return mergeGeos(parts);
}

function ballGeo(r: number, radial = 8): THREE.BufferGeometry {
  return new THREE.SphereGeometry(r, radial, Math.max(5, Math.round(radial * 0.65)));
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
  private looks = new Map<
    string,
    { shirt: StandardMaterial; pants: StandardMaterial; skin: StandardMaterial; hair: StandardMaterial; shoe: StandardMaterial; cap: StandardMaterial }
  >();
  private gunMat: StandardMaterial;
  private stripeMat: StandardMaterial;
  private eyeMat: StandardMaterial;
  private bandMat: StandardMaterial;
  private faceMats = new Map<string, StandardMaterial>();
  private faceGeo: THREE.BufferGeometry | null = null;
  private beltMat: StandardMaterial;
  private soleMat: StandardMaterial;
  private seed = 100;
  private variantSeq = 0;

  constructor(private scene: Scene, private shadow: ShadowGenerator | null) {
    this.gunMat = new StandardMaterial('handGunMat', scene);
    this.gunMat.diffuseColor = new Color3(0.07, 0.075, 0.09);
    this.gunMat.specularColor = new Color3(0.5, 0.5, 0.55);
    this.gunMat.specularPower = 80;
    this.stripeMat = new StandardMaterial('stripeMat', scene);
    this.stripeMat.diffuseColor = new Color3(0.9, 0.95, 1);
    this.stripeMat.emissiveColor = new Color3(0.25, 0.45, 0.55);
    this.eyeMat = new StandardMaterial('eyeMat', scene);
    this.eyeMat.diffuseColor = new Color3(0.045, 0.035, 0.035);
    this.eyeMat.specularColor = new Color3(0.85, 0.85, 0.85);
    this.eyeMat.specularPower = 140;
    this.bandMat = new StandardMaterial('reflBandMat', scene);
    this.bandMat.diffuseColor = new Color3(0.85, 0.88, 0.92);
    this.bandMat.emissiveColor = new Color3(0.12, 0.13, 0.14);
    this.beltMat = new StandardMaterial('beltMat', scene);
    this.beltMat.diffuseColor = new Color3(0.05, 0.045, 0.04);
    this.beltMat.specularColor = new Color3(0.3, 0.28, 0.25);
    this.beltMat.specularPower = 50;
    this.soleMat = new StandardMaterial('soleMat', scene);
    this.soleMat.diffuseColor = new Color3(0.035, 0.035, 0.04);
    this.soleMat.specularColor = new Color3(0.08, 0.08, 0.09);
    this.soleMat.specularPower = 20;
  }

  /** Per-person traits derived from the look key and variant number. */
  private traits(look: HumanLook, variant: number) {
    let h = 2166136261;
    for (let i = 0; i < look.key.length; i++) h = Math.imul(h ^ look.key.charCodeAt(i), 16777619);
    const t = makeRng((h ^ (variant * 2654435761)) >>> 0);
    return {
      seed: Math.floor(t.next() * 9000) + variant * 13,
      height: 0.94 + t.next() * 0.12,
      width: 0.93 + t.next() * 0.14,
      headW: 0.93 + t.next() * 0.13,
      headH: 0.95 + t.next() * 0.1,
      jaw: 0.9 + t.next() * 0.18,
    };
  }

  private faceMat(look: HumanLook, variant: number, seed: number): StandardMaterial {
    const key = look.key + ':' + variant;
    let m = this.faceMats.get(key);
    if (!m) {
      m = new StandardMaterial('face_' + key, this.scene);
      m.diffuseTexture = createFaceTexture(this.scene, look, seed, variant);
      m.diffuseColor = new Color3(1, 1, 1);
      m.emissiveColor = new Color3(0.02, 0.018, 0.016);
      m.specularColor = new Color3(0.16, 0.14, 0.13);
      m.specularPower = 28;
      this.faceMats.set(key, m);
    }
    return m;
  }

  private matsFor(look: HumanLook) {
    let m = this.looks.get(look.key);
    if (m) return m;
    const s = this.seed++;
    const shoe = new StandardMaterial('shoe_' + look.key, this.scene);
    shoe.diffuseColor = new Color3(0.055, 0.055, 0.065);
    shoe.specularColor = new Color3(0.18, 0.18, 0.2);
    shoe.specularPower = 40;
    const cap = new StandardMaterial('cap_' + look.key, this.scene);
    cap.diffuseColor = Color3.FromHexString(look.capColor ?? look.hair);
    cap.specularColor = new Color3(0.15, 0.15, 0.18);
    cap.specularPower = 30;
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

  create(look: HumanLook, variant?: number, fixedSize = false): Human {
    const modelHuman = createModelHuman(this, look, variant, fixedSize);
    if (modelHuman) return modelHuman;
    const s = this.scene;
    const shadow = this.shadow;
    const mats = this.matsFor(look);
    const v = variant ?? this.variantSeq++ % 6;
    const tr = this.traits(look, v);
    // invisible collision box (gameplay + ragdoll physics use this mesh)
    const root = MeshBuilder.CreateBox('humanRoot', { width: 0.52, height: 1.76, depth: 0.36 }, s);
    root.isVisible = false;
    root.isPickable = false;
    const add = (name: string, geo: THREE.BufferGeometry, mat: StandardMaterial, parent: TransformNode, cast = true): Mesh => {
      const m = new Mesh(name, s, geo);
      m.parent = parent;
      m.material = mat;
      m.isPickable = false;
      m.receiveShadows = false;
      if (shadow && cast) shadow.addShadowCaster(m, false);
      return m;
    };
    const node = (name: string, parent: TransformNode, x: number, y: number, z = 0): TransformNode => {
      const n = new TransformNode(name, s);
      n.parent = parent;
      n.position.set(x, y, z);
      return n;
    };

    /* ---------------- torso: shaped shirt (lathe profile, wider at the shoulders) ---------------- */
    const prof: [number, number][] = [
      [0.0, 0.0],
      [0.15, 0.0],
      [0.172, 0.03],
      [0.158, 0.12],
      [0.172, 0.22],
      [0.198, 0.34],
      [0.208, 0.42],
      [0.186, 0.47],
      [0.115, 0.51],
      [0.07, 0.54],
      [0.0, 0.55],
    ];
    const torsoParts: THREE.BufferGeometry[] = [];
    const lathe = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y)),
      12,
      -Math.PI,
      Math.PI * 2,
    );
    torsoParts.push(xform(lathe, 0, 0, 0, 0, 0, 0, 1, 1, 0.64));
    // rounded deltoid caps at the shoulders
    torsoParts.push(xform(ballGeo(0.092, 8), 0.198, 0.425, 0, 0, 0, 0, 1, 0.95, 0.9));
    torsoParts.push(xform(ballGeo(0.092, 8), -0.198, 0.425, 0, 0, 0, 0, 1, 0.95, 0.9));
    if (look.build === 'jacket' || look.build === 'suit') {
      // raised collar ridge around the neck
      torsoParts.push(
        xform(new THREE.CylinderGeometry(0.092, 0.118, 0.085, 10, 1, true, -Math.PI, Math.PI * 2), 0, 0.5, -0.008, 0, 0, 0, 1, 1, 0.76),
      );
      // shoulders pad line
      torsoParts.push(xform(new THREE.CylinderGeometry(0.212, 0.206, 0.035, 12, 1, true, -Math.PI, Math.PI * 2), 0, 0.435, 0, 0, 0, 0, 1, 1, 0.645));
    }
    if (look.build === 'hoodie') {
      // hood bunched behind the neck + kangaroo pocket
      torsoParts.push(xform(ballGeo(0.11, 8), 0, 0.485, -0.105, 0, 0, 0, 1.28, 0.9, 0.72));
      torsoParts.push(xform(new THREE.BoxGeometry(0.25, 0.14, 0.05), 0, 0.15, 0.108, -0.08, 0, 0));
    }
    const torso = add('torso', mergeGeos(torsoParts), mats.shirt, root);
    torso.position.set(0, TORSO_Y, 0);

    if (look.build === 'hivis') {
      const band = add(
        'reflBand',
        xform(new THREE.CylinderGeometry(0.2, 0.206, 0.075, 12, 1, true, -Math.PI, Math.PI * 2), 0, 0.28, 0, 0, 0, 0, 1, 1, 0.665),
        this.bandMat,
        torso,
        false,
      );
      void band;
    }

    /* ---------------- pelvis ---------------- */
    const hipsGeo = mergeGeos([
      xform(new THREE.CylinderGeometry(0.16, 0.172, 0.2, 12, 1, false, -Math.PI, Math.PI * 2), 0, 0, 0, 0, 0, 0, 1, 1, 0.66),
      xform(ballGeo(0.105, 8), 0.092, -0.075, 0, 0, 0, 0, 1, 0.95, 0.74),
      xform(ballGeo(0.105, 8), -0.092, -0.075, 0, 0, 0, 0, 1, 0.95, 0.74),
    ]);
    const hips = add('hips', hipsGeo, mats.pants, root, false);
    hips.position.set(0, 0.99, 0);
    // belt with a small buckle
    add(
      'belt',
      mergeGeos([
        xform(new THREE.CylinderGeometry(0.166, 0.17, 0.048, 12, 1, true, -Math.PI, Math.PI * 2), 0, 0.098, 0, 0, 0, 0, 1, 1, 0.68),
        xform(new THREE.BoxGeometry(0.054, 0.04, 0.016), 0, 0.098, 0.098),
      ]),
      this.beltMat,
      hips,
      false,
    );

    /* ---------------- head: skull, jaw, nose, ears, neck (skin) ---------------- */
    const headParts: THREE.BufferGeometry[] = [
      // neck
      xform(new THREE.CylinderGeometry(0.05, 0.062, 0.11, 8, 1, true, -Math.PI, Math.PI * 2), 0, 0.03, -0.006),
      // skull (slightly egg shaped)
      xform(ballGeo(0.105, 12), 0, 0.125, 0.002, 0, 0, 0, 0.88, 1.08, 0.96),
      // jaw / chin
      xform(ballGeo(0.075, 10), 0, 0.07, 0.018, 0, 0, 0, 0.92, 0.8, 0.95),
      // nose
      xform(ballGeo(0.03, 6), 0, 0.108, 0.098, 0, 0, 0, 0.62, 1.25, 0.75),
      // ears
      xform(ballGeo(0.035, 6), 0.092, 0.115, -0.005, 0, 0, 0, 0.35, 0.85, 0.65),
      xform(ballGeo(0.035, 6), -0.092, 0.115, -0.005, 0, 0, 0, 0.35, 0.85, 0.65),
    ];
    const head = add('head', mergeGeos(headParts), mats.skin, torso);
    head.position.set(0, 0.52, 0);
    // head shape varies a little per person (width / height)
    head.scaling.set(tr.headW, tr.headH, 1);

    // face: curved plate carrying a per-person painted face (eyes, brows, nose, lips, stubble)
    if (!this.faceGeo) {
      this.faceGeo = new THREE.SphereGeometry(0.098, 12, 10, Math.PI / 2 - 0.86, 1.72, 1.1, 1.25);
    }
    const face = add('face', this.faceGeo, this.faceMat(look, v, tr.seed), head, false);
    face.position.set(0, 0.118, 0.01);

    /* ---------------- hair / headwear ---------------- */
    const hairParts: THREE.BufferGeometry[] = [];
    const capGeo = (rx: number, y: number, sx: number, sy: number, sz: number) =>
      xform(new THREE.SphereGeometry(0.113, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), 0, y, 0, rx, 0, 0, sx, sy, sz);
    let hairMat: StandardMaterial = mats.hair;
    let hat = false;
    if (look.hairStyle === 'bald') {
      hairMat = mats.skin;
      hairParts.push(capGeo(-0.3, 0.128, 0.885, 1.085, 0.965));
    } else if (look.hairStyle === 'cap') {
      hairMat = mats.cap;
      hat = true;
      hairParts.push(capGeo(-0.06, 0.132, 0.96, 1.06, 1.0));
      // visor: half disc at the front
      hairParts.push(
        xform(new THREE.CylinderGeometry(0.108, 0.108, 0.016, 10, 1, false, -Math.PI / 2, Math.PI), 0, 0.088, 0.062, 0.12, 0, 0, 1.08, 1, 1.12),
      );
      hairParts.push(xform(ballGeo(0.017, 6), 0, 0.255, 0.004));
    } else if (look.hairStyle === 'long') {
      hairParts.push(capGeo(-0.3, 0.128, 0.94, 1.1, 0.99));
      // hair falling behind the shoulders
      hairParts.push(xform(ballGeo(0.1, 8), 0, 0.035, -0.068, 0, 0, 0, 1.02, 1.75, 0.52));
      hairParts.push(xform(ballGeo(0.05, 6), 0.086, 0.05, -0.008, 0, 0, 0, 0.5, 2.2, 0.9));
      hairParts.push(xform(ballGeo(0.05, 6), -0.086, 0.05, -0.008, 0, 0, 0, 0.5, 2.2, 0.9));
    } else if (look.hairStyle === 'bun') {
      hairParts.push(capGeo(-0.3, 0.128, 0.94, 1.1, 0.99));
      hairParts.push(xform(ballGeo(0.056, 8), 0, 0.222, -0.072));
    } else if (look.hairStyle === 'mohawk') {
      hairParts.push(xform(ballGeo(0.075, 8), 0, 0.19, -0.012, 0, 0, 0, 0.42, 1.15, 1.32));
      hairParts.push(xform(new THREE.BoxGeometry(0.1, 0.013, 0.03), 0, 0.165, 0.088, 0.2, 0, 0));
    } else {
      // short
      hairParts.push(capGeo(-0.3, 0.128, 0.93, 1.1, 0.99));
      hairParts.push(xform(ballGeo(0.09, 8), 0, 0.192, 0.058, 0.28, 0, 0, 1.02, 0.36, 0.62));
      hairParts.push(xform(new THREE.BoxGeometry(0.016, 0.062, 0.04), 0.083, 0.105, 0.012));
      hairParts.push(xform(new THREE.BoxGeometry(0.016, 0.062, 0.04), -0.083, 0.105, 0.012));
    }
    const hairMesh = add('hair', mergeGeos(hairParts), hairMat, head, false);
    if (hat) {
      add('badge', xform(new THREE.BoxGeometry(0.06, 0.04, 0.014), 0, 0.158, 0.101), this.stripeMat, hairMesh, false);
    }

    /* ---------------- arms: shoulder ball, tapered upper arm, elbow node, forearm, hand ---------------- */
    const sleeveMat = look.build === 'tank' ? mats.skin : mats.shirt;
    const longSleeve = look.build !== 'tank' && look.build !== 'tee';
    const makeArm = (side: 1 | -1, name: string) => {
      const pivot = node(name + 'P', torso, side * 0.238, 0.42);
      const upper = mergeGeos([
        xform(ballGeo(0.086, 8), 0, 0, 0, 0, 0, 0, 1, 0.96, 0.92),
        limbGeo(0.074, 0.06, ELBOW_Y, 8, 0.061),
      ]);
      add('upperArm', upper, sleeveMat, pivot, false);
      const elbow = node(name + 'E', pivot, 0, -ELBOW_Y);
      const foreParts: THREE.BufferGeometry[] = [limbGeo(0.059, 0.046, 0.25, 8, 0)];
      if (longSleeve) {
        // cuff bulge at the wrist
        foreParts.push(xform(new THREE.CylinderGeometry(0.053, 0.056, 0.055, 8, 1, false, -Math.PI, Math.PI * 2), 0, -0.215, 0));
      }
      add('foreArm', mergeGeos(foreParts), longSleeve ? mats.shirt : mats.skin, elbow, false);
      // hand: palm, thumb and a finger ridge
      const handGeo = mergeGeos([
        xform(ballGeo(0.048, 8), 0, -0.292, 0.006, 0, 0, 0, 0.82, 1.16, 0.95),
        xform(ballGeo(0.019, 6), side * -0.026, -0.296, 0.03, 0, 0, side * 0.6, 0.9, 1.7, 0.9),
        xform(new THREE.BoxGeometry(0.066, 0.036, 0.03), 0, -0.334, 0.01, 0.1, 0, 0),
      ]);
      add('hand', handGeo, mats.skin, elbow, false);
      return { pivot, elbow };
    };
    const armP = makeArm(1, 'armP');
    const armN = makeArm(-1, 'armN');

    // hand-held pistol (slide + grip), parented to the right forearm so it follows the elbow
    const gun = add(
      'handGun',
      mergeGeos([
        xform(new THREE.BoxGeometry(0.034, 0.05, 0.22), 0, -0.3, 0.12),
        xform(new THREE.BoxGeometry(0.032, 0.075, 0.046), 0, -0.335, 0.035, 0.3, 0, 0),
      ]),
      this.gunMat,
      armP.elbow,
      false,
    );
    gun.setEnabled(false);

    /* ---------------- legs: tapered thigh/knee node/shin/shoe ---------------- */
    const makeLeg = (side: 1 | -1, name: string) => {
      const pivot = node(name + 'P', root, side * 0.105, HIP_Y);
      const thighMat = look.shorts ? mats.skin : mats.pants;
      add('thigh', limbGeo(0.094, 0.068, KNEE_Y, 9, 0.068), thighMat, pivot);
      if (look.shorts) {
        add('shortLeg', xform(new THREE.CylinderGeometry(0.101, 0.096, 0.21, 9, 1, false, -Math.PI, Math.PI * 2), 0, -0.105, 0), mats.pants, pivot);
      }
      const knee = node(name + 'K', pivot, 0, -KNEE_Y);
      add('shin', limbGeo(0.066, 0.049, 0.38, 9, 0), thighMat, knee);
      // ankle pivot carries the shoe so the foot rolls heel-to-toe
      const foot = node(name + 'F', knee, 0, -0.38, 0);
      const toe = xform(new THREE.CapsuleGeometry(0.05, 0.13, 3, 8), 0, -0.093, 0.058, Math.PI / 2, 0, 0, 1.04, 1, 0.9);
      const heel = xform(ballGeo(0.05, 8), 0, -0.072, -0.01, 0, 0, 0, 0.95, 0.95, 1.05);
      add('shoe', mergeGeos([toe, heel]), mats.shoe, foot, false);
      const sole = MeshBuilder.CreateBox('sole', { width: 0.108, height: 0.026, depth: 0.278 }, s);
      sole.parent = foot;
      sole.position.set(0, -0.142, 0.05);
      sole.material = this.soleMat;
      sole.isPickable = false;
      return { pivot, knee, foot };
    };
    const legP = makeLeg(1, 'legP');
    const legN = makeLeg(-1, 'legN');

    if (!fixedSize) root.scaling.set(tr.width, tr.height, tr.width);

    return {
      root,
      torso,
      head,
      hair: hairMesh,
      armP: armP.pivot,
      armN: armN.pivot,
      elbowP: armP.elbow,
      elbowN: armN.elbow,
      legP: legP.pivot,
      legN: legN.pivot,
      kneeP: legP.knee,
      kneeN: legN.knee,
      footP: legP.foot,
      footN: legN.foot,
      face,
      gun,
      look,
    };
  }

  setGun(h: Human, visible: boolean) {
    h.gun.setEnabled(visible);
  }

  /** Walk / run cycle: hip swing + knee bend, heel-toe roll, opposite arm swing, torso twist, bob and head look. */
  pose(h: Human, phase: number, amount: number, run = false, lookYaw = 0, lookPitch = 0) {
    if ((h as any)._animSkip) return;
    if ((h as any).mixer) {
      poseModelHuman(h as any, phase, amount, run);
      return;
    }
    const sw = Math.sin(phase);
    const cw = Math.cos(phase);
    const a = clamp(amount, 0, 1);
    const legAmp = run ? 1.02 : 0.6;
    const armAmp = run ? 0.95 : 0.5;
    // legs: hip swing with a small inward angle, plus light hip sway
    h.legP.rotation.x = sw * legAmp * a;
    h.legN.rotation.x = -sw * legAmp * a;
    h.legP.rotation.z = 0.035 - cw * 0.02 * a;
    h.legN.rotation.z = -0.035 - cw * 0.02 * a;
    h.legP.rotation.y = 0;
    h.legN.rotation.y = 0;
    // knees fold during the forward swing (leg straightens at heel strike), a little deeper when running
    const kBase = run ? 0.32 : 0.07;
    const kAmp = run ? 1.32 : 0.66;
    h.kneeP.rotation.x = (kBase + Math.max(0, cw) * kAmp) * a;
    h.kneeN.rotation.x = (kBase + Math.max(0, -cw) * kAmp) * a;
    // ankle roll: keep the shoe close to flat, toe down at push-off, toe up at heel strike
    const footP = -(h.legP.rotation.x + h.kneeP.rotation.x * 0.9);
    const footN = -(h.legN.rotation.x + h.kneeN.rotation.x * 0.9);
    h.footP.rotation.x = clamp(footP * 0.82 + Math.max(0, sw) * (run ? 0.34 : 0.2) * a, -0.55, 0.6);
    h.footN.rotation.x = clamp(footN * 0.82 + Math.max(0, -sw) * (run ? 0.34 : 0.2) * a, -0.55, 0.6);
    h.footP.rotation.z = 0;
    h.footN.rotation.z = 0;
    // arms counter-swing with a slight elbow-out carry
    const armRest = run ? -0.24 : -0.04;
    h.armP.rotation.x = -sw * armAmp * a + armRest * a;
    h.armN.rotation.x = sw * armAmp * a + armRest * a;
    h.armP.rotation.y = 0;
    h.armN.rotation.y = 0;
    h.armP.rotation.z = -0.08 - (run ? 0.06 : 0.01) - cw * 0.015 * a;
    h.armN.rotation.z = 0.08 + (run ? 0.06 : 0.01) + cw * 0.015 * a;
    const eBase = run ? 0.9 : 0.14;
    const eAmp = run ? 0.62 : 0.3;
    h.elbowP.rotation.x = -(0.05 + eBase * a + Math.max(0, sw) * eAmp * a);
    h.elbowN.rotation.x = -(0.05 + eBase * a + Math.max(0, -sw) * eAmp * a);
    // torso: forward lean when running, shoulder twist against the hips, side sway over the planted leg
    const bob = Math.abs(cw) * (run ? 0.048 : 0.022) * a + (1 - a) * Math.sin(phase * 0.5) * 0.005;
    h.torso.position.y = TORSO_Y + bob - (run ? 0.03 : 0.012) * a;
    h.torso.rotation.x = (run ? 0.19 : 0.04) * a;
    h.torso.rotation.y = -sw * (run ? 0.18 : 0.085) * a;
    h.torso.rotation.z = sw * (run ? 0.04 : 0.028) * a;
    // head stays level, with slow look-around / glancing toward the player
    const lk = clamp(lookYaw, -0.9, 0.9);
    h.head.rotation.x = -h.torso.rotation.x * 0.75 + clamp(lookPitch, -0.35, 0.35);
    h.head.rotation.y = -h.torso.rotation.y * 0.6 + lk;
    h.head.rotation.z = -h.torso.rotation.z * 0.6;
  }

  /** Overlay a hit flinch on top of the current pose. k = 1 at impact, fading to 0. */
  applyFlinch(h: Human, k: number) {
    if ((h as any)._animSkip) return;
    if ((h as any).mixer) {
      applyFlinchModelHuman(h as any, k);
      return;
    }
    if (k <= 0) return;
    const q = clamp(k, 0, 1);
    h.torso.rotation.x -= 0.32 * q;
    h.torso.rotation.y += 0.2 * q;
    h.torso.position.y -= 0.035 * q;
    h.head.rotation.x -= 0.3 * q;
    h.head.rotation.y += 0.18 * q;
    h.armP.rotation.x -= 0.55 * q;
    h.armP.rotation.z -= 0.25 * q;
    h.elbowP.rotation.x -= 0.6 * q;
    h.armN.rotation.x -= 0.35 * q;
    h.armN.rotation.z += 0.2 * q;
    h.legP.rotation.x -= 0.18 * q;
    h.kneeP.rotation.x += 0.3 * q;
    h.legN.rotation.x += 0.12 * q;
    h.kneeN.rotation.x += 0.22 * q;
  }

  /** Arms forward, holding the weapon. `armed` shows the pistol in the hand. */
  poseAim(h: Human, aim: boolean, armed = true) {
    if ((h as any)._animSkip) return;
    if ((h as any).mixer) {
      poseAimModelHuman(h as any, aim, armed);
      return;
    }
    if (aim) {
      h.torso.position.y = TORSO_Y - 0.02;
      h.torso.rotation.x = 0.05;
      h.torso.rotation.y = -0.22;
      h.torso.rotation.z = 0;
      h.armP.rotation.x = -Math.PI / 2 - 0.05;
      h.armP.rotation.y = 0;
      h.armP.rotation.z = -0.27;
      h.elbowP.rotation.x = -0.08;
      h.armN.rotation.x = -Math.PI / 2 + 0.12;
      h.armN.rotation.y = 0;
      h.armN.rotation.z = 0.46;
      h.elbowN.rotation.x = -0.6;
      h.legP.rotation.x = 0.16;
      h.legN.rotation.x = -0.14;
      h.legP.rotation.z = -0.05;
      h.legN.rotation.z = 0.05;
      h.legP.rotation.y = 0;
      h.legN.rotation.y = 0;
      h.kneeP.rotation.x = 0.16;
      h.kneeN.rotation.x = 0.22;
      h.head.rotation.x = -0.04;
      h.head.rotation.y = 0.2;
      h.head.rotation.z = 0;
      h.gun.setEnabled(armed);
    } else {
      h.gun.setEnabled(false);
    }
  }

  /** Both arms raised to guard / punch pose. */
  poseFight(h: Human, t: number) {
    if ((h as any)._animSkip) return;
    if ((h as any).mixer) {
      poseFightModelHuman(h as any);
      return;
    }
    const punch = Math.sin(t * 14) * 0.5 + 0.5;
    h.torso.position.y = TORSO_Y - 0.03;
    h.torso.rotation.x = 0.12;
    h.torso.rotation.y = -0.2 - punch * 0.22;
    h.torso.rotation.z = 0;
    h.armP.rotation.x = -1.05 - punch * 0.55;
    h.armP.rotation.y = 0;
    h.armP.rotation.z = -0.14;
    h.elbowP.rotation.x = -1.35 + punch * 0.8;
    h.armN.rotation.x = -1.15;
    h.armN.rotation.y = 0;
    h.armN.rotation.z = 0.18;
    h.elbowN.rotation.x = -1.55;
    h.legP.rotation.x = 0.22 + punch * 0.05;
    h.legN.rotation.x = -0.2;
    h.legP.rotation.z = -0.06;
    h.legN.rotation.z = 0.06;
    h.kneeP.rotation.x = 0.22;
    h.kneeN.rotation.x = 0.25;
    h.head.rotation.x = -0.1;
    h.head.rotation.y = 0.16;
    h.head.rotation.z = 0;
    h.gun.setEnabled(false);
  }

  /** A short punch swing from the player. */
  posePunch(h: Human, t: number) {
    if ((h as any)._animSkip) return;
    if ((h as any).mixer) {
      posePunchModelHuman(h as any, t);
      return;
    }
    // t: 0..1 over the swing
    const ext = Math.sin(Math.PI * clamp(t, 0, 1));
    h.torso.position.y = TORSO_Y - 0.015;
    h.torso.rotation.x = 0.07;
    h.torso.rotation.y = -0.12 - ext * 0.34;
    h.torso.rotation.z = -ext * 0.07;
    h.armP.rotation.x = -1.2 - ext * 0.85;
    h.armP.rotation.y = 0;
    h.armP.rotation.z = -0.3 - ext * 0.14;
    h.elbowP.rotation.x = -0.3 - (1 - ext) * 1.0;
    h.armN.rotation.x = -0.95;
    h.armN.rotation.y = 0;
    h.armN.rotation.z = 0.2;
    h.elbowN.rotation.x = -1.5;
    h.legP.rotation.x = 0.18;
    h.legN.rotation.x = -0.16;
    h.legP.rotation.z = -0.05;
    h.legN.rotation.z = 0.05;
    h.kneeP.rotation.x = 0.16 + ext * 0.1;
    h.kneeN.rotation.x = 0.22;
    h.head.rotation.x = -0.05;
    h.head.rotation.y = 0.16 + ext * 0.2;
    h.head.rotation.z = 0;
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
    this.human = factory.create(LOOKS[0], 0, true);
    // a bright glowing chest band so the player reads well at night (follows the torso)
    const stripe = MeshBuilder.CreateBox('jacketStripe', { width: 0.409, height: 0.055, depth: 0.277 }, scene);
    if ((this.human as any).gltf) {
      stripe.parent = this.human.root;
      stripe.position.set(0, 1.12, 0.08);
    } else {
      stripe.parent = this.human.torso;
      stripe.position.set(0, 0.3, 0);
    }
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
    // solid street props (bins, hydrants, benches, planters, poles)
    const pcol = world.collideProps(nx, nz, 0.36);
    if (pcol.hit) {
      nx = pcol.x;
      nz = pcol.z;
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
    this.human.root.scaling.y = 1;

    if (this.punchT >= 0) {
      this.punchT += dt / 0.28;
      if (this.punchT >= 1) this.punchT = -1;
    }
    if (this.punchT >= 0) {
      factory.posePunch(this.human, this.punchT);
    } else if (inp.aim && inp.armed) {
      factory.poseAim(this.human, true, true);
    } else {
      factory.poseAim(this.human, false, false);
      factory.pose(this.human, this.phase, this.moveAmt, speed > 5.5);
      const h = this.human;
      if (!this.onGround) {
        // jump / fall pose: legs tucked, arms out for balance
        h.legP.rotation.x = -0.38;
        h.legN.rotation.x = 0.22;
        h.kneeP.rotation.x = 0.6;
        h.kneeN.rotation.x = 0.78;
        h.armP.rotation.x = -0.5;
        h.armN.rotation.x = 0.35;
        h.armP.rotation.z = -0.32;
        h.armN.rotation.z = 0.32;
        h.elbowP.rotation.x = -0.7;
        h.elbowN.rotation.x = -0.5;
        h.torso.rotation.x = 0.08;
        h.torso.rotation.y = 0;
        h.head.rotation.x = -0.06;
      } else if (this.crouched) {
        // crouch: deep knee bend, low torso, arms held in close
        const sw = Math.sin(this.phase);
        const mv = this.moveAmt;
        h.legP.rotation.x = -0.5 + sw * 0.32 * mv;
        h.legN.rotation.x = -0.5 - sw * 0.32 * mv;
        h.kneeP.rotation.x = 1.12 + Math.max(0, Math.cos(this.phase)) * 0.3 * mv;
        h.kneeN.rotation.x = 1.12 + Math.max(0, -Math.cos(this.phase)) * 0.3 * mv;
        h.torso.position.y = TORSO_Y - 0.25;
        h.torso.rotation.x = 0.3;
        h.torso.rotation.y = -sw * 0.08 * mv;
        h.torso.rotation.z = 0;
        h.armP.rotation.x = -0.55 - sw * 0.3 * mv;
        h.armN.rotation.x = -0.55 + sw * 0.3 * mv;
        h.armP.rotation.z = -0.1;
        h.armN.rotation.z = 0.1;
        h.elbowP.rotation.x = -0.95;
        h.elbowN.rotation.x = -0.95;
        h.head.rotation.x = -0.24;
        h.head.rotation.y = 0.06 * sw * mv;
        h.head.rotation.z = 0;
      }
      // keep the gun hidden unless aiming
      this.human.gun.setEnabled(false);
    }
    this.sync();
  }
}

/* ------------------------------------------------------------------ */
/* Pedestrians                                                         */
/* ------------------------------------------------------------------ */

export type PedState = 'walk' | 'idle' | 'flee' | 'down' | 'fight' | 'aim' | 'cross' | 'cover' | 'pursue' | 'work';

/** A fixed character placed in the world (pass 10 leads): a set look, id, name and spot. */
export interface LeadSpawn {
  id: string;
  name: string;
  look: HumanLook;
  x: number;
  z: number;
  yaw: number;
}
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
  /** Crossing target (across the road at a corner crosswalk). */
  crossX: number;
  crossZ: number;
  crossWait: number;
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
  /** Hit reaction timer (seconds left) and head look-around. */
  flinch: number;
  lookYaw: number;
  lookSeed: number;
  /** Pass 10: ECS brain state, A* path (world points), cover/flee timers and LOD tier (0 near, 1 mid, 2 billboard). */
  aiState?: string;
  navPath?: { x: number; z: number }[] | null;
  navI?: number;
  navGoalX?: number;
  navGoalZ?: number;
  coverT?: number;
  threatX?: number;
  threatZ?: number;
  lodTier?: number;
  /** Named lead character (never recycled, stands at a fixed spot, has a fixed persona). */
  leadId?: string;
  leadHomeX?: number;
  leadHomeZ?: number;
  leadHomeYaw?: number;
  /** Job tip carried by a quest-contact pedestrian (bounded game state). */
  tipJob?: string | null;
  tipUntil?: number;
}

export interface PedDirector {
  px: number;
  pz: number;
  wanted: number;
  /** Pass 10: navigation grid for cover, flee and pursue paths. */
  nav?: NavGrid | null;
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
  /** Frame counter for the LOD animation throtter (pass 10). */
  frame = 0;

  constructor(scene: Scene, factory: HumanFactory, physics: Physics, world: World, count: number) {
    this.scene = scene;
    this.factory = factory;
    this.physics = physics;
    this.world = world;
    this.rng = makeRng(880022);
    for (let i = 0; i < count; i++) {
      const look = randomHumanStyle(this.rng);
      const human = factory.create(look, i % 6);
      const ped = this.makePed(i, human, look, 'civilian', false);
      this.peds.push(ped);
      this.placeOnRing(ped, this.world.spawn.x, this.world.spawn.z, 12, 130);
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
      crossX: 0,
      crossZ: 0,
      crossWait: 0,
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
      flinch: 0,
      lookYaw: 0,
      lookSeed: this.rng.range(0, 6.28),
      aiState: 'walk',
      navPath: null,
      navI: 0,
      coverT: 0,
      lodTier: 0,
      tipJob: null,
      tipUntil: 0,
    };
  }

  /** Pass 10: place fixed lead characters at their home spots (they stay there and can be talked to). */
  spawnLeads(leads: LeadSpawn[]): Ped[] {
    const out: Ped[] = [];
    for (const l of leads) {
      const human = this.factory.create(l.look, (this.nextId * 3) % 6);
      const ped = this.makePed(this.nextId++, human, l.look, 'civilian', false);
      const x = l.x, z = l.z;
      ped.x = x;
      ped.z = z;
      ped.y = this.world.groundY(x, z);
      ped.yaw = l.yaw;
      ped.state = 'work';
      ped.speed = 0;
      ped.leadId = l.id;
      ped.leadHomeX = x;
      ped.leadHomeZ = z;
      ped.leadHomeYaw = l.yaw;
      ped.aiState = 'work';
      ped.dynamic = true;
      ped.human.root.rotationQuaternion = null;
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.position.set(x, ped.y, z);
      ped.human.root.setEnabled(true);
      this.peds.push(ped);
      out.push(ped);
    }
    return out;
  }

  /** Spawn a hostile cop or thug on foot near (x, z). */
  spawnHostile(faction: 'cop' | 'thug', x: number, z: number, armed: boolean, hostile = true): Ped {
    const look = faction === 'cop' ? (this.rng.chance(0.5) ? COP_LOOK : COP_LOOK_B) : THUG_LOOK;
    const human = this.factory.create(look, this.nextId % 6);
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
    const chains = roadChains();
    for (let tries = 0; tries < 26 && chains.length; tries++) {
      const spot = randomRoadSpot(this.rng, px, pz, minD, maxD, 5);
      if (!spot) continue;
      const c = chains[spot.ci];
      if (c.len < 2) continue;
      const side: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
      const dir: 1 | -1 = this.rng.chance(0.5) ? 1 : -1;
      let s = 0;
      if (dir === 1) s = c.cum[spot.si] + (c.cum[spot.si + 1] - c.cum[spot.si]) * spot.t;
      else s = c.len - (c.cum[spot.si] + (c.cum[spot.si + 1] - c.cum[spot.si]) * spot.t);
      s = clamp(s, 1, c.len - 1);
      const arc = dir === 1 ? s : c.len - s;
      const p = chainPointAt(c, arc);
      const yaw = dir === 1 ? p.yaw : p.yaw + Math.PI;
      const hx = Math.sin(yaw), hz = Math.cos(yaw);
      const off = c.w / 2 + 1.3;
      const x = p.x + hz * side * off;
      const z = p.z - hx * side * off;
      if (this.world.blocked(x, z, 0.4)) continue;
      ped.x = x;
      ped.z = z;
      ped.y = this.world.groundY(x, z);
      ped.dir = dir;
      ped.state = 'walk';
      ped.timer = 0;
      ped.yaw = yaw;
      ped.speed = this.rng.range(1.15, 1.9);
      ped.phase = this.rng.range(0, 6);
      (ped as any)._lon = { ci: spot.ci, s, dir, side };
      if (ped.agg) {
        this.physics.disposeAgg(ped.agg);
        ped.agg = null;
      }
      ped.human.root.rotationQuaternion = null;
      ped.human.root.rotation.set(0, ped.yaw, 0);
      ped.human.root.position.set(ped.x, ped.y, ped.z);
      ped.human.root.setEnabled(true);
      return;
    }
    // fallback: beside the player on the nearest street
    const h = chains.length ? nearestRoad(px, pz, 5, 120) : null;
    if (h) {
      ped.x = h.x + 3;
      ped.z = h.z;
      (ped as any)._lon = { ci: h.ci, s: h.si + 0.5, dir: 1, side: 1 };
    } else {
      ped.x = this.world.spawn.x + 3;
      ped.z = this.world.spawn.z + 3;
    }
    ped.y = this.world.groundY(ped.x, ped.z);
    ped.state = 'walk';
    ped.human.root.setEnabled(true);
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
    // visible hit reaction: flinch and get shoved back a step
    ped.flinch = 0.34;
    {
      const nx = ped.x + dirX * 0.24 * knock;
      const nz = ped.z + dirZ * 0.24 * knock;
      const col = this.world.collideCircle(nx, nz, 0.36);
      ped.x = col.x;
      ped.z = col.z;
    }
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
    if (ped.leadId) return; // named leads hold their corner
    if (ped.state === 'walk' || ped.state === 'idle' || ped.state === 'aim' || ped.state === 'cross') {
      const dx = ped.x - fromX;
      const dz = ped.z - fromZ;
      const d = Math.hypot(dx, dz) || 1;
      ped.state = 'flee';
      ped.timer = 3.2 + Math.random() * 2.5;
      ped.fleeX = dx / d;
      ped.fleeZ = dz / d;
      ped.speed = 2.4 + Math.random() * 1.2;
      ped.navPath = null;
      ped.navI = 0;
      ped.coverT = 0;
      ped.tipJob = null;
      ped.aiState = 'flee';
    } else if (ped.state === 'flee') {
      ped.timer = Math.max(ped.timer, 2.5);
    }
  }

  /** Pass 10: flee along an A* path (falls back to a straight run when no path is given). */
  startFlee(ped: Ped, fromX: number, fromZ: number, path: { x: number; z: number }[] | null): void {
    if (!ped.active || ped.dead || ped.state === 'down' || ped.leadId || ped.provoked > 0) return;
    const dx = ped.x - fromX;
    const dz = ped.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    ped.state = 'flee';
    ped.timer = 4.2 + Math.random() * 2.2;
    ped.fleeX = dx / d;
    ped.fleeZ = dz / d;
    ped.speed = 2.4 + Math.random() * 1.2;
    ped.navPath = path && path.length > 1 ? path : null;
    ped.navI = 1;
    ped.tipJob = null;
    ped.aiState = 'flee';
  }

  /** Pass 10: run to a cover point and crouch there, watching the threat. */
  startCover(ped: Ped, threatX: number, threatZ: number, path: { x: number; z: number }[] | null, seconds = 7): void {
    if (!ped.active || ped.dead || ped.state === 'down' || ped.leadId || ped.provoked > 0) return;
    ped.state = 'cover';
    ped.threatX = threatX;
    ped.threatZ = threatZ;
    ped.coverT = seconds;
    ped.navPath = path && path.length ? path : null;
    ped.navI = 0;
    ped.speed = 3.6;
    ped.aiState = 'cover';
  }

  /** Pass 10: angry civilian chases the player along an A* path. */
  startPursue(ped: Ped, path: { x: number; z: number }[] | null): void {
    if (!ped.active || ped.dead || ped.state === 'down' || ped.leadId) return;
    ped.state = 'pursue';
    ped.navPath = path && path.length ? path : null;
    ped.navI = 0;
    ped.aiState = 'pursue';
  }

  /** Pass 10: quest contact. The pedestrian waits with a job tip; the job itself stays in game code. */
  startTip(ped: Ped, job: string, seconds: number, until = 0): void {
    if (!ped.active || ped.dead || ped.leadId || ped.state === 'down' || ped.provoked > 0) return;
    ped.state = 'idle';
    ped.timer = Math.max(6, seconds);
    ped.tipJob = job;
    ped.tipUntil = until;
    ped.navPath = null;
    ped.aiState = 'tip';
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
    this.frame++;
    for (const ped of [...this.peds]) {
      if (!ped.active) continue;
      // pass 10 crowd LOD: tier 2 (billboard) skips animation, tier 1 updates every other frame
      const tier = ped.lodTier ?? 0;
      (ped.human as any)._animSkip = tier >= 2 || (tier === 1 && ((this.frame + ped.id) & 1) === 1);
      if (ped.flinch > 0) ped.flinch = Math.max(0, ped.flinch - dt);
      if (ped.faction !== 'civilian') {
        this.updateHostile(ped, dt, director, now);
        continue;
      }
      const lookYaw = this.lookYawFor(ped, playerX, playerZ, dt, now, 0);
      const flinchK = clamp(ped.flinch / 0.34, 0, 1);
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
        // arms and knees go limp as the body goes down
        if (ped.fallSpin < 1) {
          this.factory.applyFlinch(ped.human, 0.8 * (1 - ped.fallSpin));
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
      // fixed named leads: stand at their spot, face the player when close, small idle sway
      if (ped.state === 'work') {
        const dx = playerX - ped.x;
        const dz = playerZ - ped.z;
        const d = Math.hypot(dx, dz);
        const wantYaw = d < 13 ? Math.atan2(dx, dz) : (ped.leadHomeYaw ?? ped.yaw);
        ped.yaw = angleLerp(ped.yaw, wantYaw, 1 - Math.exp(-3 * dt));
        ped.phase += dt * 1.5;
        this.factory.pose(ped.human, ped.phase, 0.06, false, lookYaw, Math.sin(now * 0.6 + ped.lookSeed) * 0.03);
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        continue;
      }
      if (ped.provoked > 0 && ped.state !== 'flee') {
        // angry civilian squares up and swings at the player
        ped.provoked -= dt;
        ped.meleeCd -= dt;
        const dx = playerX - ped.x;
        const dz = playerZ - ped.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.7) {
          // pass 10: follow the A* path around cars and props when the straight line is blocked
          let mx = dx / d;
          let mz = dz / d;
          let nx = ped.x;
          let nz = ped.z;
          if (ped.navPath && ped.navPath.length) {
            let wi = Math.min(ped.navI ?? 0, ped.navPath.length - 1);
            let wp = ped.navPath[wi];
            while (wp && wi < ped.navPath.length - 1 && Math.hypot(wp.x - ped.x, wp.z - ped.z) < 2.2) {
              wi++;
              wp = ped.navPath[wi];
            }
            ped.navI = wi;
            const wd = Math.hypot(wp.x - ped.x, wp.z - ped.z) || 1;
            if (wd > 0.6) {
              mx = (wp.x - ped.x) / wd;
              mz = (wp.z - ped.z) / wd;
            }
          }
          const sp = 4.2 * (ped.wounded ? 0.6 : 1);
          nx = ped.x + mx * sp * dt;
          nz = ped.z + mz * sp * dt;
          const col = this.world.collideCircle(nx, nz, 0.36);
          const pc = this.world.collideProps(col.x, col.z, 0.36);
          ped.x = pc.x;
          ped.z = pc.z;
          ped.yaw = angleLerp(ped.yaw, Math.atan2(mx, mz), 1 - Math.exp(-12 * dt));
          ped.phase += dt * 12;
          this.factory.pose(ped.human, ped.phase, 1, true, lookYaw, 0);
        } else {
          ped.yaw = Math.atan2(dx, dz);
          if (ped.meleeCd <= 0) {
            ped.meleeCd = 1.1;
            director?.onPedPunch(ped, 6);
          }
          this.factory.poseFight(ped.human, ped.phase);
        }
        this.factory.applyFlinch(ped.human, flinchK);
        ped.phase += dt * 2;
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (ped.provoked <= 0) {
          ped.navPath = null;
          this.scare(ped, playerX, playerZ);
        }
        continue;
      }
      // pass 10: take cover behind a wall or prop, crouch and watch the threat
      if (ped.state === 'cover') {
        ped.coverT = (ped.coverT ?? 0) - dt;
        let moving = false;
        if (ped.navPath && (ped.navI ?? 0) < ped.navPath.length) {
          let wi = ped.navI ?? 0;
          let wp = ped.navPath[wi];
          const wd = Math.hypot(wp.x - ped.x, wp.z - ped.z);
          if (wd < 1.1) {
            wi++;
            ped.navI = wi;
            wp = ped.navPath[wi];
          }
          if (wp) {
            const dx = wp.x - ped.x, dz = wp.z - ped.z;
            const dd = Math.hypot(dx, dz) || 1;
            const sp = 4.4 * (ped.wounded ? 0.7 : 1);
            const col = this.world.collideCircle(ped.x + (dx / dd) * sp * dt, ped.z + (dz / dd) * sp * dt, 0.36);
            const pc = this.world.collideProps(col.x, col.z, 0.36);
            ped.x = pc.x;
            ped.z = pc.z;
            ped.yaw = angleLerp(ped.yaw, Math.atan2(dx, dz), 1 - Math.exp(-10 * dt));
            ped.phase += dt * 11;
            moving = true;
          } else {
            ped.navI = ped.navPath.length;
          }
        }
        ped.y = this.world.groundY(ped.x, ped.z);
        if (moving) {
          this.factory.pose(ped.human, ped.phase, 0.9, true, lookYaw, 0);
        } else {
          // crouched behind the obstacle: low crouch-like pose via the idle clip, head turned to the threat
          const tx = (ped.threatX ?? playerX) - ped.x;
          const tz = (ped.threatZ ?? playerZ) - ped.z;
          const ty = Math.atan2(tx, tz);
          ped.yaw = angleLerp(ped.yaw, ty, 1 - Math.exp(-6 * dt));
          ped.phase += dt * 1.6;
          this.factory.pose(ped.human, ped.phase, 0.05, false, lookYaw, 0);
          const h = ped.human as any;
          if (h.torso && Math.abs(h.torso.position.y - 1.02) < 0.6) {
            h.torso.position.y = Math.max(0.78, h.torso.position.y - 0.5 * dt);
            h.torso.rotation.x = Math.min(0.35, h.torso.rotation.x + 0.8 * dt);
          }
        }
        this.factory.applyFlinch(ped.human, flinchK);
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if ((ped.coverT ?? 0) <= 0) {
          ped.navPath = null;
          ped.coverT = 0;
          ped.aiState = 'walk';
          this.placeOnRing(ped, playerX, playerZ, 34, 130);
        }
        continue;
      }
      if (ped.state === 'flee') {
        ped.timer -= dt;
        const fleeSpeed = ped.wounded ? 2.6 : 4.9;
        let dirX = ped.fleeX;
        let dirZ = ped.fleeZ;
        // pass 10: A* flee path (runs around buildings and wrecks instead of into them)
        if (ped.navPath && ped.navPath.length) {
          let wi = ped.navI ?? 0;
          let wp = ped.navPath[wi];
          while (wp && wi < ped.navPath.length - 1 && Math.hypot(wp.x - ped.x, wp.z - ped.z) < 1.4) {
            wi++;
            wp = ped.navPath[wi];
          }
          ped.navI = wi;
          if (wi >= ped.navPath.length - 1 && Math.hypot(wp.x - ped.x, wp.z - ped.z) < 1.6) {
            // reached the safe cell: wait for a moment, then recycle
            ped.timer = Math.min(ped.timer, 0.5);
          } else {
            const wd = Math.hypot(wp.x - ped.x, wp.z - ped.z) || 1;
            dirX = (wp.x - ped.x) / wd;
            dirZ = (wp.z - ped.z) / wd;
            ped.fleeX = dirX;
            ped.fleeZ = dirZ;
          }
        }
        let nx = ped.x + dirX * fleeSpeed * dt;
        let nz = ped.z + dirZ * fleeSpeed * dt;
        const col = this.world.collideCircle(nx, nz, 0.36);
        if (col.hit) {
          // slide along the wall
          nx = col.x;
          nz = col.z;
          if (!ped.navPath) {
            ped.fleeX += -col.nz * 0.02;
            ped.fleeZ += col.nx * 0.02;
            const l = Math.hypot(ped.fleeX, ped.fleeZ) || 1;
            ped.fleeX /= l;
            ped.fleeZ /= l;
          }
        }
        const pc = this.world.collideProps(nx, nz, 0.36);
        ped.x = pc.x;
        ped.z = pc.z;
        ped.y = this.world.groundY(ped.x, ped.z);
        ped.yaw = Math.atan2(ped.fleeX, ped.fleeZ);
        ped.phase += dt * (ped.wounded ? 8 : 13);
        // glance back over the shoulder while running away
        const glance = !ped.wounded && Math.sin(now * 1.4 + ped.lookSeed) > 0.55 ? 0.85 : 0;
        this.factory.pose(ped.human, ped.phase, ped.wounded ? 0.55 : 1, !ped.wounded, lookYaw * 0.4 + glance, 0);
        this.factory.applyFlinch(ped.human, flinchK);
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (ped.timer <= 0) {
          ped.wounded = false;
          ped.health = ped.maxHealth;
          ped.navPath = null;
          ped.aiState = 'walk';
          this.placeOnRing(ped, playerX, playerZ, 25, 120);
        }
        // scared again by a fast car
        if (carSpeedNear && carSpeedNear.speed > 9) {
          const d = Math.hypot(ped.x - carSpeedNear.x, ped.z - carSpeedNear.z);
          if (d < 11) {
            ped.fleeX = (ped.x - carSpeedNear.x) / (d || 1);
            ped.fleeZ = (ped.z - carSpeedNear.z) / (d || 1);
            ped.navPath = null;
          }
        }
        continue;
      }
      // crossing the road at a corner crosswalk: wait for a gap, then walk straight across
      if (ped.state === 'cross') {
        const cdx = ped.crossX - ped.x;
        const cdz = ped.crossZ - ped.z;
        const cd = Math.hypot(cdx, cdz);
        // wait for a gap when a fast car is heading for the crossing
        let danger = false;
        if (carSpeedNear && carSpeedNear.speed > 4) {
          const c = carSpeedNear;
          const along = (c.vx * cdx + c.vz * cdz) / (cd || 1);
          const dCar = Math.hypot(c.x - ped.x, c.z - ped.z);
          const cross = Math.abs((ped.x - c.x) * c.vz - (ped.z - c.z) * c.vx) / (c.speed || 1);
          if (dCar < 16 && (along < -1 || c.speed < 5) && cross < 4.2) danger = true;
        }
        ped.crossWait = Math.max(0, (ped.crossWait || 0) - dt);
        if (danger && ped.crossWait < 2.2) {
          ped.crossWait = Math.min(2.2, (ped.crossWait || 0) + dt);
          ped.yaw = angleLerp(ped.yaw, Math.atan2(cdx, cdz), 1 - Math.exp(-8 * dt));
          this.factory.pose(ped.human, ped.phase, 0.06, false, lookYaw, 0);
          ped.human.root.position.set(ped.x, ped.y, ped.z);
          ped.human.root.rotation.y = ped.yaw;
          continue;
        }
        if (cd < 0.6) {
          ped.state = 'walk';
          ped.corner = ped.target;
          ped.target = (ped.corner + ped.dir + 4) % 4;
          continue;
        }
        const step = Math.min(cd, 3.3 * dt);
        let nx2 = ped.x + (cdx / cd) * step;
        let nz2 = ped.z + (cdz / cd) * step;
        const cc = this.world.collideCircle(nx2, nz2, 0.36);
        nx2 = cc.x;
        nz2 = cc.z;
        const pc = this.world.collideProps(nx2, nz2, 0.36);
        nx2 = pc.x;
        nz2 = pc.z;
        ped.x = nx2;
        ped.z = nz2;
        ped.y = this.world.groundY(ped.x, ped.z);
        ped.yaw = angleLerp(ped.yaw, Math.atan2(cdx, cdz), 1 - Math.exp(-10 * dt));
        ped.phase += dt * (3.2 + 3.1 * 3.3);
        this.factory.pose(ped.human, ped.phase, 0.9, false, lookYaw, 0);
        this.factory.applyFlinch(ped.human, flinchK);
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        ped.human.root.rotation.y = ped.yaw;
        if (carSpeedNear && carSpeedNear.speed > 8) {
          const d = Math.hypot(ped.x - carSpeedNear.x, ped.z - carSpeedNear.z);
          if (d < 9) this.scare(ped, carSpeedNear.x, carSpeedNear.z);
        }
        continue;
      }
      // walking the sidewalk ring
      if (ped.state === 'idle') {
        ped.timer -= dt;
        // weight shift and look-around while waiting
        this.factory.pose(ped.human, ped.phase, 0.05, false, lookYaw, Math.sin(now * 0.5 + ped.lookSeed) * 0.04);
        this.factory.applyFlinch(ped.human, flinchK);
        if (ped.state === 'idle' && ped.tipJob) {
          // quest contact: face the player while waiting to be asked
          const dxp = playerX - ped.x, dzp = playerZ - ped.z;
          if (Math.hypot(dxp, dzp) < 12) ped.yaw = angleLerp(ped.yaw, Math.atan2(dxp, dzp), 1 - Math.exp(-4 * dt));
          ped.human.root.rotation.y = ped.yaw;
        }
        if (ped.timer <= 0) {
          ped.tipJob = null;
          ped.tipUntil = 0;
          ped.aiState = 'walk';
          if (!ped.leadId) {
            ped.state = 'walk';
            ped.corner = ped.target;
            ped.target = (ped.corner + ped.dir + 4) % 4;
            // was this ped knocked off its pavement walk lane? snap it back onto a lane
            const st = (ped as any)._lon as { ci: number } | undefined;
            if (!st || !roadChains()[st.ci]) this.placeOnRing(ped, playerX, playerZ, 18, 90);
          }
        }
        ped.human.root.position.set(ped.x, ped.y, ped.z);
        continue;
      }
      // walk along the pavement of the London street the ped is on
      {
        const chains = roadChains();
        const st = (ped as any)._lon as { ci: number; s: number; dir: 1 | -1; side: 1 | -1 } | undefined;
        if (!st || !chains[st.ci]) {
          this.placeOnRing(ped, playerX, playerZ, 25, 120);
          continue;
        }
        let c = chains[st.ci];
        const step = ped.speed * dt;
        st.s += step;
        if (st.s >= c.len - 0.6) {
          // turn into the next street at the junction (or walk back at a dead end)
          const node = st.dir === 1 ? c.b : c.a;
          const pEnd = chainPointAt(c, st.dir === 1 ? c.len : 0);
          const hy = st.dir === 1 ? pEnd.yaw : pEnd.yaw + Math.PI;
          const nb = graphNeighbours(node).filter((e) => e.ci !== st.ci);
          const list = nb.length ? nb : graphNeighbours(node);
          if (list.length) {
            const e = list[this.rng.int(0, list.length - 1)];
            st.ci = e.ci;
            st.dir = e.dir as 1 | -1;
            st.s = clamp(st.s - c.len, 0, 3);
            // avoid stepping into a wall when the pavement switches side
            st.side = this.rng.chance(0.85) ? st.side : (st.side > 0 ? -1 : 1);
            c = chains[st.ci];
            ped.dir = st.dir;
          } else {
            st.dir = (st.dir === 1 ? -1 : 1) as 1 | -1;
            st.s = 0.2;
          }
          void hy;
        }
        const arc = clamp(st.dir === 1 ? st.s : c.len - st.s, 0, c.len);
        const p = chainPointAt(c, arc);
        const yaw = st.dir === 1 ? p.yaw : p.yaw + Math.PI;
        const hx = Math.sin(yaw), hz = Math.cos(yaw);
        const off = c.w / 2 + 1.25;
        const tx = p.x + hz * st.side * off;
        const tz = p.z - hx * st.side * off;
        // move smoothly toward the pavement point (keeps corners tidy and clears walls)
        let mx = tx - ped.x, mz = tz - ped.z;
        const md = Math.hypot(mx, mz);
        if (md > 6) {
          // lost the pavement (knocked away or a jump at a junction): snap back
          const col = this.world.collideCircle(tx, tz, 0.36);
          ped.x = col.x;
          ped.z = col.z;
        } else if (md > 0.01) {
          const mv = Math.min(md, Math.max(step * 1.35, 0.02));
          mx /= md;
          mz /= md;
          const col = this.world.collideCircle(ped.x + mx * mv, ped.z + mz * mv, 0.36);
          const pc = this.world.collideProps(col.x, col.z, 0.36);
          ped.x = pc.x;
          ped.z = pc.z;
        }
        ped.yaw = angleLerp(ped.yaw, yaw, 1 - Math.exp(-8 * dt));
      }
      ped.y = this.world.groundY(ped.x, ped.z);
      ped.phase += dt * (2.4 + ped.speed * 2.4);
      this.factory.pose(ped.human, ped.phase, 0.8, false, lookYaw, 0);
      this.factory.applyFlinch(ped.human, flinchK);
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

  /** Head glance toward the player when close, otherwise a slow idle look-around. */
  private lookYawFor(ped: Ped, px: number, pz: number, dt: number, now: number, extra: number): number {
    let target = Math.sin(now * 0.55 + ped.lookSeed) * 0.5;
    const d = Math.hypot(px - ped.x, pz - ped.z);
    if (d < 16) {
      const ang = wrapAngle(Math.atan2(px - ped.x, pz - ped.z) - ped.yaw);
      if (Math.abs(ang) < 1.3) target = clamp(ang * 0.8, -0.8, 0.8);
    }
    target += extra;
    ped.lookYaw += (target - ped.lookYaw) * Math.min(1, 4 * dt);
    return ped.lookYaw;
  }

  /** Cops on foot and thugs: chase the player, shoot or punch. */
  private updateHostile(ped: Ped, dt: number, director: PedDirector | null, now: number) {
    const flinchK = clamp(ped.flinch / 0.34, 0, 1);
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
      this.factory.applyFlinch(ped.human, flinchK);
      ped.human.head.rotation.y = 0.2 + Math.sin(now * 2 + ped.id) * 0.04;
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
        this.factory.pose(ped.human, ped.phase, 1, true, 0, 0);
        this.factory.applyFlinch(ped.human, flinchK);
      } else {
        this.factory.poseFight(ped.human, ped.phase);
        this.factory.applyFlinch(ped.human, flinchK);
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
