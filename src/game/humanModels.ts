/* Animated modern CC0 humans (Quaternius Animated Men + Women) for the player, pedestrians and cops.
 * Clips: *_Idle, *_Walk, *_Run, *_Punch. Aim and hit reactions are procedural bone overlays because
 * the packs carry no ranged-aim or hit clip; they fall back cleanly to the idle clip underneath. */
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Mesh, MeshBuilder, TransformNode } from './needle';
import { getHumanAssets, getHumanClips, type HumanAsset } from './assets';

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function tinyHidden(name: string, scene: any, parent: any): Mesh {
  // placeholder transform only: a hidden THREE.Mesh still costs a draw call every frame
  const m = new TransformNode(name, scene);
  (m as any).isPickable = false;
  m.parent = parent;
  return m as unknown as Mesh;
}

/** Repaint the merged human mesh vertex colours after a look change. */
function applyMergedColors(h: any): void {
  const m = h?.merged;
  if (!m) return;
  const attr = m.geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!attr) return;
  const arr = attr.array as Float32Array;
  for (const b of m.buckets) {
    const c = b.mat?.color;
    if (!c) continue;
    for (let i = b.start; i < b.start + b.count; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
  }
  attr.needsUpdate = true;
}

function pickAsset(look: any, variant: number | undefined): HumanAsset | null {
  const list = getHumanAssets();
  if (!list.length) return null;
  if (look?.model) {
    const exact = list.find((a) => a.key === look.model);
    if (exact) return exact;
    // low quality loads fewer models: pick a same-sex fallback when available
    const wantF = look.model.startsWith('female');
    const sameSex = list.find((a) => (a.sex === 'f') === wantF);
    if (sameSex) return sameSex;
  }
  return list[(hashStr(look?.key ?? 'x') + (variant ?? 0)) % list.length];
}

/** Which part of the outfit a material name belongs to. */
function roleColor(role: string, look: any): string | null {
  const r = role.toLowerCase();
  if (r === 'skin') return look.skin;
  if (r.startsWith('hair') || r.startsWith('eyebrow')) return look.hair;
  if (r.startsWith('eye')) return null;
  if (r === 'shirt2') return look.shirt2;
  if (r.includes('tie') || r.includes('detail')) return look.shirt2;
  if (r.includes('shirt') || r.includes('jacket') || r.includes('dress')) return look.shirt;
  if (r.includes('pant')) return look.pants;
  if (r.includes('sock')) return look.capColor && r === 'socks' && look.build === 'hivis' ? look.capColor : '#20222c';
  if (r.includes('shoe')) return '#17181d';
  return null;
}

/** Re-skin a cloned Quaternius human with the colours of a HumanLook. */
function tintHuman(h: any, look: any): void {
  for (const entry of h.mats as { mat: any; role: string }[]) {
    if (entry.role === 'eyes') continue;
    const color = roleColor(entry.role, look);
    if (!color) continue;
    if (entry.mat.color && entry.mat.color.set) entry.mat.color.set(color);
    if (entry.role === 'skin' && entry.mat.roughness !== undefined) entry.mat.roughness = 0.72;
  }
}

/** Change the outfit colours of a living model human (player variants). */
export function retintModelHuman(h: any, look: any): void {
  if (!h || !h.mats) return;
  h.look = look;
  tintHuman(h, look);
  applyMergedColors(h);
}

