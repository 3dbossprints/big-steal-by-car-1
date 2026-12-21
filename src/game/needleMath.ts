/* Small math helpers used by the game layer. Same numeric conventions as the old code
   (left-handed game world: +X right, +Y up, +Z forward). The renderer layer mirrors X. */

export class Vector3 {
  constructor(public x = 0, public y = 0, public z = 0) {}
  set(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  setAll(v: number): this {
    this.x = this.y = this.z = v;
    return this;
  }
  copyFrom(v: { x: number; y: number; z: number }): this {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  clone(): Vector3 {
    return new Vector3(this.x, this.y, this.z);
  }
  add(v: { x: number; y: number; z: number }): Vector3 {
    return new Vector3(this.x + v.x, this.y + v.y, this.z + v.z);
  }
  addInPlace(v: { x: number; y: number; z: number }): this {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  subtract(v: { x: number; y: number; z: number }): Vector3 {
    return new Vector3(this.x - v.x, this.y - v.y, this.z - v.z);
  }
  scale(s: number): Vector3 {
    return new Vector3(this.x * s, this.y * s, this.z * s);
  }
  scaleInPlace(s: number): this {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }
  length(): number {
    return Math.hypot(this.x, this.y, this.z);
  }
  normalize(): this {
    const l = this.length() || 1;
    this.x /= l;
    this.y /= l;
    this.z /= l;
    return this;
  }
  /** Project a game-world point to render pixels. `tm` carries the active camera. */
  static Project(v: Vector3, _world: unknown, tm: { project?: (p: Vector3, vp: unknown) => Vector3 }, vp: unknown): Vector3 {
    if (tm && tm.project) return tm.project(v, vp);
    return v.clone();
  }
}

export class Vector4 {
  constructor(public x = 0, public y = 0, public z = 0, public w = 0) {}
}

export class Color3 {
  constructor(public r = 0, public g = 0, public b = 0) {}
  set(r: number, g: number, b: number): this {
    this.r = r;
    this.g = g;
    this.b = b;
    return this;
  }
  clone(): Color3 {
    return new Color3(this.r, this.g, this.b);
  }
  copyFrom(v: { r: number; g: number; b: number }): this {
    this.r = v.r;
    this.g = v.g;
    this.b = v.b;
    return this;
  }
  scale(s: number): Color3 {
    return new Color3(this.r * s, this.g * s, this.b * s);
  }
  static FromHexString(hex: string): Color3 {
    const h = (hex || '#000').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16) || 0;
    return new Color3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
}

export class Color4 {
  constructor(public r = 0, public g = 0, public b = 0, public a = 1) {}
  set(r: number, g: number, b: number, a: number): this {
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
    return this;
  }
}
