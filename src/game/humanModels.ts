/* Animated CC0 glTF humans (KayKit Adventurers) for the player, pedestrians and cops. */
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Mesh, MeshBuilder } from './needle';
import { getHumanAssets, getHumanClips } from './assets';

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0);
}

function tinyHidden(name: string, scene: any, parent: any): Mesh {
  const m = new Mesh(name, scene, new THREE.BoxGeometry(0.01, 0.01, 0.01));
  m.isVisible = false;
  m.isPickable = false;
  m.parent = parent;
  return m;
}

export function createModelHuman(factory: any, look: any, variant: number | undefined, fixedSize: boolean): any {
  const list = getHumanAssets();
  if (!list.length) return null;
  const idx = (hashStr(look.key) + (variant ?? 0)) % list.length;
  const asset = list[idx];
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
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    }
  });
  const scale = 0.7 * (fixedSize ? 1 : 0.93 + ((hashStr(look.key + (variant ?? 0)) % 100) / 100) * 0.12);
  model.scale.setScalar(scale);
  root._obj.add(model);

  const mixer = new THREE.AnimationMixer(model);
  const all = getHumanClips();
  const mk = (name: string, loop: boolean) => {
    const clip = asset.clips.find((c) => c.name === name) ?? all.get(name);
    if (!clip) return null;
    const a = mixer.clipAction(clip);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = !loop;
    return a;
  };
  const actions = {
    idle: mk('Idle', true),
    walk: mk('Walking_A', true),
    run: mk('Running_A', true),
    sprint: mk('Running_B', true),
    aim: mk('1H_Ranged_Aiming', true),
    shoot: mk('1H_Ranged_Shoot', false),
    punch: mk('Unarmed_Melee_Attack_Punch_A', false),
    hit: mk('Hit_A', false),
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
  const human: any = {
    root,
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
  };
  root._obj.add(gun._obj);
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

export function poseModelHuman(h: any, phase: number, amount: number, run = false): void {
  if (!h.mixer) return;
  if (h.aiming) {
    h.mixer.update(1 / 60);
    return;
  }
  if (h.cur === 'punch' && h.actions.punch && h.actions.punch.isRunning()) {
    h.mixer.update(1 / 60);
    return;
  }
  const name = amount < 0.08 ? 'idle' : run ? (amount > 0.85 ? 'sprint' : 'run') : 'walk';
  play(h, name);
  h.mixer.update(1 / 60);
}

export function poseAimModelHuman(h: any, aim: boolean, armed = true): void {
  if (!h.mixer) return;
  if (aim && armed) {
    h.aiming = true;
    play(h, 'aim');
    h.mixer.update(1 / 60);
  } else {
    h.aiming = false;
    if (h.cur === 'aim') play(h, 'idle');
    h.mixer.update(1 / 60);
  }
}

export function posePunchModelHuman(h: any, t: number): void {
  if (!h.mixer) return;
  if (t <= 0.02 || h.cur !== 'punch') {
    play(h, 'punch', true);
  }
  h.mixer.update(1 / 60);
}

export function poseFightModelHuman(h: any): void {
  if (!h.mixer) return;
  if (h.cur !== 'aim') play(h, 'aim');
  h.mixer.update(1 / 60);
}

export function applyFlinchModelHuman(h: any, k: number): void {
  if (!h.mixer) return;
  if (k > 0.15 && h.cur !== 'hit' && h.cur !== 'aim') {
    play(h, 'hit', true);
  }
  h.mixer.update(1 / 60);
}