export function createModelHuman(factory: any, look: any, variant: number | undefined, fixedSize: boolean): any {
  const asset = pickAsset(look, variant);
  if (!asset) return null;
  const s = factory.scene;
  const root = MeshBuilder.CreateBox('humanRoot', { width: 0.52, height: 1.76, depth: 0.36 }, s);
  root.isVisible = false;
  root.isPickable = false;

  let model: THREE.Object3D;
  try {
    model = skeletonClone(asset.scene);
  } catch {
    return null;
  }
  const mats: { mat: any; role: string }[] = [];
  const srcMeshes: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const src = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as any;
    if (src) {
      const cloned = src.clone();
      mesh.material = cloned;
      mats.push({ mat: cloned, role: (src.name || '').toLowerCase() });
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) srcMeshes.push(mesh as THREE.SkinnedMesh);
    }
  });
  // Merge all skinned part meshes (skin, eyes, shirt, pants, hair...) into ONE skinned mesh
  // with vertex colours: 10 draw calls per human become 1, and 10 shadow draws become 1.
  let mergedInfo: { mesh: THREE.SkinnedMesh; geo: THREE.BufferGeometry; buckets: { mat: any; start: number; count: number }[] } | null = null;
  if (srcMeshes.length > 1) {
    const first = srcMeshes[0];
    const skeleton = first.skeleton;
    const boneKey = (m: THREE.SkinnedMesh) => (m.skeleton ? m.skeleton.bones.map((b) => b.name).join('|') : '');
    const key0 = boneKey(first);
    // the loader gives every part its own Skeleton object, but all parts bind the same bones in the same order
    const sameRig =
      !!skeleton &&
      srcMeshes.every(
        (m) =>
          !!m.skeleton &&
          boneKey(m) === key0 &&
          !!m.geometry.getAttribute('skinIndex') &&
          !!m.geometry.getAttribute('skinWeight')
      );
    const pos: number[] = [];
    const nor: number[] = [];
    const si: number[] = [];
    const sw: number[] = [];
    const col: number[] = [];
    const buckets: { mat: any; start: number; count: number }[] = [];
    if (sameRig) {
      for (const mesh of srcMeshes) {
        const geo = mesh.geometry as THREE.BufferGeometry;
        const p = geo.getAttribute('position') as THREE.BufferAttribute;
        const n = geo.getAttribute('normal') as THREE.BufferAttribute;
        const aS = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
        const aW = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
        const idx = geo.getIndex();
        const count = idx ? idx.count : p.count;
        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
        const c = mat?.color ?? new THREE.Color(0.8, 0.8, 0.8);
        const start = pos.length / 3;
        for (let k = 0; k < count; k++) {
          const vi = idx ? idx.getX(k) : k;
          pos.push(p.getX(vi), p.getY(vi), p.getZ(vi));
          nor.push(n.getX(vi), n.getY(vi), n.getZ(vi));
          si.push(aS.getX(vi), aS.getY(vi), aS.getZ(vi), aS.getW(vi));
          sw.push(aW.getX(vi), aW.getY(vi), aW.getZ(vi), aW.getW(vi));
          col.push(c.r, c.g, c.b);
        }
        buckets.push({ mat, start, count });
      }
      const mgeo = new THREE.BufferGeometry();
      mgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mgeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      mgeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      mgeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      mgeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 });
      mmat.name = 'humanMerged';
      const merged = new THREE.SkinnedMesh(mgeo, mmat);
      merged.name = 'humanMerged';
      merged.bind(skeleton, first.bindMatrix);
      merged.bindMode = first.bindMode;
      merged.frustumCulled = false;
      merged.castShadow = true;
      merged.receiveShadow = true;
      const parent = first.parent || model;
      parent.add(merged);
      for (const mesh of srcMeshes) if (mesh.parent) mesh.parent.remove(mesh);
      mergedInfo = { mesh: merged, geo: mgeo, buckets };
    }
  }
  // height variation per variant: 1.65 m .. 1.88 m around the 1.78 m base
  const hVar = fixedSize ? 1 : 0.93 + ((hashStr((look?.key ?? '') + (variant ?? 0)) % 100) / 100) * 0.12;
  model.scale.setScalar(asset.scale * hVar);
  root._obj.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const all = getHumanClips();
  const p = asset.prefix;
  const mk = (suffix: string, loop: boolean) => {
    const clip = asset.clips.find((c) => c.name === p + suffix) ?? all.get(p + suffix);
    if (!clip) return null;
    const a = mixer.clipAction(clip);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = !loop;
    return a;
  };
  const actions = {
    idle: mk('Idle', true),
    walk: mk('Walk', true),
    run: mk('Run', true),
    sprint: mk('Run', true),
    punch: mk('Punch', false),
    // aim and hit are procedural bone overlays (no clips in these packs): alias the idle clip
    aim: mk('Idle', true),
    hit: null,
  };
  if (actions.idle) actions.idle.play();

  // placeholder nodes so existing code that references limbs keeps working
  const torso = tinyHidden('torso', s, root);
  const head = tinyHidden('head', s, root);
  torso.position.set(0, 1.0, 0);
  head.position.set(0, 1.6, 0);
  const gun = tinyHidden('handGun', s, root);
  gun.setEnabled(false);
  const node = (name: string) => tinyHidden(name, s, root);
  const bones: Record<string, THREE.Object3D | null> = {};
  // glTF loaders sanitise bone names (dots become underscores / drop out), so match on letters only
  const byNorm = new Map<string, THREE.Object3D>();
  model.traverse((o) => {
    const k = (o.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (k && !byNorm.has(k)) byNorm.set(k, o);
  });
  for (const n of [
    'Torso', 'Abdomen', 'Hips', 'Head', 'Neck',
    'UpperArm.L', 'UpperArm.R', 'LowerArm.L', 'LowerArm.R', 'Shoulder.L', 'Shoulder.R',
    'UpperLeg.L', 'UpperLeg.R', 'LowerLeg.L', 'LowerLeg.R',
  ]) {
    const norm = n.toLowerCase().replace(/[^a-z0-9]/g, '');
    bones[n] = byNorm.get(norm) ?? null;
  }
  const human: any = {
    root,
    model,
    mats,
    bones,
    torso,
    head,
    hair: torso,
    face: torso,
    gun,
    armP: node('armP'),
    armN: node('armN'),
    elbowP: node('elbowP'),
    elbowN: node('elbowN'),
    legP: node('legP'),
    legN: node('legN'),
    kneeP: node('kneeP'),
    kneeN: node('kneeN'),
    footP: node('footP'),
    footN: node('footN'),
    look,
    mixer,
    actions,
    cur: 'idle',
    aiming: false,
    gltf: true,
    assetKey: asset.key,
    heightScale: asset.scale * hVar,
    merged: mergedInfo,
  };
  root._obj.add(gun._obj);
  tintHuman(human, look);
  applyMergedColors(human);
  return human;
}

