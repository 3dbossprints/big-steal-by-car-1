/* Builds the visual part of a car from a CC0 glTF model (Kenney Car Kit). */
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
}

const _v = new THREE.Vector3();

export function buildModelCarVisual(scene: any, kind: string, spec: CarSpec, color: string): ModelCarVisual | null {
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
    mesh.castShadow = true;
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

  return {
    root,
    body,
    wheels,
    height: asset.bounds.y * scale,
    length: asset.bounds.z * scale,
  };
}
