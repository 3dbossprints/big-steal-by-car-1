/* Dynamic weather: rain streaks, ground splashes and wind-blown papers.
   One LineSegments and one Points object for the rain (no per-drop meshes), so it stays cheap. */
import * as THREE from 'three';
import { groundY } from './constants';
import type { Scene } from './needle';
import { createSplashTexture } from './textures';

interface Paper {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  phase: number;
  life: number;
}

export class Weather {
  /** 0 = dry, 1 = heavy rain. */
  rain = 0.02;
  private target = 0.0;
  private hold = 45;
  private step = 0;
  windX = 1.9;
  windZ = 0.5;
  private windT = 0;
  private low: boolean;
  private drops: THREE.LineSegments;
  private dropMat: THREE.LineBasicMaterial;
  private pos: Float32Array;
  private dx: Float32Array;
  private dy: Float32Array;
  private dz: Float32Array;
  private dspd: Float32Array;
  private count: number;
  private splashes: THREE.Points;
  private splashMat: THREE.PointsMaterial;
  private spPos: Float32Array;
  private spLife: Float32Array;
  private spMax: Float32Array;
  private spCount: number;
  private spAcc = 0;
  private papers: THREE.InstancedMesh;
  private paperList: Paper[] = [];
  private paperMat: THREE.MeshBasicMaterial;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v3 = new THREE.Vector3();
  private s3 = new THREE.Vector3();
  private e = new THREE.Euler();

