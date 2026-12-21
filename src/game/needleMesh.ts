/* Needle Engine scene-graph layer: transforms, meshes, materials binding and procedural mesh builders.
   Game coordinates (left-handed) are written straight into three.js objects; the scene root mirrors X. */
import * as THREE from 'three';
import { Vector3, Vector4 } from './needleMath';
import { Scene, StandardMaterial } from './needleCore';

const placeholderMat = new THREE.MeshBasicMaterial({ color: 0x808080 });
/** Material for hidden-but-parent nodes: the node's own geometry is skipped, its children still render. */
const hiddenMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

let nextId = 1;

export class TransformNode {
  id: number;
  name: string;
  scene: Scene;
  position = new Vector3();
  rotation = new Vector3();
  scaling = new Vector3(1, 1, 1);
  rotationQuaternion: { x: number; y: number; z: number; w: number } | null = null;
  billboardMode = 0;
  _obj: THREE.Object3D;
  _parentNode: TransformNode | null = null;
  _enabled = true;
  _castShadow = false;

  constructor(name: string, scene: Scene, obj?: THREE.Object3D) {
    this.id = nextId++;
    this.name = name;
    this.scene = scene;
    this._obj = obj ?? new THREE.Group();
    this._obj.name = name;
    scene.root.add(this._obj);
    scene.nodes.add(this);
  }

  get parent(): TransformNode | null {
    return this._parentNode;
  }

  set parent(p: TransformNode | null) {
    this.setParent(p);
  }

  setParent(p: TransformNode | null): void {
    if (this._parentNode === p) return;
    const target = p ? p._obj : this.scene.root;
    target.add(this._obj);
    this._parentNode = p;
  }

  setEnabled(v: boolean): void {
    this._enabled = v;
    this._applyEnabled();
  }

  get isEnabled(): boolean {
    return this._enabled;
  }

  _applyEnabled(): void {
    this._obj.visible = this._enabled;
  }

  freezeWorldMatrix(): void {
    /* transforms are pushed every frame; nothing to freeze */
  }

  _syncTransform(): void {
    const o = this._obj;
    const p = this.position;
    o.position.set(p.x, p.y, p.z);
    const s = this.scaling;
    o.scale.set(s.x, s.y, s.z);
    if (this.billboardMode && this.scene.activeCamera) {
      this._obj.quaternion.copy(this.scene.activeCamera.three.quaternion);
    } else if (this.rotationQuaternion) {
      const q = this.rotationQuaternion;
      o.quaternion.set(q.x, q.y, q.z, q.w);
    } else {
      const r = this.rotation;
      o.rotation.order = 'YXZ';
      o.rotation.set(r.x, r.y, r.z);
    }
  }

  _sync(): void {
    this._syncTransform();
  }

  getChildMeshes(): Mesh[] {
    const out: Mesh[] = [];
    for (const n of this.scene.nodes) {
      const node = n as unknown as TransformNode;
      if (node instanceof Mesh && node !== (this as unknown as TransformNode) && this._isAncestorOf(node)) out.push(node);
    }
    return out;
  }

  private _isAncestorOf(node: TransformNode): boolean {
    let p: TransformNode | null = node._parentNode;
    while (p) {
      if (p === (this as unknown as TransformNode)) return true;
      p = p._parentNode;
    }
    return false;
  }

  dispose(_disposeMaterialAndTextures = false, disposeGeometry = true): void {
    // remove this node and all descendants from the scene registry
    const kill = new Set<TransformNode>();
    const walk = (n: TransformNode) => {
      kill.add(n);
      for (const c of this.scene.nodes) {
        const cn = c as unknown as TransformNode;
        if (cn._parentNode === n) walk(cn);
      }
    };
    walk(this as unknown as TransformNode);
    for (const k of kill) {
      if (k instanceof Mesh && disposeGeometry) {
        try {
          k.geometry.dispose();
        } catch {
          /* ignore */
        }
      }
      k.scene.nodes.delete(k as unknown as { _sync(): void });
    }
    if (this._obj.parent) this._obj.parent.remove(this._obj);
    this._parentNode = null;
  }
}

export class Mesh extends TransformNode {
  static BILLBOARDMODE_ALL = 7;
  static BACKSIDE = 1;
  static NO_CAP = 0;

