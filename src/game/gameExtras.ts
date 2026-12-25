/* Part of the Game class (pickups, cash drops, kills, combat effects). Mixed into Game in game.ts. */
import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  FreeCamera,
  GlowLayer,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  PhysicsShapeType,
  type PhysicsAggregate,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from './needle';
import { BOUND, DAY_LENGTH, HALF, LANE, NODES, P, START_HOUR, angleLerp, clamp, nodePos, wrapAngle } from './constants';
import { CarFactory, NO_INPUT, type Car, type CarInput, type CarKind, type CarRole } from './car';
import { Player, PedSystem, HumanFactory, type Ped, type PedDirector } from './actors';
import { WEAPONS, WEAPON_ORDER, freshArsenal, type Arsenal, type WeaponId } from './weapons';
import { CombatFx } from './combat';
import { Hud2d, type Hud2dBar } from './hud2d';
import { createNeonTexture } from './textures';
import { Environment } from './env';
import { Input } from './input';
import { Minimap } from './minimap';
import { JOBS, MissionSystem, type MissionHost } from './missions';
import { Physics } from './physics';
import { GameAudio } from './audio';
import { makeRng, type Rng } from './rng';
import { DIRS, aiDriveTo, driveRing, driveRamp, driveTraffic, placeRingCar, placeRampCar, placeTrafficCar, ringPoint, type AiContext } from './traffic';
import { nearestRoad, randomRoadSpot, LONDON_BOUND } from './londonGeo';
import { freshSave, loadSave, writeSave } from './save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type SaveData, type Screen, type Settings, type Stats, type Toast } from './types';
import { World } from './world';
import { stepCar, resolveCarWorld, stepPhysicsCar } from './carPhysics';
interface Pickup {
  kind: 'health' | 'armour' | 'ammo';
  x: number;
  z: number;
  mesh: TransformNode;
  taken: boolean;
  respawn: number;
  phase: number;
}

interface CashDrop {
  x: number;
  z: number;
  amount: number;
  mesh: Mesh;
  life: number;
}

/* Pass 11 traffic mix: London reads as black cabs, red double-deckers, vans and couriers, with a few private cars and a rare sports car. */
const TRAFFIC_KINDS: CarKind[] = ['taxi', 'taxi', 'taxi', 'taxi', 'sedan', 'sedan', 'sedan', 'van', 'van', 'courier', 'courier', 'bus', 'bus', 'bus', 'lorry', 'suv', 'sports', 'exotic'];
/** Wanted ladder labels, 1..5 stars (shared with the HUD through HudState.wantedLabel). */
export const WANTED_LABELS = ['', 'PATROL UNITS', 'PURSUIT', 'ARMED RESPONSE', 'AIR SUPPORT', 'LOCKDOWN'];