function play(h: any, name: string, once = false): void {
  const a = h.actions?.[name];
  if (!a) return;
  if (h.cur === name && !once) return;
  const prev = h.actions?.[h.cur];
  if (prev && prev !== a) prev.fadeOut(0.12);
  h.cur = name;
  a.reset();
  a.fadeIn(0.12);
  a.play();
}

/* ---------------- procedural bone overlay (aim, guard, flinch) ---------------- */
const _ax = new THREE.Vector3();
const _aq = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _t = new THREE.Quaternion();

/** Rotate a bone around a character-local axis (x = right/left hinge, y = up, z = forward). */
function rotBone(h: any, name: string, ax: number, ay: number, az: number, angle: number): void {
  const b = h.bones?.[name] as THREE.Object3D | null;
  if (!b || !b.parent || !h.model) return;
  h.model.getWorldQuaternion(_aq);
  _ax.set(ax, ay, az).applyQuaternion(_aq).normalize();
  b.parent.getWorldQuaternion(_pq);
  _q.setFromAxisAngle(_ax, angle);
  // local' = parentWorld^-1 * worldDelta * parentWorld * local
  _t.copy(_pq).invert().multiply(_q).multiply(_pq);
  b.quaternion.premultiply(_t);
}

function aimOverlay(h: any, guard: number): void {
  // both arms raised forward, right arm straighter, head steady
  rotBone(h, 'UpperArm.R', 1, 0, 0, -1.25 - guard * 0.1);
  rotBone(h, 'LowerArm.R', 1, 0, 0, -0.18 * (1 - guard * 0.5));
  rotBone(h, 'UpperArm.L', 1, 0, 0, -1.38);
  rotBone(h, 'LowerArm.L', 1, 0, 0, -0.55 + guard * 0.2);
  rotBone(h, 'Torso', 0, 1, 0, guard * 0.12);
  rotBone(h, 'Head', 1, 0, 0, 0.08);
}

function flinchOverlay(h: any, k: number): void {
  rotBone(h, 'Torso', 1, 0, 0, -0.42 * k);
  rotBone(h, 'Head', 1, 0, 0, -0.3 * k);
  rotBone(h, 'UpperArm.L', 0, 0, 1, -0.25 * k);
  rotBone(h, 'UpperArm.R', 0, 0, 1, 0.25 * k);
}

export function poseModelHuman(h: any, phase: number, amount: number, run = false): void {
  if (!h.mixer || h._animSkip) return;
  if (h.aiming) {
    h.mixer.update(1 / 60);
    h.model?.updateMatrixWorld(true);
    aimOverlay(h, 0);
    return;
  }
  if (h.cur === 'punch' && h.actions.punch && h.actions.punch.isRunning()) {
    h.mixer.update(1 / 60);
    return;
  }
  const name = amount < 0.08 ? 'idle' : run ? (amount > 0.85 ? 'sprint' : 'run') : 'walk';
  play(h, name);
  if (h.actions[name]) h.actions[name].timeScale = name === 'sprint' ? 1.22 : 1;
  h.mixer.update(1 / 60);
}

export function poseAimModelHuman(h: any, aim: boolean, armed = true): void {
  if (!h.mixer || h._animSkip) return;
  if (aim && armed) {
    h.aiming = true;
    if (h.cur !== 'idle' && h.cur !== 'walk' && h.cur !== 'run') play(h, 'idle');
    h.mixer.update(1 / 60);
    h.model?.updateMatrixWorld(true);
    aimOverlay(h, 0);
  } else {
    h.aiming = false;
    if (h.cur === 'aim') play(h, 'idle');
    h.mixer.update(1 / 60);
  }
}

export function posePunchModelHuman(h: any, t: number): void {
  if (!h.mixer || h._animSkip) return;
  if (t <= 0.02 || h.cur !== 'punch') play(h, 'punch', true);
  h.mixer.update(1 / 60);
}

export function poseFightModelHuman(h: any): void {
  if (!h.mixer || h._animSkip) return;
  h.aiming = true;
  if (h.cur !== 'idle' && h.cur !== 'walk' && h.cur !== 'run') play(h, 'idle');
  h.mixer.update(1 / 60);
  h.model?.updateMatrixWorld(true);
  aimOverlay(h, 1);
}

/** Overlay a hit flinch on top of the current clip. k = 1 at impact, fading to 0. */
export function applyFlinchModelHuman(h: any, k: number): void {
  if (!h.mixer || h._animSkip) return;
  h.mixer.update(1 / 60);
  if (k > 0.05) {
    h.model?.updateMatrixWorld(true);
    flinchOverlay(h, Math.min(1, k));
  }
}