  geometry: THREE.BufferGeometry;
  isVisible = true;
  isPickable = true;
  receiveShadows = false;
  applyFog = true;
  infiniteDistance = false;
  renderingGroupId = 0;
  _threeMesh: THREE.Mesh;
  _materialRef: StandardMaterial | StandardMaterial[] | null = null;
  _materials: (StandardMaterial | null)[] = [];
  private _selfHidden = false;

  constructor(name: string, scene: Scene, geometry: THREE.BufferGeometry) {
    super(name, scene);
    scene.root.remove(this._obj);
    this.geometry = geometry;
    this._threeMesh = new THREE.Mesh(geometry, placeholderMat);
    this._threeMesh.name = name;
    this._obj = this._threeMesh;
    scene.root.add(this._obj);
  }

  get material(): StandardMaterial | StandardMaterial[] | null {
    return this._materialRef;
  }

  set material(m: StandardMaterial | StandardMaterial[] | null) {
    this._materialRef = m;
    this._materials = Array.isArray(m) ? m.slice() : [m];
    this._bindMaterial();
  }

  _bindMaterial(): void {
    if (Array.isArray(this._materialRef)) {
      this._threeMesh.material = this._materials.map((x) => (x && x.three ? x.three : placeholderMat));
    } else {
      const m = this._materials[0];
      this._threeMesh.material = m && m.three ? m.three : placeholderMat;
    }
    const shadow = this._threeMesh as THREE.Mesh & { _gvhMats?: unknown };
    if (shadow._gvhMats === undefined) shadow._gvhMats = this._materials;
  }

  _applyEnabled(): void {
    this._obj.visible = this._enabled && this.isVisible;
  }

  _sync(): void {
    this._syncTransform();
    const tm = this._threeMesh;
    if (this.infiniteDistance) {
      // sky dome: keep it centred on the camera and inside the far plane
      const cam = this.scene.activeCamera;
      if (cam) {
        tm.position.set(cam.position.x, cam.position.y, cam.position.z);
        tm.scale.setScalar(this.scaling.x * 0.3);
      }
      tm.frustumCulled = false;
    }
    // `setEnabled(false)` hides the whole subtree; `isVisible = false` hides only this mesh
    // (rig roots are invisible collision boxes that carry visible child parts).
    tm.visible = this._enabled;
    if (!this.isVisible) {
      if (!this._selfHidden) {
        this._selfHidden = true;
        tm.material = hiddenMat;
      }
    } else if (this._selfHidden) {
      this._selfHidden = false;
      this._bindMaterial();
    }
    tm.castShadow = !!this._castShadow;
    tm.receiveShadow = this.receiveShadows;
  }

  /** Align the local +Z axis with the target point (game coordinates). */
  lookAt(to: Vector3): void {
    const dx = to.x - this.position.x;
    const dy = to.y - this.position.y;
    const dz = to.z - this.position.z;
    const l = Math.hypot(dx, dy, dz) || 1;
    this.rotationQuaternion = null;
    this.rotation.set(-Math.asin(Math.max(-1, Math.min(1, dy / l))), Math.atan2(dx, dz), 0);
  }

  getVerticesData(kind: string): number[] | null {
    const attr = kind === 'uv' ? this.geometry.attributes.uv : kind === 'position' ? this.geometry.attributes.position : kind === 'normal' ? this.geometry.attributes.normal : null;
    if (!attr) return null;
    return Array.from(attr.array as ArrayLike<number>);
  }