  constructor(scene: Scene, low: boolean) {
    this.low = low;
    const maxDrops = low ? 800 : 1900;
    this.count = maxDrops;
    this.pos = new Float32Array(maxDrops * 6);
    this.dx = new Float32Array(maxDrops);
    this.dy = new Float32Array(maxDrops);
    this.dz = new Float32Array(maxDrops);
    this.dspd = new Float32Array(maxDrops);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    this.dropMat = new THREE.LineBasicMaterial({
      color: 0xb9cdea,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.drops = new THREE.LineSegments(geo, this.dropMat);
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 5;
    this.drops.visible = false;
    scene.root.add(this.drops);
    for (let i = 0; i < maxDrops; i++) {
      this.dx[i] = (Math.random() - 0.5) * 92;
      this.dz[i] = (Math.random() - 0.5) * 92;
      this.dy[i] = 1 + Math.random() * 22;
      this.dspd[i] = 20 + Math.random() * 12;
    }

    // splashes
    this.spCount = low ? 14 : 38;
    this.spPos = new Float32Array(this.spCount * 3);
    this.spLife = new Float32Array(this.spCount);
    this.spMax = new Float32Array(this.spCount);
    for (let i = 0; i < this.spCount; i++) {
      this.spPos[i * 3 + 1] = -50;
      this.spLife[i] = 0;
      this.spMax[i] = 1;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.spPos, 3));
    sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    const st = createSplashTexture(scene);
    this.splashMat = new THREE.PointsMaterial({
      map: st.tex,
      size: 0.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xdfe9ff,
    });
    this.splashes = new THREE.Points(sg, this.splashMat);
    this.splashes.frustumCulled = false;
    this.splashes.renderOrder = 4;
    this.splashes.visible = false;
    scene.root.add(this.splashes);

    // wind-blown papers / leaves
    const pn = low ? 5 : 12;
    const pg = new THREE.PlaneGeometry(0.34, 0.24);
    this.paperMat = new THREE.MeshBasicMaterial({ color: 0xd8d2c2, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    this.papers = new THREE.InstancedMesh(pg, this.paperMat, pn);
    this.papers.frustumCulled = false;
    this.papers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < pn; i++) {
      this.paperList.push({ x: (Math.random() - 0.5) * 70, y: 0.2, z: (Math.random() - 0.5) * 70, vx: 0, vz: 0, spin: 1 + Math.random() * 2, phase: Math.random() * 6, life: Math.random() * 8 });
      this.m4.makeTranslation(0, -60, 0);
      this.papers.setMatrixAt(i, this.m4);
    }
    scene.root.add(this.papers);
  }

  /** Advance the weather. Returns the current rain amount (0..1). */
  update(dt: number, night: number, fx: number, fz: number, camY = 3): number {
    void night;
    // ---------------- weather cycle
    this.hold -= dt;
    if (this.hold <= 0) {
      // clear -> drizzle -> shower -> downpour -> easing -> dry
      const table = [0, 0.28, 0.62, 0.9, 1, 0.7, 0.35, 0.12, 0];
      this.step = (this.step + 1) % table.length;
      this.target = table[this.step];
      this.hold = 26 + Math.random() * 34;
    }
    const rate = this.target > this.rain ? 0.028 : 0.018;
    this.rain += Math.max(-rate * dt, Math.min(rate * dt, this.target - this.rain));
    const rain = this.rain;

    // ---------------- wind drifts slowly
    this.windT += dt;
    const wx = this.windX + Math.sin(this.windT * 0.31) * 0.9;
    const wz = this.windZ + Math.cos(this.windT * 0.23) * 0.7;

    // ---------------- rain streaks
    const dropsOn = rain > 0.04;
    this.drops.visible = dropsOn;
    if (dropsOn) {
      const active = Math.floor(this.count * Math.min(1, rain * 1.25));
      const speedK = 1 + rain * 0.35;
      const len = 0.42 + rain * 0.34;
      for (let i = 0; i < this.count; i++) {
        if (i >= active) {
          this.pos[i * 6 + 1] = -100;
          this.pos[i * 6 + 4] = -100;
          continue;
        }
        let y = this.dy[i] - this.dspd[i] * speedK * dt;
        let x = this.dx[i] + wx * dt * 1.6;
        let z = this.dz[i] + wz * dt * 1.6;
        if (y < 0 || Math.abs(x) > 46 || Math.abs(z) > 46) {
          x = (Math.random() - 0.5) * 90;
          z = (Math.random() - 0.5) * 90;
          y = 18 + Math.random() * 8;
        }
        this.dx[i] = x;
        this.dy[i] = y;
        this.dz[i] = z;
        const px = fx + x;
        const py = camY - 2 + y;
        const pz = fz + z;
        const l = len / 24;
        const o = i * 6;
        this.pos[o] = px;
        this.pos[o + 1] = py;
        this.pos[o + 2] = pz;
        this.pos[o + 3] = px - wx * l;
        this.pos[o + 4] = py + len;
        this.pos[o + 5] = pz - wz * l;
      }
      (this.drops.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.dropMat.opacity = 0.22 + rain * 0.26;
    }

    // ---------------- splashes on the ground
    const splOn = rain > 0.12;
    this.splashes.visible = splOn;
    if (splOn) {
      this.spAcc += dt * (this.low ? 18 : 46) * rain;
      let spawn = Math.floor(this.spAcc);
      this.spAcc -= spawn;
      for (let i = 0; i < this.spCount; i++) {
        if (spawn > 0 && this.spLife[i] <= 0) {
          spawn--;
          const a = Math.random() * Math.PI * 2;
          const r = 1.5 + Math.pow(Math.random(), 0.7) * 24;
          const x = fx + Math.cos(a) * r;
          const z = fz + Math.sin(a) * r;
          this.spPos[i * 3] = x;
          this.spPos[i * 3 + 1] = groundY(x, z) + 0.06;
          this.spPos[i * 3 + 2] = z;
          this.spMax[i] = 0.32 + Math.random() * 0.22;
          this.spLife[i] = this.spMax[i];
        }
        if (this.spLife[i] > 0) {
          this.spLife[i] -= dt;
          if (this.spLife[i] <= 0) this.spPos[i * 3 + 1] = -50;
        }
      }
      (this.splashes.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.splashMat.opacity = 0.35 + rain * 0.45;
      this.splashMat.size = 0.32 + rain * 0.26;
    }

    // ---------------- wind-blown papers
    const windK = 0.35 + rain * 0.9 + 0.45 * Math.abs(Math.sin(this.windT * 0.31));
    for (let i = 0; i < this.paperList.length; i++) {
      const p = this.paperList[i];
      p.life -= dt;
      if (p.life <= 0 || Math.abs(p.x - fx) > 55 || Math.abs(p.z - fz) > 55) {
        const a = Math.random() * Math.PI * 2;
        const r = 6 + Math.random() * 34;
        p.x = fx + Math.cos(a) * r;
        p.z = fz + Math.sin(a) * r;
        p.y = groundY(p.x, p.z) + 0.05 + Math.random() * 0.1;
        p.vx = 0;
        p.vz = 0;
        p.life = 7 + Math.random() * 9;
        p.phase = Math.random() * 6;
      }
      p.vx += ((wx * windK - p.vx) * 1.4) * dt;
      p.vz += ((wz * windK - p.vz) * 1.4) * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.phase += dt * p.spin;
      const lift = Math.max(0, Math.sin(p.phase * 0.9)) * (0.25 + 0.55 * Math.abs(p.vx) * 0.2);
      const gy = groundY(p.x, p.z) + 0.04;
      p.y += (gy + lift - p.y) * Math.min(1, 3 * dt);
      this.e.set(Math.sin(p.phase * 1.3) * 0.9, p.phase * 0.7, Math.cos(p.phase) * 0.7);
      this.q.setFromEuler(this.e);
      this.v3.set(p.x, p.y, p.z);
      this.s3.set(1, 1, 1);
      this.m4.compose(this.v3, this.q, this.s3);
      this.papers.setMatrixAt(i, this.m4);
    }
    this.papers.instanceMatrix.needsUpdate = true;
    return rain;
  }
}
