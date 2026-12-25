/* Builds the visual part of a car from a CC0 glTF model (Kenney Car Kit), plus detail variants
 * (roof racks, taxi signs, spoilers) and simple damage states (cracked glass, body lean). */
import * as THREE from 'three';
import { TransformNode } from './needle';
import { getVehicleAsset } from './assets';
import type { CarSpec } from './car';

export interface ModelWheel {
  pivot: THREE.Group;
  wheel: THREE.Object3D;
  front: boolean;
}

export interface ModelCarVisual {
  root: TransformNode;
  body: TransformNode;
  wheels: ModelWheel[];
  height: number;
  length: number;
  cracks: THREE.Object3D[];
  extraCount: number;
}

const _v = new THREE.Vector3();

/* shared low-poly materials for the detail parts */
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, metal = 0.2, rough = 0.6, emissive?: string): THREE.MeshStandardMaterial {
  const key = `${color}|${metal}|${rough}|${emissive ?? ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), metalness: metal, roughness: rough });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = 1.4;
    }
    matCache.set(key, m);
  }
  return m;
}

let crackTex: THREE.CanvasTexture | null = null;
function crackTexture(): THREE.CanvasTexture {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(235,245,255,0.85)';
  g.lineWidth = 1.4;
  const cx = 32 + (Math.random() - 0.5) * 10;
  const cy = 32 + (Math.random() - 0.5) * 10;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * (10 + Math.random() * 18), cy + Math.sin(a) * (10 + Math.random() * 18));
    g.stroke();
  }
  g.strokeStyle = 'rgba(220,235,255,0.5)';
  g.beginPath();
  g.arc(cx, cy, 7, 0, Math.PI * 2);
  g.stroke();
  crackTex = new THREE.CanvasTexture(c);
  crackTex.colorSpace = THREE.SRGBColorSpace;
  return crackTex;
}

function addBox(group: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, name = 'extra'): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
}

/** Detail variants in real-world metres. variant 0..6, chosen by the factory. */
function addDetails(group: THREE.Group, kind: string, spec: CarSpec, H: number, L: number, W: number, variant: number): number {
  let n = 0;
  const rack = mat('#26282e', 0.5, 0.45);
  const cargo = mat('#3b4a5c', 0.1, 0.8);
  const cargoTan = mat('#8a7a5c', 0.05, 0.85);
  const chrome = mat('#b9bfca', 0.85, 0.25);
  const wing = mat('#17181c', 0.45, 0.4);
  const isHatch = kind === 'van' || kind === 'suv';

  // roof rack with crossbars + cargo (van/suv), or a small roof box on some sedans
  const wantRack = (isHatch && variant % 3 !== 2) || (kind === 'sedan' && variant === 5);
  if (wantRack) {
    const zs = isHatch ? [-L * 0.18, L * 0.12] : [-0.45, 0.25];
    for (const z of zs) {
      addBox(group, W * 0.74, 0.035, 0.045, 0, H + 0.05, z, rack, 'rackBar');
      for (const sx of [-1, 1]) {
        addBox(group, 0.035, 0.085, 0.045, sx * W * 0.35, H + 0.0, z, rack, 'rackFoot');
        n += 2;
      }
      n++;
    }
    const zMid = (zs[0] + zs[1]) / 2;
    if (isHatch && variant % 2 === 0) {
      addBox(group, W * 0.5, 0.22, L * 0.3, 0, H + 0.19, zMid, variant % 4 === 0 ? cargo : cargoTan, 'roofBox');
      n++;
    } else {
      // strapped luggage / boxes
      addBox(group, W * 0.24, 0.2, 0.5, -W * 0.14, H + 0.15, zs[0] + 0.15, cargo, 'luggage');
      addBox(group, W * 0.2, 0.14, 0.42, W * 0.16, H + 0.12, zs[1] - 0.25, cargoTan, 'luggage');
      n += 2;
    }
  }
  // taxi roof sign
  if (kind === 'taxi') {
    addBox(group, 0.62, 0.2, 0.24, 0, H + 0.11, 0.05, mat('#ffd23a', 0.05, 0.4, '#ffcc22'), 'taxiSign');
    addBox(group, 0.7, 0.035, 0.3, 0, H + 0.015, 0.05, wing, 'taxiSignBase');
    n += 2;
  }
  // rear spoilers on sports / gt; the exotic always gets a wider, taller wing with end plates
  if (kind === 'exotic') {
    addBox(group, W * 0.86, 0.05, 0.28, 0, H - 0.1, -L * 0.43, wing, 'bigWing');
    for (const sx of [-1, 1]) {
      addBox(group, 0.05, 0.18, 0.12, sx * W * 0.3, H - 0.16, -L * 0.43, wing, 'bigWingLeg');
      addBox(group, 0.035, 0.12, 0.32, sx * W * 0.43, H - 0.1, -L * 0.43, wing, 'wingPlate');
      n += 2;
    }
    n++;
  } else if ((kind === 'sports' || kind === 'gt') && variant % 2 === 0) {
    addBox(group, W * 0.78, 0.045, 0.24, 0, H - 0.1, -L * 0.43, wing, 'spoiler');
    for (const sx of [-1, 1]) {
      addBox(group, 0.045, 0.14, 0.12, sx * W * 0.28, H - 0.17, -L * 0.43, wing, 'spoilerLeg');
      n++;
    }
    n++;
  }
  // side steps + roof light bar for some SUVs
  if (kind === 'suv' && variant % 3 === 1) {
    for (const sx of [-1, 1]) {
      addBox(group, 0.1, 0.05, L * 0.42, sx * (W * 0.5 + 0.02), 0.3, 0, chrome, 'sideStep');
      n++;
    }
    addBox(group, W * 0.62, 0.08, 0.1, 0, H + 0.08, L * 0.2, chrome, 'lightBar');
    n++;
  }
  // fleet stripe / taxi checker bar on doors
  if (kind === 'sedan' && variant === 2) {
    for (const sx of [-1, 1]) {
      addBox(group, 0.02, 0.12, L * 0.52, sx * (W * 0.5 + 0.005), 0.62, 0, mat('#20242c', 0.1, 0.6), 'doorStripe');
      n++;
    }
  }
  void spec;
  return n;
}

export function buildModelCarVisual(scene: any, kind: string, spec: CarSpec, color: string, variant = 0): ModelCarVisual | null {
  const asset = getVehicleAsset(kind === 'gt' ? 'exotic' : kind);
  if (!asset) return null;
  let model: THREE.Group;
  try {
    model = asset.scene.clone(true);
  } catch {
    return null;
  }
  model.updateMatrixWorld(true);
  const sx = (spec.width * 1.06) / Math.max(0.1, asset.bounds.x);
  const sz = (spec.length * 0.86) / Math.max(0.1, asset.bounds.z);
  const scale = Math.min(sx, sz);

  // collect wheel nodes with their model-space positions before detaching them
  const found: { name: string; pos: THREE.Vector3; obj: THREE.Object3D }[] = [];
  model.traverse((o) => {
    if (/^wheel-(front|back)-(left|right)/.test(o.name)) {
      o.getWorldPosition(_v);
      found.push({ name: o.name, pos: _v.clone(), obj: o });
    }
  });
  for (const f of found) {
    if (f.obj.parent) f.obj.parent.remove(f.obj);
  }

  const root = new TransformNode(`${kind}_${Math.floor(performance.now() * 1000) % 100000}`, scene);
  const body = new TransformNode('carBody', scene);
  body.parent = root;
  const bodyGroup = body._obj;
  bodyGroup.scale.setScalar(scale);
  bodyGroup.add(model);

  // paint tint: tint only the main body mesh so glass/lights keep the atlas colours
  const tint = new THREE.Color(color);
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = /body/i.test(o.name);
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    if (/body/i.test(o.name) && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const cloned = mats.map((m) => {
        const c = m.clone();
        const std = c as THREE.MeshStandardMaterial;
        if (std.color) std.color.lerp(tint, 0.55);
        std.roughness = Math.max(0.25, std.roughness ?? 0.6);
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
    }
  });

  // own wheel pivots under the root so steering and spin follow the game's physics
  const wheels: ModelWheel[] = [];
  for (const f of found) {
    const pivot = new THREE.Group();
    pivot.name = f.name + 'Pivot';
    pivot.position.set(f.pos.x * scale, f.pos.y * scale, f.pos.z * scale);
    root._obj.add(pivot);
    const w = f.obj;
    w.position.set(0, 0, 0);
    w.quaternion.identity();
    w.scale.setScalar(scale);
    pivot.add(w);
    wheels.push({ pivot, wheel: w, front: f.name.includes('front') });
  }

  const height = asset.bounds.y * scale;
  const length = asset.bounds.z * scale;
  const width = spec.width * 1.02;

  // real-world-metre group for detail parts: counter the body scale
  const extras = new THREE.Group();
  extras.name = 'details';
  extras.scale.setScalar(1 / scale);
  bodyGroup.add(extras);
  const extraCount = addDetails(extras, kind, spec, height, length, width, variant);
  // small bolt-on extras do not need their own shadow draw calls
  extras.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      (o as THREE.Mesh).castShadow = false;
      (o as THREE.Mesh).receiveShadow = false;
    }
  });

  // cracked windscreen / rear glass decals, shown once the car is badly damaged
  const cracks: THREE.Object3D[] = [];
  const cmat = new THREE.MeshBasicMaterial({
    map: crackTexture(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });
  const addCrack = (w: number, h: number, y: number, z: number, tilt: number, rotY = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cmat);
    p.position.set(0, y, z);
    p.rotation.set(tilt, rotY, 0);
    p.visible = false;
    p.frustumCulled = false;
    p.name = 'crackGlass';
    extras.add(p);
    cracks.push(p);
  };
  addCrack(width * 0.7, height * 0.3, height * 0.72, length * 0.11, -0.85);
  addCrack(width * 0.64, height * 0.26, height * 0.74, -length * 0.2, 0.9, Math.PI);

  return { root, body, wheels, height, length, cracks, extraCount };
}