  updateVerticesData(kind: string, data: number[]): void {
    if (kind === 'uv') {
      this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data, 2));
      const attr = this.geometry.attributes.uv as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
  }

  /** Bake the current local transform into the geometry (game coordinates) and reset it. */
  bakeCurrentTransformIntoVertices(): void {
    const p = this.position;
    const s = this.scaling;
    const r = this.rotation;
    const m = new THREE.Matrix4();
    if (this.rotationQuaternion) {
      const q = this.rotationQuaternion;
      m.compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion(q.x, q.y, q.z, q.w), new THREE.Vector3(s.x, s.y, s.z));
    } else {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.x, r.y, r.z, 'YXZ'));
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(s.x, s.y, s.z));
    }
    this.geometry.applyMatrix4(m);
    this.position.set(0, 0, 0);
    this.rotation.set(0, 0, 0);
    this.scaling.set(1, 1, 1);
    this.rotationQuaternion = null;
  }

  clone(name?: string): Mesh {
    const m = new Mesh(name ?? this.name, this.scene, this.geometry);
    m.isVisible = this.isVisible;
    m.isPickable = this.isPickable;
    m.receiveShadows = this.receiveShadows;
    m._castShadow = this._castShadow;
    m.billboardMode = this.billboardMode;
    m.position.copyFrom(this.position);
    m.rotation.copyFrom(this.rotation);
    m.scaling.copyFrom(this.scaling);
    if (this.rotationQuaternion) m.rotationQuaternion = { ...this.rotationQuaternion };
    const mat = this._materialRef;
    if (Array.isArray(mat)) m.material = mat.slice();
    else m.material = mat;
    return m;
  }

  /** Merge several meshes (with different materials) into one multi-material mesh. */
  static MergeMeshes(meshes: Mesh[], disposeSource = true, _allow32 = true, _sub?: unknown, _subdivide = false, _multi = true): Mesh | null {
    if (!meshes || meshes.length === 0) return null;
    const scene = meshes[0].scene;
    const mats: (StandardMaterial | null)[] = [];
    const pos: number[] = [];
    const nor: number[] = [];
    const uvs: number[] = [];
    const groups: { start: number; count: number; mat: number }[] = [];
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (const src of meshes) {
      if (src.rotationQuaternion) {
        const rq = src.rotationQuaternion;
        q.set(rq.x, rq.y, rq.z, rq.w);
      } else {
        e.set(src.rotation.x, src.rotation.y, src.rotation.z, 'YXZ');
        q.setFromEuler(e);
      }
      v.set(src.position.x, src.position.y, src.position.z);
      s.set(src.scaling.x, src.scaling.y, src.scaling.z);
      m4.compose(v, q, s);
      const g = src.geometry.clone();
      const nonIdx = g.index ? g.toNonIndexed() : g;
      nonIdx.applyMatrix4(m4);
      const aPos = nonIdx.attributes.position;
      const aNor = nonIdx.attributes.normal;
      const aUv = nonIdx.attributes.uv;
      const count = aPos.count;
      const start = pos.length / 3;
      for (let i = 0; i < count; i++) {
        pos.push(aPos.getX(i), aPos.getY(i), aPos.getZ(i));
        if (aNor) nor.push(aNor.getX(i), aNor.getY(i), aNor.getZ(i));
        else nor.push(0, 1, 0);
        if (aUv) uvs.push(aUv.getX(i), aUv.getY(i));
        else uvs.push(0, 0);
      }
      let mat = src._materials.length ? src._materials[0] : null;
      // a merged source with several materials: keep only its first for simplicity
      if (!mat && src._materials.length > 1) mat = src._materials[0];
      let mi = mats.indexOf(mat);
      if (mi < 0) {
        mi = mats.length;
        mats.push(mat);
      }
      groups.push({ start, count, mat: mi });
      if (nonIdx !== g) nonIdx.dispose();
      g.dispose();
      if (disposeSource) src.dispose(false, true);
    }
    // merge adjacent groups with the same material
    const merged: { start: number; count: number; mat: number }[] = [];
    for (const gr of groups) {
      const last = merged[merged.length - 1];
      if (last && last.mat === gr.mat && last.start + last.count === gr.start) last.count += gr.count;
      else merged.push({ ...gr });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (merged.length > 1) {
      for (const gr of merged) geo.addGroup(gr.start, gr.count, gr.mat);
    }
    geo.computeBoundingSphere();
    const out = new Mesh('merged', scene, geo);
    out.material = mats.length === 1 ? mats[0] : (mats as StandardMaterial[]);
    out.isPickable = false;
    return out;
  }
}

/* ------------------------------------------------------------------ */
/* Mesh builders                                                       */
/* ------------------------------------------------------------------ */

type Opts = Record<string, unknown>;
function num(v: unknown, d: number): number {
  return typeof v === 'number' && isFinite(v) ? v : d;
}
function finish(name: string, scene: Scene, geo: THREE.BufferGeometry): Mesh {
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return new Mesh(name, scene, geo);
}

