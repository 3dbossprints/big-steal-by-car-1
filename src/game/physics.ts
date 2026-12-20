import { HavokPlugin, Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Scene, Vector3 } from '@babylonjs/core';
import HavokPhysics from '@babylonjs/havok';
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import { BOUND } from './constants';

/** Thin wrapper around the Havok physics plugin (dynamic street props and knocked pedestrians). */
export class Physics {
  ready = false;
  plugin: HavokPlugin | null = null;
  scene: Scene | null = null;
  error: string | null = null;

  async init(scene: Scene): Promise<boolean> {
    this.scene = scene;
    try {
      const hk = await HavokPhysics({ locateFile: () => havokWasmUrl });
      this.plugin = new HavokPlugin(true, hk);
      scene.enablePhysics(new Vector3(0, -9.81, 0), this.plugin);
      const pe = scene.getPhysicsEngine();
      pe?.setTimeStep(1 / 60);
      // static floor so props land on the street
      const floor = MeshBuilder.CreateBox('physicsFloor', { width: (BOUND + 12) * 2, height: 0.6, depth: (BOUND + 12) * 2 }, scene);
      floor.position.y = -0.3;
      floor.isVisible = false;
      floor.isPickable = false;
      new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0, friction: 0.8, restitution: 0.1 }, scene);
      this.ready = true;
      return true;
    } catch (e) {
      console.warn('[GVH] Havok physics unavailable, using fallback prop motion.', e);
      this.error = String(e);
      this.ready = false;
      return false;
    }
  }

  addBox(scene: Scene, mesh: Mesh, mass: number, shape: PhysicsShapeType = PhysicsShapeType.BOX, friction = 0.7, restitution = 0.2): PhysicsAggregate | null {
    if (!this.ready) return null;
    try {
      return new PhysicsAggregate(mesh, shape, { mass, friction, restitution }, scene);
    } catch (e) {
      console.warn('[GVH] physics aggregate failed', e);
      return null;
    }
  }

  impulse(agg: PhysicsAggregate, x: number, y: number, z: number, px = 0, py = 0, pz = 0) {
    try {
      agg.body.applyImpulse(new Vector3(x, y, z), new Vector3(px, py, pz));
    } catch {
      /* body may be disposed */
    }
  }

  angularImpulse(agg: PhysicsAggregate, x: number, y: number, z: number) {
    try {
      agg.body.applyAngularImpulse(new Vector3(x, y, z));
    } catch {
      /* ignore */
    }
  }

  disposeAgg(agg: PhysicsAggregate | null) {
    if (!agg) return;
    try {
      agg.dispose();
    } catch {
      /* ignore */
    }
  }
}
