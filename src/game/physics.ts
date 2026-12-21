import type { Mesh } from './needleMesh';
import type { Scene } from './needleCore';
import { wrapAngle } from './constants';

/**
 * Lightweight rigid-body motion for street props and knocked-down people.
 * It runs inside the Needle Engine frame loop (no external physics engine needed).
 */
export interface PhysicsAggregate {
  node: Mesh;
  mass: number;
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  centerOff: number;
  halfH: number;
  inertia: number;
  friction: number;
  restitution: number;
  ground: number;
  asleep: boolean;
}

export class Physics {
  ready = false;
  error: string | null = null;
  scene: Scene | null = null;
  bodies: PhysicsAggregate[] = [];

  async init(scene: Scene): Promise<boolean> {
    this.scene = scene;
    scene.engine.physics = this;
    this.ready = true;
    return true;
  }

  addBox(scene: Scene, mesh: Mesh, mass: number, _shape?: number, friction = 0.7, restitution = 0.2): PhysicsAggregate | null {
    if (!this.ready) return null;
    try {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox;
      const minY = bb ? bb.min.y : -0.5;
      const maxY = bb ? bb.max.y : 0.5;
      const halfH = Math.max(0.1, (maxY - minY) / 2);
      const centerOff = (maxY + minY) / 2;
      // start the quaternion from the node's current Euler rotation (YXZ)
      const rx = mesh.rotation.x;
      const ry = mesh.rotation.y;
      const rz = mesh.rotation.z;
      const cx = Math.cos(rx / 2);
      const sx = Math.sin(rx / 2);
      const cy = Math.cos(ry / 2);
      const sy = Math.sin(ry / 2);
      const cz = Math.cos(rz / 2);
      const sz = Math.sin(rz / 2);
      // q = qy * qx * qz  (YXZ order)
      const qx1 = cx * sz + sx * cz;
      const qy1 = sy * cx + cy * sx * sz - cy * sx * sz; // placeholder, overwritten below
      void qy1;
      // multiply qy * (qx * qz)
      const ax = cx * sz + sx * cz;
      const ay = sx * cz - cx * sz;
      const az = cx * cz - sx * sz;
      const aw = cx * cz + sx * sz;
      const qx = cy * ax + sy * az;
      const qy = cy * ay + sy * aw;
      const qz = -sy * ay + cy * az;
      const qw = cy * aw - sy * ax;
      void qx1;
      const body: PhysicsAggregate = {
        node: mesh,
        mass: Math.max(0.2, mass),
        vx: 0,
        vy: 0,
        vz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
        qx,
        qy,
        qz,
        qw,
        centerOff,
        halfH,
        inertia: Math.max(0.4, mass * Math.max(0.16, halfH * halfH) * 0.4),
        friction,
        restitution,
        ground: Math.max(0, groundAt(scene, mesh.position.x, mesh.position.z)),
        asleep: false,
      };
      this.bodies.push(body);
      return body;
    } catch (e) {
      console.warn('[GVH] physics body failed', e);
      return null;
    }
  }

  impulse(agg: PhysicsAggregate, x: number, y: number, z: number, _px = 0, _py = 0, _pz = 0): void {
    if (!agg) return;
    agg.vx += x / agg.mass;
    agg.vy += y / agg.mass;
    agg.vz += z / agg.mass;
    agg.asleep = false;
  }

  angularImpulse(agg: PhysicsAggregate, x: number, y: number, z: number): void {
    if (!agg) return;
    agg.wx += x / agg.inertia;
    agg.wy += y / agg.inertia;
    agg.wz += z / agg.inertia;
    agg.asleep = false;
  }

  disposeAgg(agg: PhysicsAggregate | null): void {
    if (!agg) return;
    const i = this.bodies.indexOf(agg);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  step(dt: number): void {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.asleep) continue;
      // gravity and linear motion
      b.vy -= 22 * dt;
      b.node.position.x += b.vx * dt;
      b.node.position.y += b.vy * dt;
      b.node.position.z += b.vz * dt;
      // keep bodies within the map edge
      const lim = 395;
      if (b.node.position.x > lim) {
        b.node.position.x = lim;
        b.vx = 0;
      } else if (b.node.position.x < -lim) {
        b.node.position.x = -lim;
        b.vx = 0;
      }
      if (b.node.position.z > lim) {
        b.node.position.z = lim;
        b.vz = 0;
      } else if (b.node.position.z < -lim) {
        b.node.position.z = -lim;
        b.vz = 0;
      }
      // spin
      if (b.wx || b.wy || b.wz) {
        // q += 0.5 * w * q * dt
        const hx = 0.5 * dt * b.wx;
        const hy = 0.5 * dt * b.wy;
        const hz = 0.5 * dt * b.wz;
        const nx = b.qx + (hx * b.qw + hy * b.qz - hz * b.qy);
        const ny = b.qy + (hy * b.qw + hz * b.qx - hx * b.qz);
        const nz = b.qz + (hz * b.qw + hx * b.qy - hy * b.qx);
        const nw = b.qw - (hx * b.qx + hy * b.qy + hz * b.qz);
        const l = Math.hypot(nx, ny, nz, nw) || 1;
        b.qx = nx / l;
        b.qy = ny / l;
        b.qz = nz / l;
        b.qw = nw / l;
        const damp = Math.exp(-2.2 * dt);
        b.wx *= damp;
        b.wy *= damp;
        b.wz *= damp;
        if (Math.abs(b.wx) + Math.abs(b.wy) + Math.abs(b.wz) < 0.05) {
          b.wx = b.wy = b.wz = 0;
        }
        b.node.rotationQuaternion = { x: b.qx, y: b.qy, z: b.qz, w: b.qw };
      }
      // floor contact
      const restY = b.ground + b.halfH - b.centerOff;
      if (b.node.position.y < restY) {
        b.node.position.y = restY;
        if (b.vy < 0) b.vy = Math.abs(b.vy) > 2.2 ? -b.vy * b.restitution : 0;
        const fr = Math.exp(-b.friction * 6 * dt);
        b.vx *= fr;
        b.vz *= fr;
        b.wx *= Math.exp(-4 * dt);
        b.wy *= Math.exp(-3 * dt);
        b.wz *= Math.exp(-4 * dt);
        if (Math.abs(b.vx) + Math.abs(b.vz) < 0.05) b.vx = b.vz = 0;
      }
      // rest
      if (b.node.position.y <= restY + 0.001 && Math.abs(b.vy) < 0.05 && b.vx === 0 && b.vz === 0 && b.wx === 0 && b.wy === 0 && b.wz === 0) {
        b.asleep = true;
      }
    }
  }
}

function groundAt(scene: Scene, x: number, z: number): number {
  return Math.abs(x) > 364 && Math.abs(z) > 364 ? 0.14 : 0;
}

void wrapAngle;