// game box face order: [front(-Z), back(+Z), right(+X), left(-X), top(+Y), bottom(-Y)]
// three BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
const BOX_FACE_MAP = [5, 4, 0, 1, 2, 3];
function applyFaceUV(geo: THREE.BufferGeometry, faceUV: Vector4[]): void {
  const attr = geo.attributes.uv as THREE.BufferAttribute;
  for (let g = 0; g < 6; g++) {
    const rect = faceUV[g];
    if (!rect) continue;
    const tf = BOX_FACE_MAP[g];
    for (let k = 0; k < 4; k++) {
      const idx = tf * 4 + k;
      const u = attr.getX(idx);
      const v = attr.getY(idx);
      attr.setXY(idx, rect.x + u * (rect.z - rect.x), rect.y + v * (rect.w - rect.y));
    }
  }
  attr.needsUpdate = true;
}

function makeBox(name: string, opts: Opts, scene: Scene): Mesh {
  const w = num(opts.width, 1);
  const h = num(opts.height, 1);
  const d = num(opts.depth, 1);
  const geo = new THREE.BoxGeometry(w, h, d);
  const faceUV = opts.faceUV as Vector4[] | undefined;
  if (Array.isArray(faceUV) && faceUV.length >= 6) applyFaceUV(geo, faceUV);
  // single material for the whole box
  geo.clearGroups();
  return finish(name, scene, geo);
}

function makeCylinder(name: string, opts: Opts, scene: Scene): Mesh {
  const tess = Math.max(3, Math.round(num(opts.tessellation, 24)));
  const h = num(opts.height, 2);
  const base = num(opts.diameter, 1);
  const dt = typeof opts.diameterTop === 'number' ? (opts.diameterTop as number) : base;
  const db = typeof opts.diameterBottom === 'number' ? (opts.diameterBottom as number) : base;
  const openEnded = opts.cap === 0;
  const arc = num(opts.arc, 1);
  const geo = new THREE.CylinderGeometry(dt / 2, db / 2, h, tess, 1, openEnded, 0, Math.PI * 2 * arc);
  return finish(name, scene, geo);
}

function makeSphere(name: string, opts: Opts, scene: Scene): Mesh {
  const seg = Math.max(3, Math.round(num(opts.segments, 16)));
  const dx = num(opts.diameterX, num(opts.diameter, 1));
  const dy = num(opts.diameterY, num(opts.diameter, 1));
  const dz = num(opts.diameterZ, num(opts.diameter, 1));
  const geo = new THREE.SphereGeometry(0.5, Math.max(6, Math.min(48, seg * 2)), Math.max(4, Math.min(32, seg)));
  geo.scale(dx, dy, dz);
  return finish(name, scene, geo);
}

function makePlane(name: string, opts: Opts, scene: Scene): Mesh {
  const w = num(opts.width, num(opts.size, 1));
  const h = num(opts.height, num(opts.size, 1));
  const geo = new THREE.PlaneGeometry(w, h);
  // default plane faces -Z in game space (same as before)
  geo.rotateY(Math.PI);
  return finish(name, scene, geo);
}

function makeGround(name: string, opts: Opts, scene: Scene): Mesh {
  const w = num(opts.width, 1);
  const h = num(opts.height, 1);
  const geo = new THREE.PlaneGeometry(w, h);
  geo.rotateX(-Math.PI / 2);
  return finish(name, scene, geo);
}

function makeTorus(name: string, opts: Opts, scene: Scene): Mesh {
  const dia = num(opts.diameter, 1);
  const th = num(opts.thickness, 0.2);
  const tess = Math.max(6, Math.round(num(opts.tessellation, 24)));
  const geo = new THREE.TorusGeometry(Math.max(0.01, dia / 2 - th / 2), th / 2, 10, tess);
  geo.rotateX(-Math.PI / 2);
  return finish(name, scene, geo);
}

export const MeshBuilder = {
  CreateBox: makeBox,
  CreateCylinder: makeCylinder,
  CreateSphere: makeSphere,
  CreatePlane: makePlane,
  CreateGround: makeGround,
  CreateTorus: makeTorus,
};
