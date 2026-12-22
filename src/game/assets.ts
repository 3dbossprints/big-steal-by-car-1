/* Loads the CC0 glTF models and PBR textures in public/assets (see CREDITS.md). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface VehicleAsset {
  scene: THREE.Group;
  bounds: { x: number; y: number; z: number };
}

export interface HumanAsset {
  key: string;
  sex: 'm' | 'f';
  prefix: string;
  scale: number;
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

export interface TextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

interface Loaded {
  vehicles: Map<string, VehicleAsset>;
  humans: HumanAsset[];
  humanClips: Map<string, THREE.AnimationClip>;
  tex: Map<string, TextureSet>;
}

const A: Loaded = { vehicles: new Map(), humans: [], humanClips: new Map(), tex: new Map() };
let loading: Promise<void> | null = null;

const VEHICLE_URLS: Record<string, string> = {
  sedan: '/assets/models/cars/sedan.glb',
  sports: '/assets/models/cars/sports.glb',
  suv: '/assets/models/cars/suv.glb',
  van: '/assets/models/cars/van.glb',
  police: '/assets/models/cars/police.glb',
  exotic: '/assets/models/cars/exotic.glb',
  taxi: '/assets/models/cars/taxi.glb',
  gt: '/assets/models/cars/exotic.glb',
};

/** Quaternius Animated Men + Animated Women (CC0 1.0). scale = scaleFor178m from public/assets/manifest.json. */
export const PEOPLE: { key: string; sex: 'm' | 'f'; prefix: string; scale: number }[] = [
  { key: 'male_casual', sex: 'm', prefix: 'Man_', scale: 0.368 },
  { key: 'male_shirt', sex: 'm', prefix: 'Man_', scale: 0.368 },
  { key: 'male_suit', sex: 'm', prefix: 'Man_', scale: 0.368 },
  { key: 'male_longsleeve', sex: 'm', prefix: 'Man_', scale: 0.368 },
  { key: 'female_casual', sex: 'f', prefix: 'Female_', scale: 0.382 },
  { key: 'female_alternative', sex: 'f', prefix: 'Female_', scale: 0.383 },
  { key: 'female_dress', sex: 'f', prefix: 'Female_', scale: 0.38 },
  { key: 'female_tanktop', sex: 'f', prefix: 'Female_', scale: 0.38 },
];
const LOW_PEOPLE = new Set(['male_casual', 'male_shirt', 'female_casual', 'female_alternative']);

const TEXTURES = ['asphalt', 'pavement', 'brick', 'concrete'];

function loadTexture(loader: THREE.TextureLoader, url: string, srgb: boolean): Promise<THREE.Texture> {
  return loader.loadAsync(url).then((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

async function loadTextureSet(loader: THREE.TextureLoader, name: string, quality: 'high' | 'low'): Promise<TextureSet> {
  const q = quality === 'high' ? 'high' : 'low';
  const base = `/assets/textures/${name}/${q}/`;
  const [map, normalMap, roughnessMap] = await Promise.all([
    loadTexture(loader, base + 'diff.jpg', true),
    loadTexture(loader, base + 'nor.jpg', false),
    loadTexture(loader, base + 'rough.jpg', false),
  ]);
  return { map, normalMap, roughnessMap };
}

export function loadGameAssets(quality: 'high' | 'low'): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    const gltf = new GLTFLoader();
    const tex = new THREE.TextureLoader();
    // cars: all 7 types (low and high use the same lightweight GLBs)
    const carKinds = ['sedan', 'sports', 'suv', 'van', 'police', 'exotic', 'taxi'];
    const people = quality === 'high' ? PEOPLE : PEOPLE.filter((p) => LOW_PEOPLE.has(p.key));
    await Promise.all([
      ...carKinds.map(async (k) => {
        try {
          const g = await gltf.loadAsync(VEHICLE_URLS[k]);
          const scene = g.scene;
          scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(scene);
          const size = box.getSize(new THREE.Vector3());
          A.vehicles.set(k, { scene, bounds: { x: size.x, y: size.y, z: size.z } });
        } catch (e) {
          console.warn('[GVH] car model failed', k, e);
        }
      }),
      ...people.map(async (p) => {
        const url = `/assets/models/people/${quality === 'high' ? '' : 'low/'}${p.key}.glb`;
        try {
          const g = await gltf.loadAsync(url);
          A.humans.push({ key: p.key, sex: p.sex, prefix: p.prefix, scale: p.scale, scene: g.scene, clips: g.animations });
          for (const clip of g.animations) if (!A.humanClips.has(clip.name)) A.humanClips.set(clip.name, clip);
        } catch (e) {
          console.warn('[GVH] human model failed', url, e);
        }
      }),
      ...TEXTURES.map(async (name) => {
        try {
          A.tex.set(name, await loadTextureSet(tex, name, quality));
        } catch (e) {
          console.warn('[GVH] texture set failed', name, e);
        }
      }),
    ]);
  })();
  return loading;
}

export function getVehicleAsset(kind: string): VehicleAsset | null {
  return A.vehicles.get(kind) ?? null;
}

export function getHumanAssets(): HumanAsset[] {
  return A.humans;
}

export function getHumanClips(): Map<string, THREE.AnimationClip> {
  return A.humanClips;
}

export function getTextureSet(name: string): TextureSet | null {
  return A.tex.get(name) ?? null;
}

/** Wrap a loaded three texture so the game's StandardMaterial can bind it. */
export function asGameTexture(t: THREE.Texture): any {
  return { tex: t, hasAlpha: false, _apply() {} };
}

/** Clone a cached texture set with its own repeat/offset. */
export function textureVariant(name: string, repeatX: number, repeatY: number): TextureSet | null {
  const s = A.tex.get(name);
  if (!s) return null;
  const clone = (t: THREE.Texture) => {
    const c = t.clone();
    c.needsUpdate = true;
    c.wrapS = THREE.RepeatWrapping;
    c.wrapT = THREE.RepeatWrapping;
    c.repeat.set(repeatX, repeatY);
    return c;
  };
  return { map: clone(s.map), normalMap: clone(s.normalMap), roughnessMap: clone(s.roughnessMap) };
}
