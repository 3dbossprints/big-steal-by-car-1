import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
} from '@babylonjs/core';
import { createBloodSplatTexture, createPuffTexture } from './skins';
import { makeRng } from './rng';

interface Tracer {
  mesh: Mesh;
  life: number;
  max: number;
}

interface Puff {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  grav: number;
}

interface Shell {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  spin: number;
}

interface Decal {
  mesh: Mesh;
  life: number;
  max: number;
}

/**
 * All weapon and gore effects: tracers, muzzle flashes, shell casings,
 * blood mist, sparks and blood decals on the ground. Pooled meshes only.
 */
export class CombatFx {
  private tracers: Tracer[] = [];
  private muzzle: { mesh: Mesh; life: number }[] = [];
  private blood: Puff[] = [];
  private sparks: Puff[] = [];
  private shells: Shell[] = [];
  private decals: Decal[] = [];
  private tracerMat: StandardMaterial;
  private flashMat: StandardMaterial;
  private bloodMat: StandardMaterial;
  private sparkMat: StandardMaterial;
  private shellMat: StandardMaterial;
  private splatMats: StandardMaterial[] = [];
  private rng = makeRng(9001);
  private tracerIdx = 0;
  private bloodIdx = 0;
  private sparkIdx = 0;
  private shellIdx = 0;
  private decalIdx = 0;
  private muzzleIdx = 0;
  bloodEnabled = true;
  counts = { tracers: 0, blood: 0, decals: 0, shells: 0, muzzle: 0, sparks: 0 };

