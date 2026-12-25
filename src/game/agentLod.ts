/* Pass 10 crowd scaling and LOD.
 *
 * Three tiers per pedestrian:
 *   tier 0 near  - full skinned model, animation every frame, casts shadows
 *   tier 1 mid   - full model, animation every other frame (handled in PedSystem with _animSkip)
 *   tier 2 far   - skinned model hidden, one instanced billboard silhouette
 * Traffic cars get the same treatment: a full model near, an instanced billboard further out.
 * Billboards are two InstancedMeshes (people, cars): two draw calls for every distant agent.
 */
import * as THREE from 'three';
import type { Ped } from './actors';
import type { Car } from './car';

function makePedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 128);
  // soft contact shadow
  const sh = g.createRadialGradient(32, 122, 2, 32, 122, 26);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(32, 122, 24, 6, 0, 0, 6.3);
  g.fill();
  // legs
  g.fillStyle = '#9a9a9a';
  g.beginPath();
  g.moveTo(23, 72);
  g.lineTo(31, 72);
  g.lineTo(29, 118);
  g.lineTo(23, 118);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(33, 72);
  g.lineTo(41, 72);
  g.lineTo(41, 118);
  g.lineTo(35, 118);
  g.closePath();
  g.fill();
  // torso / coat
  const tor = g.createLinearGradient(0, 38, 0, 80);
  tor.addColorStop(0, '#ffffff');
  tor.addColorStop(0.6, '#e4e4e4');
  tor.addColorStop(1, '#c4c4c4');
  g.fillStyle = tor;
  g.beginPath();
  g.moveTo(20, 41);
  g.quadraticCurveTo(32, 34, 44, 41);
  g.lineTo(43, 76);
  g.lineTo(21, 76);
  g.closePath();
  g.fill();
  // arms
  g.fillStyle = '#d6d6d6';
  g.fillRect(14, 43, 6, 32);
  g.fillRect(44, 43, 6, 32);
  // head
  g.fillStyle = '#f6e6d8';
  g.beginPath();
  g.arc(32, 22, 10, 0, 6.3);
  g.fill();
  // hair cap
  g.fillStyle = '#5d5148';
  g.beginPath();
  g.arc(32, 19, 10.2, Math.PI * 1.02, Math.PI * 1.98);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCarTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 64);
  // shadow
  const sh = g.createRadialGradient(64, 56, 4, 64, 56, 54);
  sh.addColorStop(0, 'rgba(0,0,0,0.55)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(0, 40, 128, 24);
  // body (3/4 view)
  const body = g.createLinearGradient(0, 22, 0, 52);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(1, '#bdbdbd');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(10, 46);
  g.lineTo(14, 34);
  g.lineTo(36, 30);
  g.lineTo(46, 18);
  g.lineTo(86, 18);
  g.lineTo(98, 30);
  g.lineTo(116, 34);
  g.lineTo(120, 46);
  g.closePath();
  g.fill();
  // cabin glass
  g.fillStyle = '#3c4652';
  g.beginPath();
  g.moveTo(48, 21);
  g.lineTo(84, 21);
  g.lineTo(92, 30);
  g.lineTo(43, 30);
  g.closePath();
  g.fill();
  // wheels
  g.fillStyle = '#14161a';
  for (const wx of [34, 98]) {
    g.beginPath();
    g.arc(wx, 47, 9, 0, 6.3);
    g.fill();
  }
  g.fillStyle = '#8b9098';
  for (const wx of [34, 98]) {
    g.beginPath();
    g.arc(wx, 47, 3.4, 0, 6.3);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const tmpObj = new THREE.Object3D();
const tmpCol = new THREE.Color();

export interface LodThresholds {
  pedNear: number;
  pedFar: number;
  pedMax: number;
  carFar: number;
  carMax: number;
  pedCap: number;
  carCap: number;
}

export class AgentLod {
  thresholds: LodThresholds;
  private sceneRoot: THREE.Object3D;
  private pedMesh: THREE.InstancedMesh | null = null;
  private carMesh: THREE.InstancedMesh | null = null;
  stats = { near: 0, mid: 0, far: 0, pedBillboards: 0, carBillboards: 0, pedModels: 0, carModels: 0 };

  constructor(scene: any, quality: 'high' | 'low') {
    this.sceneRoot = scene.root as THREE.Object3D;
    this.thresholds =
      quality === 'high'
        ? { pedNear: 32, pedFar: 86, pedMax: 215, carFar: 96, carMax: 270, pedCap: 96, carCap: 72 }
        : { pedNear: 26, pedFar: 64, pedMax: 195, carFar: 76, carMax: 260, pedCap: 72, carCap: 48 };
    try {
      const t = this.thresholds;
      const pedMat = new THREE.MeshBasicMaterial({ map: makePedTexture(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: true, fog: true });
      pedMat.name = 'lodPedMat';
      const pedGeo = new THREE.PlaneGeometry(1, 1.78);
      this.pedMesh = new THREE.InstancedMesh(pedGeo, pedMat, t.pedCap);
      this.pedMesh.name = 'lodPedBillboards';
      this.pedMesh.frustumCulled = false;
      this.pedMesh.count = 0;
      this.pedMesh.castShadow = false;
      this.pedMesh.receiveShadow = false;
      this.sceneRoot.add(this.pedMesh);
      const carMat = new THREE.MeshBasicMaterial({ map: makeCarTexture(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, depthWrite: true, fog: true });
      carMat.name = 'lodCarMat';
      const carGeo = new THREE.PlaneGeometry(4.7, 2.35);
      this.carMesh = new THREE.InstancedMesh(carGeo, carMat, t.carCap);
      this.carMesh.name = 'lodCarBillboards';
      this.carMesh.frustumCulled = false;
      this.carMesh.count = 0;
      this.carMesh.castShadow = false;
      this.carMesh.receiveShadow = false;
      this.sceneRoot.add(this.carMesh);
    } catch {
      this.pedMesh = null;
      this.carMesh = null;
    }
  }

  /** Update LOD tiers + billboard instances. Returns true when the traffic car should hide its full model. */
  update(peds: Ped[], cars: Car[], camX: number, camZ: number): void {
    const t = this.thresholds;
    let near = 0, mid = 0, far = 0;
    let pi = 0;
    const pm = this.pedMesh;
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      if (!p.active) {
        p.lodTier = 2;
        continue;
      }
      const d = Math.hypot(p.x - camX, p.z - camZ);
      const tier = d < t.pedNear ? 0 : d < t.pedFar ? 1 : 2;
      p.lodTier = tier;
      if (tier === 0) near++;
      else if (tier === 1) mid++;
      else {
        far++;
        if (pm && pi < t.pedCap && d < t.pedMax && p.state !== 'down' && !p.dead) {
          tmpObj.position.set(p.x, p.y + 0.9, p.z);
          tmpObj.rotation.set(0, Math.atan2(camX - p.x, camZ - p.z), 0);
          tmpObj.scale.set(0.72, 1, 1);
          tmpObj.updateMatrix();
          pm.setMatrixAt(pi, tmpObj.matrix);
          const hex = p.look?.shirt || '#8a8f99';
          tmpCol.set(hex);
          // slightly darker pants/torso mix so the silhouette does not glow
          tmpCol.multiplyScalar(0.82);
          pm.setColorAt(pi, tmpCol);
          pi++;
        }
      }
    }
    if (pm) {
      pm.count = pi;
      pm.visible = pi > 0;
      if (pi > 0) {
        pm.instanceMatrix.needsUpdate = true;
        if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
      }
    }
    // traffic cars: full model near, billboard far
    let ci = 0;
    let carModels = 0;
    const cm = this.carMesh;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c.isPlayer) continue;
      if (c.ai !== 'traffic' && c.role !== 'traffic') continue;
      const d = Math.hypot(c.x - camX, c.z - camZ);
      const hidden = d > t.carFar;
      if (!hidden) carModels++;
      if (cm && hidden && ci < t.carCap && d < t.carMax && !c.wrecked) {
        tmpObj.position.set(c.x, 0.95, c.z);
        tmpObj.rotation.set(0, Math.atan2(camX - c.x, camZ - c.z) + 0.45, 0);
        const big = c.spec.kind === 'bus' || c.spec.kind === 'lorry';
        tmpObj.scale.set(big ? 1.55 : 1, big ? 1.35 : 1, 1);
        tmpObj.updateMatrix();
        cm.setMatrixAt(ci, tmpObj.matrix);
        tmpCol.set(c.color || '#8a9099');
        tmpCol.multiplyScalar(0.86);
        cm.setColorAt(ci, tmpCol);
        ci++;
      }
      (c as any)._lodHide = hidden;
    }
    if (cm) {
      cm.count = ci;
      cm.visible = ci > 0;
      if (ci > 0) {
        cm.instanceMatrix.needsUpdate = true;
        if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
      }
    }
    this.stats.near = near;
    this.stats.mid = mid;
    this.stats.far = far;
    this.stats.pedBillboards = pi;
    this.stats.carBillboards = ci;
    this.stats.pedModels = near + mid;
    this.stats.carModels = carModels;
  }

  dispose(): void {
    for (const m of [this.pedMesh, this.carMesh]) {
      if (!m) continue;
      if (m.parent) m.parent.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    this.pedMesh = null;
    this.carMesh = null;
  }
}