export const GameExtras = {
  spawnPickups(this: any) {
    const scene = this.scene;
    const rng = makeRng(5150);
    const kinds: Pickup['kind'][] = ['health', 'ammo', 'armour', 'health', 'ammo', 'armour', 'health', 'ammo', 'armour', 'health'];
    const matHealth = new StandardMaterial('pkHealth', scene);
    matHealth.diffuseColor = new Color3(0.15, 0.75, 0.35);
    matHealth.emissiveColor = new Color3(0.08, 0.75, 0.32);
    const matCross = new StandardMaterial('pkCross', scene);
    matCross.diffuseColor = new Color3(1, 1, 1);
    matCross.emissiveColor = new Color3(0.85, 0.95, 0.9);
    const matArmour = new StandardMaterial('pkArmour', scene);
    matArmour.diffuseColor = new Color3(0.16, 0.35, 0.8);
    matArmour.emissiveColor = new Color3(0.1, 0.35, 1.0);
    const matAmmo = new StandardMaterial('pkAmmo', scene);
    matAmmo.diffuseColor = new Color3(0.35, 0.36, 0.22);
    matAmmo.emissiveColor = new Color3(0.12, 0.11, 0.04);
    const matBand = new StandardMaterial('pkBand', scene);
    matBand.diffuseColor = new Color3(1, 0.8, 0.2);
    matBand.emissiveColor = new Color3(0.9, 0.65, 0.1);

    for (const kind of kinds) {
      let x = 0;
      let z = 0;
      const anchors = [[8, 28], [108, 12], [137, 8], [280, 10], [-39, -133], [-37, 25], [-173, 35], [32, 194], [314, 104], [2, -50], [-43, 108], [129, -80]];
      for (let tries = 0; tries < 40; tries++) {
        const an = anchors[rng.int(0, anchors.length - 1)];
        const sp = randomRoadSpot(rng, an[0], an[1], 1, 26, 4) || randomRoadSpot(rng, an[0], an[1], 1, 40, 5);
        if (!sp) continue;
        const sgn = rng.chance(0.5) ? 1 : -1;
        x = sp.x + Math.cos(sp.yaw) * sgn * (sp.w / 2 + 1.5);
        z = sp.z - Math.sin(sp.yaw) * sgn * (sp.w / 2 + 1.5);
        if (this.world.blocked(x, z, 0.8)) continue;
        if (Math.hypot(x - this.storePos.x, z - this.storePos.z) < 6) continue;
        if (this.pickups.some((p: Ped) => Math.hypot(p.x - x, p.z - z) < 18)) continue;
        break;
      }
      const root = new TransformNode('pickup_' + kind, scene);
      root.position.set(x, this.world.groundY(x, z) + 0.55, z);
      const add = (mesh: Mesh, m: StandardMaterial) => {
        mesh.parent = root;
        mesh.material = m;
        mesh.isPickable = false;
      };
      if (kind === 'health') {
        add(MeshBuilder.CreateBox('pkBox', { width: 0.46, height: 0.3, depth: 0.3 }, scene), matHealth);
        add(MeshBuilder.CreateBox('pkC1', { width: 0.3, height: 0.09, depth: 0.32 }, scene), matCross);
        add(MeshBuilder.CreateBox('pkC2', { width: 0.1, height: 0.26, depth: 0.32 }, scene), matCross);
        (root.getChildMeshes()[2] as Mesh).position.y = 0;
      } else if (kind === 'armour') {
        add(MeshBuilder.CreateBox('pkVest', { width: 0.5, height: 0.5, depth: 0.2 }, scene), matArmour);
        add(MeshBuilder.CreateBox('pkStrap', { width: 0.54, height: 0.09, depth: 0.23 }, scene), matBand);
      } else {
        add(MeshBuilder.CreateBox('pkCrate', { width: 0.56, height: 0.34, depth: 0.36 }, scene), matAmmo);
        add(MeshBuilder.CreateBox('pkBand', { width: 0.58, height: 0.08, depth: 0.38 }, scene), matBand);
      }
      this.pickups.push({ kind, x, z, mesh: root, taken: false, respawn: 0, phase: rng.range(0, 6) });
    }
  },

  updatePickups(this: any, dt: number) {
    const px = this.px();
    const pz = this.pz();
    const onFoot = !this.carObj;
    for (const p of this.pickups) {
      p.phase += dt;
      if (p.taken) {
        if (this.time >= p.respawn) {
          p.taken = false;
          p.mesh.setEnabled(true);
        }
        continue;
      }
      p.mesh.position.y = this.world.groundY(p.x, p.z) + 0.6 + Math.sin(p.phase * 2.2) * 0.08;
      p.mesh.rotation.y = p.phase * 1.3;
      if (!onFoot) continue;
      if (Math.hypot(px - p.x, pz - p.z) > 1.8) continue;
      if (p.kind === 'health') {
        if (this.health >= 100) continue;
        this.health = Math.min(100, this.health + 40);
        this.toast('+40 health', 'good');
      } else if (p.kind === 'armour') {
        if (this.armour >= 100) continue;
        this.armour = Math.min(100, this.armour + 50);
        this.toast('+50 armour', 'good');
      } else {
        // ammo fills every owned gun a little; skipped only when everything is full
        let picked = false;
        for (const id of WEAPON_ORDER) {
          const spec = WEAPONS[id];
          const st = this.arsenal[id];
          if (spec.id === 'fists' || !st.owned) continue;
          if (st.reserve >= spec.reserveMax && st.clip >= spec.clipSize) continue;
          st.clip = spec.clipSize;
          st.reserve = Math.min(spec.reserveMax, st.reserve + spec.pickup);
          picked = true;
        }
        if (!picked) continue;
        this.toast('Ammo restocked', 'good');
      }
      p.taken = true;
      p.respawn = this.time + 45;
      p.mesh.setEnabled(false);
      this.audio.pickup();
      this.hudDirty = true;
    }
  },

  spawnCash(this: any, x: number, z: number, amount: number) {
    if (amount <= 0) return;
    const scene = this.scene;
    const m = new StandardMaterial('cashMat', scene);
    m.diffuseColor = new Color3(0.25, 0.65, 0.32);
    m.emissiveColor = new Color3(0.08, 0.42, 0.16);
    m.specularColor = new Color3(0.4, 0.6, 0.45);
    const mesh = MeshBuilder.CreateBox('cashDrop', { width: 0.36, height: 0.12, depth: 0.22 }, scene);
    mesh.material = m;
    mesh.position.set(x, this.world.groundY(x, z) + 0.3, z);
    mesh.isPickable = false;
    this.cashDrops.push({ x, z, amount: Math.round(amount), mesh, life: 40 });
  },

  updateCash(this: any, dt: number) {
    const onFoot = !this.carObj;
    for (const c of [...this.cashDrops]) {
      c.life -= dt;
      c.mesh.rotation.y += dt * 2.2;
      c.mesh.position.y = this.world.groundY(c.x, c.z) + 0.3 + Math.sin(c.life * 3) * 0.05;
      const gone = c.life <= 0;
      const near = onFoot && Math.hypot(this.player.x - c.x, this.player.z - c.z) < 2.0;
      if (gone || near) {
        if (near) {
          this.addMoney(c.amount);
          this.audio.cash();
          this.toast(`+$${c.amount}`, 'cash');
        }
        const idx = this.cashDrops.indexOf(c);
        if (idx >= 0) this.cashDrops.splice(idx, 1);
        c.mesh.dispose();
      }
    }
  },

  onPedKilled(this: any, ped: Ped, dirX: number, dirZ: number) {
    this.stats.kills++;
    this.hudDirty = true;
    this.audio.splat();
    this.bloodDecalAt(ped.x + dirX * 0.6, ped.z + dirZ * 0.6, ped.faction === 'civilian' ? 1.5 : 1.8);
    this.spawnCash(ped.x, ped.z, ped.faction === 'civilian' ? ped.cash : ped.cash + 20);
    if (ped.faction === 'civilian') {
      this.toast('Civilian down — shots fired!', 'bad');
      this.addWanted(1);
    } else if (ped.faction === 'cop') {
      this.addWanted(1);
    }
  },

  bloodDecalAt(this: any, x: number, z: number, size: number) {
    if (!this.fx) return;
    this.fx.bloodDecal(x, z, size, this.world.groundY(x, z));
  },

  /** One trigger pull: hitscan, recoil, tracer, muzzle flash, casing. */
  tryShoot(this: any) {
    const spec = WEAPONS[this.weapon as WeaponId];
    if (spec.id === 'fists') return;
    const st = this.arsenal[spec.id];
    if (this.reloadT > 0 || this.fireCd > 0) return;
    if (st.clip <= 0) {
      this.audio.dry();
      this.fireCd = 0.25;
      if (st.reserve > 0) this.startReload();
      else this.toast('Out of ammo', 'bad');
      return;
    }
    const inCar = !!this.carObj;
    if (inCar && !spec.driveBy) {
      if (this.dryClickT <= 0) {
        this.dryClickT = 1.5;
        this.toast('Switch to the pistol or SMG for drive-by shots', 'info');
      }
      return;
    }
    this.fireCd = 1 / spec.fireRate;
    if (this.aiLastShotAt != null) this.aiLastShotAt = this.time;
    st.clip--;
    const px = this.px();
    const pz = this.pz();
    const py = inCar ? 1.25 : this.player.y + 1.45;
    // aim direction follows the camera; spread opens up when hip firing or moving
    // Pass 11: bloom grows with sustained fire, and a shotgun fires a spread of pellets (one ray each).
    const spread = (this.aiming ? spec.aimSpread : spec.spread) + (inCar ? 0.03 : 0) + this.recoil * 0.025;
    const pellets = spec.pellets ?? 1;
    let firstMuzzle: Vector3 | null = null;
    let firstEnd: Vector3 | null = null;
    let anyHit = false;
    let anyKill = false;
    let aimYaw = this.camYaw;
    for (let pi = 0; pi < pellets; pi++) {
    const yaw = this.camYaw + (this.rng.next() - 0.5) * 2 * spread;
    const pitch = clamp((inCar ? 0.06 : this.camPitch) + (this.rng.next() - 0.5) * 2 * spread, -0.6, 0.9);
    let dx = Math.sin(yaw) * Math.cos(pitch);
    let dy = -Math.sin(pitch);
    let dz = Math.cos(yaw) * Math.cos(pitch);
    let origin = new Vector3(px, py, pz);
    let muzzle = new Vector3(px + dx * 0.85, py - 0.2, pz + dz * 0.85);
    if (pi === 0) aimYaw = yaw;

    if (inCar && this.carObj) {
      const car = this.carObj;
      // drive-by: snap to the nearest target in front/side of the car
      let best: Ped | null = null;
      let bestD = 30;
      for (const ped of this.peds.peds) {
        if (!ped.active || ped.dead) continue;
        const ex = ped.x - car.x;
        const ez = ped.z - car.z;
        const d = Math.hypot(ex, ez);
        if (d > 30) continue;
        const dot = (ex * Math.sin(this.camYaw) + ez * Math.cos(this.camYaw)) / (d || 1);
        if (dot < 0.15 && !ped.hostile) continue;
        if (ped.hostile) bestD = Math.min(bestD + 0.01, bestD);
        if (d < bestD) {
          best = ped;
          bestD = d;
        }
      }
      if (best) {
        const tx = best.x + (this.rng.next() - 0.5) * 0.6;
        const ty = best.y + 1.1;
        const tz = best.z + (this.rng.next() - 0.5) * 0.6;
        origin = new Vector3(car.x, 1.35, car.z);
        const dd = new Vector3(tx - origin.x, ty - origin.y, tz - origin.z);
        const l = dd.length() || 1;
        dx = dd.x / l;
        dy = dd.y / l;
        dz = dd.z / l;
        // fire from the side of the car nearest to the target
        const rx = Math.cos(car.yaw);
        const rz = -Math.sin(car.yaw);
        const sideSign = (tx - car.x) * rx + (tz - car.z) * rz >= 0 ? 1 : -1;
        muzzle = new Vector3(car.x + rx * sideSign * 0.95 + dx * 0.4, 1.3, car.z + rz * sideSign * 0.95 + dz * 0.4);
      } else {
        origin = new Vector3(car.x, 1.35, car.z);
        muzzle = new Vector3(car.x + dx * 1.2, 1.25, car.z + dz * 1.2);
      }
    }

    // hitscan march
    let end = new Vector3(px + dx * spec.range, py + dy * spec.range, pz + dz * spec.range);
    const stepLen = 0.55;
    let hitSomething = false;
    for (let d = 1.1; d <= spec.range && !hitSomething; d += stepLen) {
      const x = origin.x + dx * d;
      const y = origin.y + dy * d;
      const z = origin.z + dz * d;
      if (y < 0.06) {
        end = new Vector3(x, 0.06, z);
        if (this.fx) this.fx.sparkBurst(end, 3);
        hitSomething = true;
        break;
      }
      // people first
      for (const ped of this.peds.peds) {
        if (!ped.active || ped.dead) continue;
        const ddx = ped.x - x;
        const ddz = ped.z - z;
        if (ddx * ddx + ddz * ddz > 0.26) continue;
        if (y < ped.y - 0.05 || y > ped.y + 1.92) continue;
        end = new Vector3(x, y, z);
        hitSomething = true;
        const falloff = spec.id === 'pistol' ? 1 : 1;
        const dmg = spec.damage * falloff * (y > ped.y + 1.55 ? 1.8 : 1); // head shots hit harder
        const killed = this.peds.damage(ped, dmg, dx, dz, spec.id === 'rifle' ? 1.3 : 1, this.time);
        if (this.fx && this.settings.blood) this.fx.bloodBurst(end, dx, dz, killed);
        if (this.settings.blood) this.audio.splat();
        anyHit = true;
        this.hitT = 0.22;
        this.hitKill = killed;
        if (killed) {
          anyKill = true;
          this.onPedKilled(ped, dx, dz);
        } else {
          this.audio.bulletHit();
          if (ped.faction !== 'civilian') this.addWanted(0);
        }
        this.peds.panic(px, pz, 26);
        break;
      }
      if (hitSomething) break;
      // vehicles (never the car the shooter is sitting in)
      for (const car of this.cars) {
        if (car.wrecked || car === this.carObj) continue;
        const ddx = car.x - x;
        const ddz = car.z - z;
        const rr = car.radius + 0.35;
        if (ddx * ddx + ddz * ddz > rr * rr || y > 1.55) continue;
        end = new Vector3(x, y, z);
        hitSomething = true;
        if (this.fx) {
          this.fx.sparkBurst(end, 5);
          if (car.health - spec.carDamage <= 0 || this.rng.chance(0.22)) this.fx.glassBurst(end, dx, dz);
        }
        this.audio.bulletHit();
        break;
      }
      if (hitSomething) break;
      // walls and buildings
      if (this.world.blocked(x, z, 0.1)) {
        end = new Vector3(x, y, z);
        if (this.fx) this.fx.sparkBurst(end, 5);
        this.audio.bulletHit();
        hitSomething = true;
        break;
      }
    }
    if (!hitSomething) end = new Vector3(origin.x + dx * Math.min(spec.range, 80), origin.y + dy * Math.min(spec.range, 80), origin.z + dz * Math.min(spec.range, 80));
    if (pi === 0) {
      firstMuzzle = muzzle;
      firstEnd = end;
    }
    }
    const adx = Math.sin(aimYaw);
    const adz = Math.cos(aimYaw);
    const end = firstEnd ?? new Vector3(px + adx * 4, py, pz + adz * 4);
    const muzzle = firstMuzzle ?? new Vector3(px + adx * 0.85, py - 0.2, pz + adz * 0.85);

    // effects + per-gun report (0 pistol, 1 smg, 2 rifle, 4 shotgun)
    this.audio.shot(spec.sound);
    if (anyHit) this.audio.hitTick();
    if (anyKill) this.audio.killConfirm();
    if (this.fx) {
      this.fx.tracer(muzzle, end);
      this.fx.muzzleFlash(muzzle, spec.id === 'rifle' || spec.id === 'shotgun');
      const rx = Math.cos(aimYaw);
      const rz = -Math.sin(aimYaw);
      this.fx.shell(new Vector3(muzzle.x - adx * 0.3, py - 0.1, muzzle.z - adz * 0.3), rx, rz, adx, adz);
    }
    // recoil kicks the view up and sideways and blooms the crosshair; aiming keeps it tighter
    const aimK = this.aiming ? 0.55 : 1.25;
    this.recoil = Math.min(1, this.recoil + spec.recoil * (spec.id === 'shotgun' ? 1.8 : 1.0) * (this.aiming ? 0.6 : 1.4));
    if (!inCar) {
      this.camPitch = clamp(this.camPitch - spec.recoil * 0.95 * aimK, -0.3, 1.1);
      this.camYaw += (this.rng.next() - 0.5) * spec.recoil * 0.9 * aimK;
      this.camShake = Math.max(this.camShake || 0, Math.min(0.8, spec.recoil * (spec.id === 'shotgun' ? 8.5 : 14)));
    }
    if (this.nearCar && !inCar) this.nearCar = null;

    // firing a gun in public is a crime: witnesses call it in
    if (!inCar && this.wanted === 0 && this.time - this.lastGunWanted > 10) {
      let witness = false;
      for (const ped of this.peds.peds) {
        if (ped.active && ped.faction === 'civilian' && Math.hypot(ped.x - px, ped.z - pz) < 30) {
          witness = true;
          break;
        }
      }
      if (witness) {
        this.lastGunWanted = this.time;
        this.addWanted(1);
        this.toast('Public gunfire! Witnesses called the cops.', 'bad');
      }
    }
    this.hudDirty = true;
  },

  /** Melee punch with fists. */
  tryPunch(this: any) {
    if (this.fireCd > 0) return;
    this.fireCd = 1 / WEAPONS.fists.fireRate;
    this.player.punch();
    this.audio.shot(3);
    const fx = Math.sin(this.player.yaw);
    const fz = Math.cos(this.player.yaw);
    let best: Ped | null = null;
    let bestD = 2.4;
    for (const ped of this.peds.peds) {
      if (!ped.active || ped.dead || ped.state === 'down') continue;
      const dx = ped.x - this.player.x;
      const dz = ped.z - this.player.z;
      const d = Math.hypot(dx, dz);
      if (d > bestD) continue;
      if ((dx * fx + dz * fz) / (d || 1) < 0.3) continue;
      best = ped;
      bestD = d;
    }
    if (!best) return;
    const killed = this.peds.damage(best, WEAPONS.fists.damage, fx, fz, 0.7, this.time);
    this.hitT = 0.22;
    this.hitKill = killed;
    if (this.settings.blood) {
      if (this.fx) this.fx.bloodBurst(new Vector3(best.x, best.y + 1.35, best.z), fx, fz, killed);
      this.audio.splat();
    }
    if (best.faction === 'civilian') best.provoked = Math.max(best.provoked, killed ? 0 : 6);
    if (killed) this.onPedKilled(best, fx, fz);
  },

  updateFootCops(this: any, dt: number) {
    this.footCopCd -= dt;
    for (const p of [...this.footCops]) if (!p.active) this.footCops.splice(this.footCops.indexOf(p), 1);
    const want = this.wanted >= 2 ? Math.min(4, this.wanted - 1) : 0;
    if (want === 0) {
      for (const p of [...this.footCops]) {
        this.peds.removePed(p);
        this.footCops.splice(this.footCops.indexOf(p), 1);
      }
      this.footCopCd = 0;
      return;
    }
    const alive = this.footCops.filter((p: Ped) => p.active && !p.dead).length;
    if (alive < want && this.footCopCd <= 0) {
      this.footCopCd = 2.5;
      const px = this.px();
      const pz = this.pz();
      for (let tries = 0; tries < 50; tries++) {
        const i = this.rng.int(0, NODES - 1);
        const j = this.rng.int(0, NODES - 1);
        // road junction point (just off the crossing) so the cop never spawns inside a wall
        const bx = nodePos(i) + (this.rng.chance(0.5) ? LANE : -LANE);
        const bz = nodePos(j) + (this.rng.chance(0.5) ? LANE : -LANE);
        const d = Math.hypot(bx - px, bz - pz);
        // junctions sit 120 m apart, so allow the next row too: the cop then always finds a road spot
        if (d < 20 || d > 170) continue;
        if (this.world.blocked(bx, bz, 0.5)) continue;
        const cop = this.peds.spawnHostile('cop', bx, bz, this.wanted >= 3);
        this.footCops.push(cop);
        break;
      }
    }
    if (this.wanted >= 3) {
      for (const p of this.footCops) if (p.active && !p.armed) p.armed = true;
    }
  },

  spawnHitTarget(this: any, x: number, z: number): number {
    const ped = this.peds.spawnHostile('thug', x, z, false, false);
    this.hitTargetPeds.add(ped.id);
    return ped.id;
  },

  pedInfo(this: any, id: number): { x: number; z: number; dead: boolean } | null {
    const ped = this.peds.peds.find((p: Ped) => p.id === id);
    if (!ped || !ped.active) return { x: 0, z: 0, dead: true };
    return { x: ped.x, z: ped.z, dead: ped.dead };
  },

  spawnTraffic(this: any, minD: number, maxD: number): Car {
    const kind = this.rng.pick(TRAFFIC_KINDS);
    const big = kind === 'bus' || kind === 'lorry';
    const car = this.carFactory.create(kind, undefined, 'traffic');
    car.occupied = true;
    car.ai = 'traffic';
    car.aiSpeed = big ? this.rng.range(8.5, 11.5) : this.rng.range(10.5, 14.5);
    const px = this.player.x;
    const pz = this.player.z;
    // buses and lorries only spawn on wider A-roads and main streets
    if (!placeTrafficCar(car, this.rng, px, pz, minD, maxD, big ? 3 : 4)) {
      // fallback: any road near the player, or park it
      if (!placeTrafficCar(car, this.rng, this.world.spawn.x, this.world.spawn.z, 10, 220, big ? 3 : 5)) {
        car.place(this.world.spawn.x + 6, this.world.spawn.z + 6, 0);
      }
    }
    this.cars.push(car);
    return car;
  },

  spawnRingTraffic(this: any, minD = 40, maxD = 260, rampChance = 0.25): Car {
    void rampChance;
    const kind = this.rng.pick(TRAFFIC_KINDS);
    const car = this.carFactory.create(kind, undefined, 'traffic');
    car.occupied = true;
    car.ai = 'traffic';
    car.aiSpeed = this.rng.range(12, 16);
    if (!placeTrafficCar(car, this.rng, this.player.x, this.player.z, minD, maxD)) {
      if (!placeTrafficCar(car, this.rng, this.world.spawn.x, this.world.spawn.z, 10, 220, 5)) car.place(this.world.spawn.x + 6, this.world.spawn.z + 6, 0);
    }
    this.cars.push(car);
    return car;
  },

  /** Parked cars along London kerbs (replaces the old ring hard-shoulder cars). */
  spawnRingParked(this: any, n: number): void {
    for (let i = 0; i < n; i++) {
      const kind = this.rng.pick(TRAFFIC_KINDS);
      const car = this.carFactory.create(kind, undefined, 'parked');
      const sp = this.world.randomParking(this.rng, { x: this.player.x, z: this.player.z }, 12);
      car.place(sp.x, sp.z, sp.yaw);
      car.ai = 'none';
      this.cars.push(car);
    }
  },

  spawnPolice(this: any): Car | null {
    if (this.cars.filter((c: Car) => c.role === 'police').length > 9) return null;
    const px = this.player.x;
    const pz = this.player.z;
    const make = (x: number, z: number, yaw: number): Car | null => {
      const d = Math.hypot(x - px, z - pz);
      if (d < 60 || d > 175) return null;
      if (this.world.blocked(x, z, 1.4)) return null;
      if (this.cars.some((c: Car) => !c.wrecked && Math.hypot(c.x - x, c.z - z) < 9)) return null;
      const car = this.carFactory.create('police', '#141a2e', 'police');
      car.occupied = true;
      car.ai = 'police';
      car.health = car.maxHealth = 140 + this.wanted * 12;
      car.place(x, z, yaw);
      car.aiSpeed = 30 + this.wanted * 1.5;
      this.cars.push(car);
      return car;
    };
    // 1) London streets near the player (often the player's own road, a short drive behind or ahead)
    for (let tries = 0; tries < 30; tries++) {
      const sp = randomRoadSpot(this.rng, px, pz, 80, 165, 4) || randomRoadSpot(this.rng, px, pz, 80, 170, 5);
      if (!sp) continue;
      const yaw = sp.yaw + (this.rng.chance(0.5) ? 0 : Math.PI);
      const car = make(sp.x, sp.z, yaw);
      if (car) return car;
    }
    // 2) fallback: a road point just outside the minimum distance
    const h = nearestRoad(px + (this.rng.chance(0.5) ? 110 : -110), pz + (this.rng.chance(0.5) ? 80 : -80), 4, 80);
    if (h) {
      const car = make(h.x, h.z, h.yaw);
      if (car) return car;
    }
    return null;
  },

  spawnMissionCar(this: any, kind: CarKind, x: number, z: number, yaw: number, role: CarRole, color: string): Car {
    const car = this.carFactory.create(kind, color, role);
    car.occupied = role === 'rival' || role === 'police';
    car.place(x, z, yaw);
    this.cars.push(car);
    return car;
  },

  removeCar(this: any, car: Car) {
    const idx = this.cars.indexOf(car);
    if (idx >= 0) this.cars.splice(idx, 1);
    if (this.carObj === car) {
      this.carObj = null;
      this.player.setInCar(false);
    }
    if (this.nearCar === car) this.nearCar = null;
    car.dispose();
  },

  /* ================================================================== */
  /* MissionHost                                                         */
  /* ================================================================== */

  px(this: any): number {
    return this.carObj ? this.carObj.x : this.player ? this.player.x : 0;
  },
  pz(this: any): number {
    return this.carObj ? this.carObj.z : this.player ? this.player.z : 0;
  },
  playerCar(this: any): Car | null {
    return this.carObj;
  },
  addMoney(this: any, n: number) {
    this.money = Math.max(0, this.money + Math.round(n));
    this.hudDirty = true;
  },
  addWanted(this: any, n: number) {
    if (n <= 0) return;
    const next = Math.min(5, this.wanted + n);
    if (next === this.wanted) return;
    this.wanted = next;
    this.heatTimer = 0;
    this.stats.bestWanted = Math.max(this.stats.bestWanted, this.wanted);
    this.audio.star();
    this.toast(`WANTED ${'★'.repeat(this.wanted)} · ${WANTED_LABELS[this.wanted]}`, 'bad');
    this.hudDirty = true;
  },
  setWanted(this: any, n: number, silent = false) {
    const prev = this.wanted;
    this.wanted = clamp(n, 0, 5);
    this.heatTimer = 0;
    if (this.wanted > 0) this.stats.bestWanted = Math.max(this.stats.bestWanted, this.wanted);
    if (!silent && this.wanted === 0 && prev > 0) this.toast('You are off the radar', 'good');
    this.hudDirty = true;
  },
  toast(this: any, text: string, kind: 'cash' | 'info' | 'bad' | 'good' = 'info') {
    this.toasts.push({ id: this.toastId++, text, kind, until: this.time + 4.2 });
    if (this.toasts.length > 4) this.toasts.shift();
    this.hudDirty = true;
  },
  pickupSfx(this: any) {
    this.audio.pickup();
  },
  cashSfx(this: any) {
    this.audio.cash();
  },
  failSfx(this: any) {
    this.audio.fail();
  },
  finish(this: any, ok: boolean, money: number, title: string, detail: string) {
    if (ok) {
      this.money += money;
      this.stats.missions++;
      if (title === 'Thames Sprint') this.stats.races++;
      this.audio.cash();
      this.toast(`+$${money.toLocaleString()}`, 'cash');
      this.result = { ok: true, title: `${title} complete`, detail: `${detail} · Payout $${money.toLocaleString()}` };
    } else {
      this.audio.fail();
      this.result = { ok: false, title: `${title} failed`, detail };
    }
    this.resultUntil = this.time + 7;
    this.saveNow();
    this.pushHud(true);
  },

  /* ================================================================== */
  /* Public controls (called from React)                                 */
  /* ================================================================== */

  startGame(this: any, mode: 'new' | 'continue') {
    if (!this.ready) return;
    this.audio.init();
    this.audio.resume();
    this.applySettings();
    let data: SaveData;
    if (mode === 'continue' && loadSave()) {
      data = loadSave()!;
    } else {
      data = freshSave();
      this.saveNow(true);
    }
    this.money = data.money;
    this.stats = { ...DEFAULT_STATS, ...data.stats };
    this.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    this.clock = data.clock;
    this.ownedVehicles = [...(data.ownedVehicles ?? [])];
    this.ownedProperties = [...(data.properties ?? [])];
    this.ownedUpgrades = [...(data.upgrades ?? [])];
    this.homeId = data.home ?? null;
    this.rentAcc = 0;
    this.travelFx = 0;
    this.pendingTravel = null;
    if (data.route) this.plotRoute(data.route.x, data.route.z, true);
    else if (this.routeTarget) this.clearRoute();
    this.applySettings();
    this.wanted = 0;
    this.heat = 0;
    this.heatTimer = 0;
    this.health = 100;
    this.aiStolen = false;
    this.closeDialogue?.(true);
    this.closeBark?.();
    this.toasts = [];
    this.result = null;
    this.missions.active = null;
    // weapons, ammo and armour
    this.arsenal = freshArsenal();
    if (data.ammo) {
      for (const id of WEAPON_ORDER) {
        const savedW = data.ammo[id];
        if (!savedW || id === 'fists') continue;
        const spec = WEAPONS[id];
        const st = this.arsenal[id];
        st.owned = savedW.owned !== false && (savedW.owned === true || savedW.clip! > 0 || savedW.reserve! > 0);
        st.clip = clamp(Math.round(savedW.clip ?? 0), 0, spec.clipSize);
        st.reserve = clamp(Math.round(savedW.reserve ?? 0), 0, spec.reserveMax);
      }
    }
    this.weapon = 'pistol';
    this.reloadT = 0;
    this.fireCd = 0;
    this.aiming = false;
    this.recoil = 0;
    this.hitT = 0;
    this.hurtFlash = 0;
    this.hurtDir = null;
    this.armour = clamp(data.armour ?? 0, 0, 100);
    // Kevlar vest upgrade: start every session with half a vest on
    if (this.hasUpgrade && this.hasUpgrade('kevlar')) this.armour = Math.max(this.armour, 50);
    this.hitTargetPeds.clear();
    for (const p of [...this.footCops]) {
      this.peds.removePed(p);
    }
    this.footCops = [];
    for (const c of this.cashDrops) c.mesh.dispose();
    this.cashDrops = [];
    // remove police cars & mission cars from a previous run
    for (const c of [...this.cars]) {
      if (c.role === 'police' || c.role === 'mission' || c.role === 'rival' || c.role === 'player') this.removeCar(c);
    }
    this.carObj = null;
    this.player.place(this.world.spawn.x, this.world.spawn.z, 0.6);
    this.camYaw = 0.6;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.bustT = 0;
    this.copSpawnCd = 0;
    this.toast('Welcome to London. Press M for jobs.', 'info');
    this.toast(mode === 'continue' ? 'Save loaded.' : 'New game started with $500.', 'good');
    if (mode === 'new') {
      this.saveNow(false);
      // opening cinematic: skip with Esc, Enter or the Skip button
      this.startIntro();
      return;
    }
    this.screen = 'playing';
    this.input.requestLock();
    this.saveNow(false);
    this.pushHud(true);
  },

  pause(this: any) {
    if (this.screen !== 'playing') return;
    if (this.aiDialogueState?.open) this.closeDialogue(true);
    this.closeBark?.();
    this.screen = 'paused';
    this.input.exitLock();
    this.audio.suspend();
    this.saveNow(false);
    this.pushHud(true);
  },

  resume(this: any) {
    if (this.screen === 'title') return;
    this.screen = 'playing';
    this.input.requestLock();
    this.audio.resume();
    this.pushHud(true);
  },

  setScreen(this: any, s: Screen) {
    this.screen = s;
    if (s !== 'playing') {
      this.input.exitLock();
      this.audio.suspend();
    }
    this.pushHud(true);
  },

  quitToTitle(this: any) {
    this.input.exitLock();
    if (this.missions.active) this.missions.fail('Job abandoned');
    if (this.carObj) this.exitCar();
    for (const c of [...this.cars]) {
      if (c.role === 'police' || c.role === 'mission' || c.role === 'rival') this.removeCar(c);
    }
    for (const p of [...this.footCops]) this.peds.removePed(p);
    this.footCops = [];
    this.hitTargetPeds.clear();
    for (const c of this.cashDrops) c.mesh.dispose();
    this.cashDrops = [];
    this.aiming = false;
    this.reloadT = 0;
    this.hurtFlash = 0;
    this.wanted = 0;
    this.result = null;
    this.screen = 'title';
    this.input.exitLock();
    this.audio.suspend();
    this.clock = START_HOUR;
    this.pushHud(true);
  },

};
export type GameExtrasShape = typeof GameExtras;