  constructor(private scene: Scene, low = false) {
    this.tracerMat = new StandardMaterial('fxTracer', scene);
    this.tracerMat.disableLighting = true;
    this.tracerMat.emissiveColor = new Color3(4.2, 3.4, 1.4);
    this.tracerMat.diffuseColor = new Color3(0, 0, 0);
    this.tracerMat.specularColor = new Color3(0, 0, 0);

    this.flashMat = new StandardMaterial('fxFlash', scene);
    this.flashMat.disableLighting = true;
    this.flashMat.emissiveTexture = createPuffTexture(scene, '#ffd27a');
    this.flashMat.opacityTexture = this.flashMat.emissiveTexture;
    this.flashMat.emissiveColor = new Color3(4, 2.6, 0.9);
    this.flashMat.diffuseColor = new Color3(0, 0, 0);
    this.flashMat.specularColor = new Color3(0, 0, 0);
    this.flashMat.disableDepthWrite = true;

    this.bloodMat = new StandardMaterial('fxBlood', scene);
    this.bloodMat.disableLighting = true;
    this.bloodMat.emissiveTexture = createPuffTexture(scene, '#b3111b');
    this.bloodMat.opacityTexture = this.bloodMat.emissiveTexture;
    this.bloodMat.emissiveColor = new Color3(1.25, 0.16, 0.14);
    this.bloodMat.diffuseColor = new Color3(0, 0, 0);
    this.bloodMat.specularColor = new Color3(0, 0, 0);
    this.bloodMat.disableDepthWrite = true;

    this.sparkMat = new StandardMaterial('fxSpark', scene);
    this.sparkMat.disableLighting = true;
    this.sparkMat.emissiveTexture = createPuffTexture(scene, '#ffe2a0');
    this.sparkMat.opacityTexture = this.sparkMat.emissiveTexture;
    this.sparkMat.emissiveColor = new Color3(3.2, 2.4, 1.2);
    this.sparkMat.diffuseColor = new Color3(0, 0, 0);
    this.sparkMat.specularColor = new Color3(0, 0, 0);
    this.sparkMat.disableDepthWrite = true;

    this.shellMat = new StandardMaterial('fxShell', scene);
    this.shellMat.diffuseColor = new Color3(0.85, 0.62, 0.22);
    this.shellMat.emissiveColor = new Color3(0.3, 0.2, 0.05);
    this.shellMat.specularColor = new Color3(1, 0.9, 0.6);
    this.shellMat.specularPower = 90;

    const splat = low ? 2 : 4;
    for (let i = 0; i < splat; i++) {
      const m = new StandardMaterial('fxSplat' + i, scene);
      const tex: Texture = createBloodSplatTexture(scene, 300 + i * 17);
      m.diffuseTexture = tex;
      m.emissiveTexture = tex;
      m.emissiveColor = new Color3(0.32, 0.02, 0.02);
      m.diffuseColor = new Color3(0.55, 0.55, 0.55);
      m.specularColor = new Color3(0.25, 0.1, 0.1);
      m.useAlphaFromDiffuseTexture = true;
      m.backFaceCulling = false;
      m.disableDepthWrite = true;
      this.splatMats.push(m);
    }

    const nTracer = low ? 10 : 18;
    for (let i = 0; i < nTracer; i++) {
      const m = MeshBuilder.CreateBox('fxTracer' + i, { width: 0.03, height: 0.03, depth: 1 }, scene);
      m.material = this.tracerMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.tracers.push({ mesh: m, life: 0, max: 0.07 });
    }
    const nFlash = 5;
    for (let i = 0; i < nFlash; i++) {
      const p = MeshBuilder.CreatePlane('fxFlash' + i, { size: 0.55 }, scene);
      p.material = this.flashMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.muzzle.push({ mesh: p, life: 0 });
    }
    const nBlood = low ? 40 : 90;
    for (let i = 0; i < nBlood; i++) {
      const p = MeshBuilder.CreatePlane('fxBlood' + i, { size: 1 }, scene);
      p.material = this.bloodMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.blood.push({ mesh: p, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.12, grav: 12 });
    }
    const nSpark = low ? 10 : 20;
    for (let i = 0; i < nSpark; i++) {
      const p = MeshBuilder.CreatePlane('fxSpark' + i, { size: 1 }, scene);
      p.material = this.sparkMat;
      p.billboardMode = Mesh.BILLBOARDMODE_ALL;
      p.isPickable = false;
      p.setEnabled(false);
      this.sparks.push({ mesh: p, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.08, grav: 14 });
    }
    const nShell = 20;
    for (let i = 0; i < nShell; i++) {
      const m = MeshBuilder.CreateCylinder('fxShell' + i, { diameter: 0.022, height: 0.05, tessellation: 6 }, scene);
      m.material = this.shellMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.shells.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, spin: 0 });
    }
    const nDecal = low ? 24 : 48;
    for (let i = 0; i < nDecal; i++) {
      const g = MeshBuilder.CreateGround('fxDecal' + i, { width: 1, height: 1 }, scene);
      g.material = this.splatMats[i % this.splatMats.length];
      g.isPickable = false;
      g.setEnabled(false);
      g.position.y = 0.025 + i * 0.0006;
      this.decals.push({ mesh: g, life: 0, max: 45 });
    }
  }

  /** Bullet trail from the muzzle to the impact point. */
  tracer(from: Vector3, to: Vector3) {
    const t = this.tracers[this.tracerIdx++ % this.tracers.length];
    const dir = to.subtract(from);
    const len = dir.length();
    if (len < 0.05) return;
    t.mesh.position.copyFrom(from).addInPlace(dir.scale(0.5));
    t.mesh.lookAt(to);
    t.mesh.scaling.set(1, 1, len);
    t.mesh.setEnabled(true);
    t.life = t.max;
    this.counts.tracers++;
  }

  muzzleFlash(pos: Vector3, big = false) {
    const f = this.muzzle[this.muzzleIdx++ % this.muzzle.length];
    f.mesh.position.copyFrom(pos);
    const s = big ? 1.6 : 1.1;
    f.mesh.scaling.set(s, s, s);
    f.mesh.setEnabled(true);
    f.life = 0.055;
    this.counts.muzzle++;
    // a few forward sparks
    for (let i = 0; i < (big ? 3 : 2); i++) {
      const p = this.sparks[this.sparkIdx++ % this.sparks.length];
      p.mesh.position.copyFrom(pos);
      p.vx = (this.rng.next() - 0.5) * 4;
      p.vy = this.rng.next() * 2;
      p.vz = (this.rng.next() - 0.5) * 4;
      p.life = p.max = 0.09 + this.rng.next() * 0.05;
      p.size = 0.1;
      p.grav = 2;
      p.mesh.setEnabled(true);
    }
  }

  shell(pos: Vector3, rightX: number, rightZ: number, fwdX = 0, fwdZ = 0) {
    const s = this.shells[this.shellIdx++ % this.shells.length];
    s.mesh.position.copyFrom(pos);
    s.vx = rightX * (1.8 + this.rng.next() * 1.4) + fwdX * 0.8;
    s.vy = 2 + this.rng.next() * 1.4;
    s.vz = rightZ * (1.8 + this.rng.next() * 1.4) + fwdZ * 0.8;
    s.life = 2.4;
    s.spin = 10 + this.rng.next() * 14;
    s.mesh.setEnabled(true);
    this.counts.shells++;
  }

  /** Red mist burst at a hit point. heavy = bigger splatter. */
  bloodBurst(pos: Vector3, dirX: number, dirZ: number, heavy = false) {
    if (!this.bloodEnabled) return;
    const n = heavy ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const p = this.blood[this.bloodIdx++ % this.blood.length];
      p.mesh.position.copyFrom(pos);
      p.mesh.position.x += (this.rng.next() - 0.5) * 0.3;
      p.mesh.position.y += (this.rng.next() - 0.5) * 0.5;
      p.mesh.position.z += (this.rng.next() - 0.5) * 0.3;
      const sp = heavy ? 3.2 : 2.2;
      p.vx = dirX * sp * (0.4 + this.rng.next()) + (this.rng.next() - 0.5) * 2.2;
      p.vy = 0.6 + this.rng.next() * (heavy ? 2.6 : 1.8);
      p.vz = dirZ * sp * (0.4 + this.rng.next()) + (this.rng.next() - 0.5) * 2.2;
      p.life = p.max = 0.35 + this.rng.next() * 0.35;
      p.size = (heavy ? 0.16 : 0.11) * (0.7 + this.rng.next() * 0.7);
      p.grav = 9;
      p.mesh.setEnabled(true);
    }
    this.counts.blood += n;
  }

  sparkBurst(pos: Vector3, n = 6) {
    for (let i = 0; i < n; i++) {
      const p = this.sparks[this.sparkIdx++ % this.sparks.length];
      p.mesh.position.copyFrom(pos);
      p.vx = (this.rng.next() - 0.5) * 6;
      p.vy = this.rng.next() * 3.5;
      p.vz = (this.rng.next() - 0.5) * 6;
      p.life = p.max = 0.14 + this.rng.next() * 0.16;
      p.size = 0.09 + this.rng.next() * 0.05;
      p.grav = 12;
      p.mesh.setEnabled(true);
    }
    this.counts.sparks += n;
  }

  /** Blood pool on the ground. */
  bloodDecal(x: number, z: number, size = 1.4, groundY = 0) {
    if (!this.bloodEnabled) return;
    const d = this.decals[this.decalIdx++ % this.decals.length];
    d.mesh.position.x = x;
    d.mesh.position.z = z;
    d.mesh.position.y = groundY + 0.028 + (this.decalIdx % 40) * 0.0004;
    d.mesh.rotation.y = this.rng.next() * Math.PI * 2;
    const s = size * (0.8 + this.rng.next() * 0.6);
    d.mesh.scaling.set(s, 1, s);
    d.mesh.setEnabled(true);
    d.life = d.max;
    this.counts.decals++;
  }

  update(dt: number) {
    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) t.mesh.setEnabled(false);
    }
    for (const f of this.muzzle) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) f.mesh.setEnabled(false);
    }
    const step = (arr: Puff[]) => {
      for (const p of arr) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.setEnabled(false);
          continue;
        }
        p.vy -= p.grav * dt;
        const pos = p.mesh.position;
        pos.x += p.vx * dt;
        pos.y += p.vy * dt;
        pos.z += p.vz * dt;
        if (pos.y < 0.03) {
          pos.y = 0.03;
          p.vy = 0;
          p.vx *= 0.5;
          p.vz *= 0.5;
        }
        const k = p.life / p.max;
        p.mesh.scaling.set(p.size * (1.6 - k * 0.6), p.size * (1.6 - k * 0.6), 1);
      }
    };
    step(this.blood);
    step(this.sparks);
    for (const s of this.shells) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.setEnabled(false);
        continue;
      }
      s.vy -= 14 * dt;
      const pos = s.mesh.position;
      pos.x += s.vx * dt;
      pos.y += s.vy * dt;
      pos.z += s.vz * dt;
      s.mesh.rotation.x += s.spin * dt;
      s.mesh.rotation.z += s.spin * 0.4 * dt;
      if (pos.y < 0.03) {
        pos.y = 0.03;
        s.vy = Math.abs(s.vy) * 0.3;
        s.vx *= 0.5;
        s.vz *= 0.5;
        s.spin *= 0.5;
      }
    }
    for (const d of this.decals) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) d.mesh.setEnabled(false);
    }
  }
}
