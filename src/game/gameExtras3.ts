/* Part of the Game class (police AI, wanted level, camera, audio, HUD). Mixed into Game in game.ts. */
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
import { DIRS, aiDriveTo, driveTraffic, placeRingCar, placeRampCar, placeTrafficCar, type AiContext } from './traffic';
import { freshSave, loadSave, writeSave } from './save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type SaveData, type Screen, type Settings, type Stats, type Toast } from './types';
import { World } from './world';
import { stepCar, resolveCarWorld, stepPhysicsCar } from './carPhysics';
import { PROPERTIES } from './catalog';
import { DISTRICTS, districtAt, nearestRoad } from './londonGeo';

/** Wanted ladder names, 1..5 stars (must match WANTED_LABELS in gameExtras.ts). */
const WANTED_NAMES = ['', 'PATROL UNITS', 'PURSUIT', 'ARMED RESPONSE', 'AIR SUPPORT', 'LOCKDOWN'];

/** Last-frame rear wheel skid positions per car (tyre marks). */
const carFxPrev = new WeakMap<Car, [number, number, number, number]>();

export const GameExtras3 = {
  policeCopInput(this: any, car: Car, dt: number): CarInput {
    const px = this.px();
    const pz = this.pz();
    // roadblock cruisers hold the line until the player gets close, then join the chase
    const hold = this.roadblockHold ? this.roadblockHold(car) : null;
    if (hold) return hold;
    let tx = px;
    let tz = pz;
    let playerSpeed = 0;
    if (this.carObj) {
      tx += this.carObj.vx * 0.32;
      tz += this.carObj.vz * 0.32;
      playerSpeed = this.carObj.speed;
    } else {
      playerSpeed = Math.hypot(this.player.vx, this.player.vz);
    }
    const dist = Math.hypot(tx - car.x, tz - car.z);
    const diff = wrapAngle(Math.atan2(tx - car.x, tz - car.z) - car.yaw);

    // reversing recovery
    if (car.aiReversed > 0) {
      car.aiReversed -= dt;
      return { throttle: -1, steer: car.aiTurn || 1, handbrake: false };
    }
    if (Math.abs(car.vf) < 1.1 && dist > 12) car.aiStuck += dt;
    else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
    if (car.aiStuck > 1.7) {
      car.aiStuck = 0;
      car.aiReversed = 1.25;
      car.aiTurn = Math.abs(diff) > 0.5 ? -Math.sign(diff) : car.steer > 0 ? 1 : -1;
      return { throttle: -1, steer: car.aiTurn, handbrake: false };
    }

    // coach tactics: one cruiser pulls in front and brake-checks, the others ram and box in
    const tactic = this.policeTacticInput ? (this.policeTacticInput(car, dt) as CarInput | null) : null;
    if (tactic) return tactic;

    // keep police speeds city-friendly so they can make corners on the grid
    const topSpeed = 21 + this.wanted * 1.3;
    if (dist < 9) {
      // close in: park next to a slow suspect, ram a fast one
      if (playerSpeed > 4) {
        const inp = aiDriveTo(car, tx, tz, Math.min(topSpeed, 10 + dist * 2.2), false, 2.6);
        return { throttle: Math.max(0.25, inp.throttle), steer: inp.steer, handbrake: false };
      }
      if (dist < 4.2) {
        // stop and hold position
        return { throttle: car.vf > 0.5 ? -1 : 0, steer: clamp(diff * 1.4, -1, 1) * 0.4, handbrake: true };
      }
      return aiDriveTo(car, tx, tz, Math.min(9, dist * 1.3), true, 2.4);
    }
    const speed = Math.min(topSpeed, 10 + dist * 0.32);
    return aiDriveTo(car, tx, tz, speed, false, 2.4);
  },

  rivalInput(this: any, car: Car, dt: number): CarInput {
    const tgt = this.missions.rivalTarget();
    if (!tgt) {
      // before the race starts (or after finishing) the rival waits on the grid
      return { throttle: car.vf > 0.3 ? -1 : 0, steer: 0, handbrake: true };
    }
    if (car.aiReversed > 0) {
      car.aiReversed -= dt;
      return { throttle: -1, steer: car.aiTurn || 1, handbrake: false };
    }
    const diff = wrapAngle(Math.atan2(tgt.x - car.x, tgt.z - car.z) - car.yaw);
    if (Math.abs(car.vf) < 0.8) car.aiStuck += dt;
    else car.aiStuck = Math.max(0, car.aiStuck - dt * 2);
    if (car.aiStuck > 1.2) {
      car.aiStuck = 0;
      car.aiReversed = 1.1;
      car.aiTurn = Math.abs(diff) > 0.5 ? -Math.sign(diff) : 1;
      return { throttle: -1, steer: car.aiTurn, handbrake: false };
    }
    const inp = aiDriveTo(car, tgt.x, tgt.z, this.missions.rivalSpeed(), false, 2.5);
    return inp;
  },

  damageCar(this: any, car: Car, dmg: number, cause: 'wall' | 'car' | 'player') {
    if (car.wrecked) return;
    car.health -= dmg;
    car.lastHit = this.time;
    // immediate dust/smoke burst so crashes read clearly before damage smoke builds up
    if (dmg > 8 && this.fx) {
      const p = new Vector3(car.x, 1.25, car.z);
      const n = dmg > 22 ? 4 : 2;
      for (let i = 0; i < n; i++) this.fx.smokePuff(p, 1, 0.7);
    }
    if (car.health <= 0) {
      car.health = 0;
      car.wrecked = true;
      car.wreckT = 0;
      car.ai = car.ai === 'traffic' ? 'none' : car.ai;
      // fireball + smoke column when a car is wrecked
      this.fx?.explosion(new Vector3(car.x, 0.9, car.z), car.spec.length > 5 ? 1.3 : 1.0);
      if (car.isPlayer) {
        this.toast('Your car is wrecked!', 'bad');
      } else if (cause === 'player' || car.role === 'police') {
        this.audio.crash(9);
      }
    }
  },

  /** Tyre skid marks on hard cornering/handbrake, and damage smoke/fire on hurt or wrecked cars. */
  updateCarFx(this: any, car: Car, dt: number) {
    const fx = this.fx;
    if (!fx) return;
    if (car.wrecked) {
      fx.carSmoke(car.x, 1.3, car.z, 1);
      return;
    }
    const hurt = 1 - car.health / Math.max(1, car.maxHealth);
    if (hurt > 0.22) fx.carSmoke(car.x, 1.3, car.z, Math.min(1, 0.35 + ((hurt - 0.22) / 0.6) * 0.65));
    if (!dt) return;
    const sp = car.speed;
    const handbrake = car.isPlayer && this.input && this.input.isDown('Space');
    const flat = ((car as unknown as { flatTyres?: number }).flatTyres ?? 0) as number;
    // spiked tyres throw sparks from the rim and drag the car into slides
    if (flat > 0 && sp > 1.5 && this.rng.chance(Math.min(0.65, dt * 13))) {
      const fX = Math.sin(car.yaw);
      const fZ = Math.cos(car.yaw);
      const rX = Math.cos(car.yaw);
      const rZ = -Math.sin(car.yaw);
      const side = flat % 2 === 1 ? -1 : 1;
      const wx = car.x - fX * car.spec.wheelBase * 0.5 + rX * side * (car.spec.width / 2 - 0.14);
      const wz = car.z - fZ * car.spec.wheelBase * 0.5 + rZ * side * (car.spec.width / 2 - 0.14);
      fx.sparkSpray(new Vector3(wx, 0.12, wz), -fX * 0.7, 0.4, -fZ * 0.7, car.isPlayer ? 4 : 2);
      if (car.isPlayer && sp > 9) fx.dustPuff(new Vector3(wx, 0.15, wz), -fX * 0.4, 0.35, -fZ * 0.4, 1);
    }
    const slipping = sp > 4 && (Math.abs(car.vl) > 1.9 || (handbrake && sp > 5) || (flat > 0 && sp > 6.5));
    let prev = carFxPrev.get(car);
    if (!slipping) {
      if (prev !== undefined) carFxPrev.delete(car);
      return;
    }
    const fX = Math.sin(car.yaw);
    const fZ = Math.cos(car.yaw);
    const rX = Math.cos(car.yaw);
    const rZ = -Math.sin(car.yaw);
    const bx = car.x - fX * car.spec.wheelBase * 0.5;
    const bz = car.z - fZ * car.spec.wheelBase * 0.5;
    const ht = car.spec.width / 2 - 0.12;
    const lx = bx - rX * ht;
    const lz = bz - rZ * ht;
    const rx = bx + rX * ht;
    const rz = bz + rZ * ht;
    if (prev !== undefined) {
      const p = carFxPrev.get(car)!;
      if (Math.hypot(lx - p[0], lz - p[1]) < 8) fx.skidSegment(p[0], p[1], lx, lz, 0.3, 1);
      if (Math.hypot(rx - p[2], rz - p[3]) < 8) fx.skidSegment(p[2], p[3], rx, rz, 0.3, 1);
    }
    // light grey tyre smoke rolling off the rear wheels during drifts, burnouts and handbrake turns
    const smokeK = Math.min(1, Math.max(0.4, (Math.abs(car.vl) - 1.4) / 5 + (handbrake ? 0.45 : 0) + (flat > 0 ? 0.35 : 0)));
    fx.tyreSmoke(lx, 0.14, lz, smokeK);
    fx.tyreSmoke(rx, 0.14, rz, smokeK);
    carFxPrev.set(car, [lx, lz, rx, rz]);
  },

  collideCars(this: any, dt: number, withDamage: boolean) {
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (a.wrecked) continue;
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j];
        if (b.wrecked) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const ra = a.spec.width * 0.6 + 0.12;
        const rb = b.spec.width * 0.6 + 0.12;
        const minD = ra + rb;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = minD - d;
        const ma = a.spec.mass;
        const mb = b.spec.mass;
        const tot = ma + mb;
        // player's car is heavy so AI cars get shoved away
        let shareA = mb / tot;
        let shareB = ma / tot;
        if (a.isPlayer && !b.isPlayer) {
          shareA = 0.18;
          shareB = 0.82;
        } else if (b.isPlayer && !a.isPlayer) {
          shareB = 0.18;
          shareA = 0.82;
        }
        a.x -= nx * overlap * shareA;
        a.z -= nz * overlap * shareA;
        b.x += nx * overlap * shareB;
        b.z += nz * overlap * shareB;
        const rvn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
        if (rvn < 0) {
          const imp = (-(1.28) * rvn) / (1 / ma + 1 / mb);
          a.vx -= (nx * imp) / ma;
          a.vz -= (nz * imp) / ma;
          b.vx += (nx * imp) / mb;
          b.vz += (nz * imp) / mb;
          const impact = -rvn;
          if (withDamage && impact > 2.5) {
            const playerHit = a.isPlayer || b.isPlayer;
            if (playerHit) {
              // the player's car takes the worst of it
              const pa = a.isPlayer ? a : b;
              const other = a.isPlayer ? b : a;
              const otherIsCop = other.role === 'police';
              this.damageCar(pa, impact * (otherIsCop ? 1.5 : 0.8), 'car');
              this.damageCar(other, impact * (otherIsCop ? 0.55 : 0.7), 'player');
              if (impact > 3.5 && this.crashCd <= 0) {
                this.audio.crash(impact);
                this.crashCd = 0.3;
              }
              if (other.role === 'police' && impact > 7 && this.pedHitCd <= 0) {
                this.pedHitCd = 1.5;
                this.addWanted(1);
              }
            } else if (impact > 6) {
              this.damageCar(a, impact * 0.4, 'car');
              this.damageCar(b, impact * 0.4, 'car');
            }
          }
        }
      }
    }
    void dt;
  },

  handlePedHits(this: any, dt: number) {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 3.6) continue;
      for (const ped of this.peds.peds) {
        if (ped.state === 'down' || ped.state === 'flee') continue;
        const dx = ped.x - car.x;
        const dz = ped.z - car.z;
        if (dx * dx + dz * dz > 6.2) continue;
        this.peds.knockdown(ped, car.vx, car.vz);
        if (car.isPlayer) {
          car.vx *= 0.93;
          car.vz *= 0.93;
          if (this.pedHitCd <= 0) {
            this.pedHitCd = 2;
            this.addWanted(1);
            this.toast('Hit and run!', 'bad');
            this.audio.crash(8);
          }
        } else if (car.ai === 'police' && this.carObj && Math.hypot(car.x - this.carObj.x, car.z - this.carObj.z) < 40) {
          // cop cars occasionally clip a panicking pedestrian: funny, no penalty
        }
      }
    }
    void dt;
  },

  handlePlayerHurt(this: any, dt: number) {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 3) continue;
      const dx = this.player.x - car.x;
      const dz = this.player.z - car.z;
      const rr = car.radius + 0.35;
      if (dx * dx + dz * dz < rr * rr) {
        if (this.hpHurtCd <= 0) {
          const dmg = Math.min(45, car.speed * 2.2);
          this.health -= dmg;
          this.hpHurtCd = 0.9;
          this.hurtFlash = 1;
          this.hurtDir = wrapAngle(Math.atan2(dx, dz) - this.camYaw);
          this.audio.crash(car.speed * 0.5);
          const l = Math.hypot(dx, dz) || 1;
          const push = this.player;
          push.x = car.x + (dx / l) * (rr + 0.9);
          push.z = car.z + (dz / l) * (rr + 0.9);
          push.vx = (dx / l) * 6 + car.vx * 0.5;
          push.vz = (dz / l) * 6 + car.vz * 0.5;
          // make sure we did not get pushed into a wall
          const col = this.world.collideCircle(push.x, push.z, 0.36);
          push.x = col.x;
          push.z = col.z;
          if (this.health <= 0) {
            this.health = 0;
            this.wasted('You were run over');
            return;
          }
        }
      }
    }
    void dt;
  },

  handlePropHits(this: any) {
    for (const car of this.cars) {
      if (car.wrecked || car.speed < 2.5) continue;
      for (const p of this.props) {
        if (p.hit && this.time - p.hitT < 1.5) continue;
        const dx = p.mesh.position.x - car.x;
        const dz = p.mesh.position.z - car.z;
        const rr = car.radius + p.radius;
        if (dx * dx + dz * dz > rr * rr) continue;
        p.hit = true;
        p.hitT = this.time;
        if (p.agg) {
          this.physics.impulse(p.agg, car.vx * p.mass * 0.9, p.mass * 3.2 + car.speed * 0.2, car.vz * p.mass * 0.9, 0, 0.25, 0);
          this.physics.angularImpulse(p.agg, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4);
        } else {
          p.vx = car.vx * 1.15 + dx * 0.3;
          p.vz = car.vz * 1.15 + dz * 0.3;
          p.vy = 3.2 + car.speed * 0.08;
          p.sx = (Math.random() - 0.5) * 8;
          p.sz = (Math.random() - 0.5) * 8;
        }
        if (car.isPlayer) {
          car.vx *= 0.985;
          car.vz *= 0.985;
        }
      }
    }
    // fallback (non-physics) prop motion
    for (const p of this.props) {
      if (p.agg) continue;
      if (!p.hit) continue;
      p.vy -= 14 * (1 / 60);
      p.mesh.position.x += p.vx / 60;
      p.mesh.position.z += p.vz / 60;
      p.mesh.position.y += p.vy / 60;
      p.mesh.rotation.x += p.sx / 60;
      p.mesh.rotation.z += p.sz / 60;
      if (p.mesh.position.y < 0.3) {
        p.mesh.position.y = 0.3;
        p.vy = 0;
        p.vx *= 0.9;
        p.vz *= 0.9;
        p.sx *= 0.9;
        p.sz *= 0.9;
      }
    }
  },

  recycleTraffic(this: any) {
    const px = this.px();
    const pz = this.pz();
    for (const c of this.cars) {
      if (c.ai !== 'traffic' || c.isPlayer) continue;
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d > 200 && !c.occupied) {
        // abandoned traffic car: recycle it near the player
        c.aiTurn = 0;
        c.aiStuck = 0;
        placeTrafficCar(c, this.rng, px, pz, 70, 180);
      }
    }
    const wantTraffic = this.settings.quality === 'high' ? 16 : 10;
    const have = this.cars.filter((c: Car) => c.ai === 'traffic' && !c.isPlayer && !c.occupied).length;
    if (have < wantTraffic) this.spawnTraffic(60, 170);
    // trim very old abandoned cars if the list grows
    const parked = this.cars.filter((c: Car) => c.role === 'parked' && !c.wrecked);
    if (this.cars.length > 42 && parked.length > 4) {
      let far: Car | null = null;
      let farD = 60;
      for (const c of parked) {
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d > farD && c !== this.missions.active?.target) {
          far = c;
          farD = d;
        }
      }
      if (far) this.removeCar(far);
    }
  },

  /* ------------------------------------------------------------------ */
  /* Wanted level                                                        */
  /* ------------------------------------------------------------------ */

  updateWanted(this: any, dt: number) {
    if (this.wanted === 0) {
      this.heat = 0;
      return;
    }
    const px = this.px();
    const pz = this.pz();
    const cops = this.cars.filter((c: Car) => c.role === 'police' && !c.wrecked);
    let seen = false;
    let closest = 999;
    let copNearSlow = false;
    for (const c of cops) {
      const d = Math.hypot(c.x - px, c.z - pz);
      closest = Math.min(closest, d);
      if (d < 34) seen = true;
      if (d < 6.4 && c.speed < 9) copNearSlow = true;
    }
    // the helicopter keeps the suspect in sight: the heat does not cool while it is up
    if (this.heli && this.heli.active) seen = true;
    // escaping cooldown: one hidden timer per star (about 13 s at 1 star up to 25 s at 5 stars).
    // Police Scanner upgrade lengthens it by 25%. No cooling while any officer or the helicopter has eyes on you.
    const scanner = this.hasUpgrade && this.hasUpgrade('scanner');
    const threshold = (10 + this.wanted * 3) * (scanner ? 1.25 : 1);
    if (!seen) {
      this.heatTimer += dt;
      if (this.heatTimer > threshold) {
        this.heatTimer = 0;
        this.wanted = clamp(this.wanted - 1, 0, 5);
        this.heat = 0;
        if (this.wanted === 0) {
          this.toast('You lost the cops! Off the radar.', 'good');
        } else {
          this.toast(`Heat dropping · wanted ${'★'.repeat(this.wanted)} ${WANTED_NAMES[this.wanted]}`, 'info');
        }
        this.hudDirty = true;
        return;
      }
    } else {
      this.heatTimer = Math.max(0, this.heatTimer - dt * 2);
    }
    this.heat = clamp(this.heatTimer / threshold, 0, 1);

    // busted check
    const playerSpeed = this.carObj ? this.carObj.speed : Math.hypot(this.player.vx, this.player.vz);
    if (copNearSlow && playerSpeed < 3.2) {
      this.bustT += dt;
      if (this.bustT > 1.9) {
        this.bustT = 0;
        this.busted();
        return;
      }
    } else {
      this.bustT = Math.max(0, this.bustT - dt * 1.5);
    }
    void closest;
  },

  busted(this: any) {
    this.audio.fail();
    this.missions.onPlayerDown();
    const fine = Math.min(this.money, 200 + 60 * this.wanted);
    this.money -= fine;
    this.stats.busted++;
    this.downReason = 'busted';
    this.downTimer = 4.2;
    this.screen = 'busted';
    this.input.exitLock();
    this.bustT = 0;
    this.result = { ok: false, title: 'BUSTED', detail: `The cops grabbed you. Fine: $${fine}.` };
    this.audio.suspend();
    this.saveNow(true);
    this.pushHud(true);
  },

  wasted(this: any, reason: string) {
    if (this.screen === 'wasted' || this.screen === 'busted') return;
    this.audio.fail();
    this.missions.onPlayerDown();
    const bill = Math.min(this.money, 250);
    this.money -= bill;
    this.downReason = 'wasted';
    this.downTimer = 4.2;
    this.screen = 'wasted';
    this.input.exitLock();
    this.result = { ok: false, title: 'WASTED', detail: `${reason}. Hospital bill: $${bill}.` };
    this.audio.suspend();
    this.saveNow(true);
    this.pushHud(true);
  },

  respawnAfterDown(this: any) {
    if (this.carObj) this.exitCar();
    this.carObj = null;
    // Pass 11: respawn at your home property when you own one and have set it as home, else at the London spawn.
    let rx = this.world.spawn.x;
    let rz = this.world.spawn.z;
    const home = this.homeId ? PROPERTIES.find((p) => p.id === this.homeId) : null;
    if (home) {
      const sp = nearestRoad(home.x, home.z, 2, 40) || null;
      if (sp) {
        const col = this.world.collideCircle(sp.x, sp.z, 0.6);
        rx = col.x;
        rz = col.z;
      }
    }
    this.player.place(rx, rz, 0.6);
    this.health = 100;
    // Kevlar vest: keep half a vest after respawning
    this.armour = this.hasUpgrade && this.hasUpgrade('kevlar') ? 50 : 0;
    this.reloadT = 0;
    this.aiming = false;
    this.fireCd = 0;
    this.hurtFlash = 0;
    this.hurtDir = null;
    this.wanted = 0;
    this.bustT = 0;
    this.heat = 0;
    this.heatTimer = 0;
    this.result = null;
    if (this.clearPoliceTactics) this.clearPoliceTactics();
    for (const c of [...this.cars]) if (c.role === 'police') this.removeCar(c);
    this.camYaw = 0.6;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.camPos.set(this.player.x - Math.sin(this.camYaw) * 5.4, 2.7, this.player.z - Math.cos(this.camYaw) * 5.4);
    this.screen = 'playing';
    this.audio.resume();
    this.input.requestLock();
    this.toast('Patched up. Back on the street.', 'info');
    this.pushHud(true);
  },

  /* ------------------------------------------------------------------ */
  /* Camera                                                              */
  /* ------------------------------------------------------------------ */

  updateAttractCamera(this: any, dt: number) {
    this.attractT += dt;
    // slow aerial orbit around Westminster, the Eye and the City
    const a = this.attractT * 0.05 + 0.5;
    const cx = -8;
    const cz = 22;
    const r = 150;
    const h = 64 + Math.sin(this.attractT * 0.11) * 10;
    const pos = new Vector3(cx + Math.cos(a) * r, h, cz + Math.sin(a) * r);
    this.camera.position.copyFrom(pos);
    this.camera.setTarget(new Vector3(-12, 22 + Math.sin(this.attractT * 0.07) * 5, 20));
    if (Math.abs(this.camera.fov - 0.86) > 0.005) this.camera.fov = 0.86;
  },

  updateCamera(this: any, dt: number) {
    // cinematic camera override (intro cutscene, attract fly-by, debug shots)
    const cine = this.cinema;
    if (cine && cine.active) {
      this.camPos.copyFrom(cine.pos);
      this.camTarget.copyFrom(cine.target);
      this.camFov = cine.fov ?? 0.9;
      this.camera.position.copyFrom(cine.pos);
      this.camera.setTarget(new Vector3(cine.target.x, cine.target.y, cine.target.z));
      if (Math.abs(this.camera.fov - this.camFov) > 0.0005) this.camera.fov = this.camFov;
      return;
    }
    const car = this.carObj;
    let tx: number;
    let ty: number;
    let tz: number;
    let dist: number;
    let fovTarget: number;
    if (car) {
      // chase camera: yaw follows the car but lags more at speed, mouse orbit recentres
      const sp = clamp(car.speed / car.spec.maxSpeed, 0, 1);
      const wantYaw = car.yaw + this.camOrbit;
      // camera trails the car a little more (lag) and pulls back with speed, so speed reads as weight
      const follow = 7.4 - sp * 2.2;
      this.camYaw = angleLerp(this.camYaw, wantYaw, 1 - Math.exp(-follow * dt));
      dist = 7.2 + sp * 2.9;
      // look slightly ahead of the car along its velocity so fast driving reads well
      const lead = 0.05 + sp * 0.06;
      tx = car.x + car.vx * lead;
      tz = car.z + car.vz * lead;
      ty = 1.45;
      // slight FOV widening with speed
      fovTarget = 0.86 + sp * 0.3;
    } else {
      const aiming = !!this.aiming;
      dist = aiming ? 3.3 : 4.7;
      // over-the-shoulder offset: the camera sits to the right of the player
      const sh = aiming ? 0.74 : 0.42;
      const shoulderX = Math.cos(this.camYaw) * sh;
      const shoulderZ = -Math.sin(this.camYaw) * sh;
      tx = this.player.x + shoulderX;
      tz = this.player.z + shoulderZ;
      ty = this.player.y + 1.52;
      fovTarget = aiming ? 0.8 : 0.92;
    }
    const pitch = clamp(this.camPitch, -0.25, 1.1);
    const cy = Math.cos(pitch);
    const sy = Math.sin(pitch);
    const backX = Math.sin(this.camYaw);
    const backZ = Math.cos(this.camYaw);
    // keep the camera out of walls and street props: march along the boom and stop before the first blocker
    let clear = 1;
    const steps = 16;
    for (let i = 2; i <= steps; i++) {
      const f = i / steps;
      const mx = tx - backX * dist * cy * f;
      const mz = tz - backZ * dist * cy * f;
      if (this.world.blocked(mx, mz, 0.5) || this.world.collideProps(mx, mz, 0.22).hit) {
        clear = Math.max(0.14, (i - 1) / steps);
        break;
      }
    }
    let d = dist * clear;
    let dx = tx - backX * d * cy;
    let dz = tz - backZ * d * cy;
    let dy = ty + d * sy + 0.5;
    if (car && clear < 0.75) {
      // boom pulled in near a wall: lift the camera over the car roof instead of clipping through it
      dy += (0.75 - clear) * 3.4;
    }
    const gy = this.world.groundY ? this.world.groundY(dx, dz) : 0;
    if (dy < gy + 0.65) dy = gy + 0.65;
    // smooth follow: heavier than before so the camera settles instead of jittering
    const kp = 1 - Math.exp(-(car ? 9.5 : 14) * dt);
    const kt = 1 - Math.exp(-(car ? 13 : 20) * dt);
    this.camPos.x += (dx - this.camPos.x) * kp;
    this.camPos.y += (dy - this.camPos.y) * kp;
    this.camPos.z += (dz - this.camPos.z) * kp;
    // never let the smoothed camera stay inside a wall after a fast turn
    if (this.world.blocked(this.camPos.x, this.camPos.z, 0.35)) {
      this.camPos.x = dx;
      this.camPos.z = dz;
    }
    this.camTarget.x += (tx - this.camTarget.x) * kt;
    this.camTarget.y += (ty - this.camTarget.y) * kt;
    this.camTarget.z += (tz - this.camTarget.z) * kt;
    this.camFov += (fovTarget - this.camFov) * Math.min(1, 4.5 * dt);
    this.camera.position.copyFrom(this.camPos);
    // impact shake: decays fast, a few centimetres of jitter reads as a hard hit
    const shake = this.camShake || 0;
    if (shake > 0.001) {
      this.camShake = Math.max(0, shake - dt * 2.4);
      const sk = shake * shake * 0.42;
      this.camera.position.x += (Math.random() - 0.5) * sk;
      this.camera.position.y += (Math.random() - 0.5) * sk;
      this.camera.position.z += (Math.random() - 0.5) * sk;
    }
    this.camera.setTarget(new Vector3(this.camTarget.x, this.camTarget.y + (car ? 0.35 : 0.15), this.camTarget.z));
    // subtle camera roll in corners and slides (chase camera leans against the slide, like the benchmark games)
    const rollTarget = car ? clamp(-car.vl * 0.0055 - (car.slipK || 0) * 0.03, -0.06, 0.06) : 0;
    this.camRoll = (this.camRoll || 0) + (rollTarget - (this.camRoll || 0)) * (1 - Math.exp(-5 * dt));
    if ('roll' in this.camera) this.camera.roll = this.camRoll;
    if (Math.abs(this.camera.fov - this.camFov) > 0.0005) this.camera.fov = this.camFov;
    // the pointer-lock hint: if the lock was lost, pause
    if (this.wasLocked && !this.input.locked && this.screen === 'playing' && document.hasFocus()) {
      this.wasLocked = false;
    }
    if (this.input.locked) this.wasLocked = true;
  },

  minimapLandmarks(this: any, markets: { x: number; z: number; color: string }[]): any[] {
    const out: any[] = [];
    out.push({ x: this.storePos.x, z: this.storePos.z, kind: 'store', label: '$' });
    const job = markets.length ? markets[0] : { x: this.world.spawn.x + 40, z: this.world.spawn.z - 30 };
    out.push({ x: job.x, z: job.z, kind: 'job', label: '!' });
    // police: nearest active cruiser, else a central station marker (Charing Cross)
    let cop: Car | null = null;
    let copD = 1e9;
    for (const c of this.cars) {
      if (c.role !== 'police' || c.wrecked) continue;
      const d = Math.hypot(c.x - this.px(), c.z - this.pz());
      if (d < copD) {
        cop = c;
        copD = d;
      }
    }
    if (cop) out.push({ x: cop.x, z: cop.z, kind: 'police', label: 'P' });
    else out.push({ x: 2, z: -8, kind: 'police', label: 'P' });
    // Canary Wharf docks and Hyde Park
    out.push({ x: 281, z: 10, kind: 'docks', label: 'D' });
    out.push({ x: -96, z: 2, kind: 'park', label: 'T' });
    // Westminster Motors and the properties from the city map data
    for (const lm of this.mapData?.landmarks ?? []) {
      if (lm.kind === 'dealer') out.push({ x: lm.x, z: lm.z, kind: 'dealer', label: 'M' });
      else if (lm.kind === 'property') {
        const owned = (this.ownedProperties || []).includes(lm.id);
        out.push({ x: lm.x, z: lm.z, kind: owned ? 'propertyOwned' : 'property', label: owned ? '$' : 'H' });
      }
    }
    return out;
  },

  drawMinimap(this: any) {
    if (!this.minimap) return;
    const px = this.px();
    const pz = this.pz();
    const markers = this.missions.getMarkers();
    const zoom = this.mapZoom ?? 1;
    const base = this.carObj ? 150 : 100;
    this.minimap.draw({
      px,
      pz,
      yaw: this.carObj ? this.carObj.yaw : this.player.yaw,
      inCar: !!this.carObj,
      cars: this.cars.map((c: Car) => ({ x: c.x, z: c.z, yaw: c.yaw, role: c.role, wrecked: c.wrecked, isPlayer: c.isPlayer })),
      peds: this.peds.peds.map((p: Ped) => ({ x: p.x, z: p.z })),
      markers,
      landmarks: this.minimapLandmarks(markers),
      buildings: this.world.buildings,
      time: this.time,
      range: base * zoom,
      route: this.routePts && this.routePts.length ? this.routePts : null,
      routeTarget: this.routeTarget,
      district: this.world.districtName(px, pz),
      wanted: this.wanted,
      heat: this.heat,
    });
  },

  /* ------------------------------------------------------------------ */
  /* Audio                                                               */
  /* ------------------------------------------------------------------ */

  simAudio(this: any, dt: number) {
    const car = this.carObj;
    const active = this.screen === 'playing' || this.screen === 'intro';
    let rpm = 0;
    let throttle = 0;
    let slipping = 0;
    let gear = 0;
    let speedRatio = 0;
    let drifting = 0;
    if (car) {
      const spd = Math.abs(car.vf);
      speedRatio = clamp(spd / car.spec.maxSpeed, 0, 1);
      // gears: each gear pulls the revs back a little, so the engine note rises and drops on shifts
      const kd = car.spec.kind;
      const bounds = kd === 'van' || kd === 'courier' ? [0, 7, 15, 23, 42] : kd === 'sports' || kd === 'gt' || kd === 'exotic' ? [0, 12, 24, 36, 64] : kd === 'bus' || kd === 'lorry' ? [0, 6, 12, 18, 30] : [0, 9, 19, 29, 50];
      while (gear < 3 && spd > bounds[gear + 1]) gear++;
      const lo = bounds[gear];
      const hi = bounds[gear + 1];
      const frac = clamp((spd - lo) / Math.max(1, hi - lo), 0, 1);
      rpm = gear === 0 ? 0.1 + frac * 0.78 : 0.24 + frac * 0.72;
      if (car.gear !== gear) {
        // brief rev dip when a new gear engages
        car.heaveV += 0.25;
        car.gear = gear;
      }
      const thr = this.input.isDown('KeyW') || this.input.isDown('ArrowUp') ? 1 : 0;
      throttle = thr;
      rpm = clamp(rpm + thr * 0.12, 0, 1.25);
      const hb = this.input.isDown('Space') ? 1 : 0;
      slipping = clamp(Math.abs(car.vl) * 1.8 + (hb ? Math.abs(car.vf) * 0.2 : 0), 0, 8);
      drifting = clamp(car.slipK * 1.2 + (hb && spd > 5 ? 0.55 : 0), 0, 1);
    }
    let siren = false;
    if (this.wanted > 0) {
      for (const c of this.cars) {
        if (c.role === 'police' && !c.wrecked && Math.hypot(c.x - this.player.x, c.z - this.player.z) < 95) {
          siren = true;
          break;
        }
      }
    }
    // per-class engine tone; duck the radio/engine bed a little while on foot so the city and footsteps sit forward
    this.audio.setEngineKind(car ? car.spec.kind : 'sedan');
    this.audio.setDuck(car ? 0 : 0.5);
    this.audio.update(dt, {
      rpm,
      throttle,
      slipping,
      siren,
      active,
      sirenPulse: (Math.sin(this.time * 7) + 1) / 2,
      gear,
      speedRatio,
      drifting,
      ambience: active || this.screen === 'title',
    });
  },

  /* ------------------------------------------------------------------ */
  /* HUD push                                                            */
  /* ------------------------------------------------------------------ */

  /** Draw crosshair, hit markers, wounds and health bars on the 2D overlay. */
  drawHud2d(this: any) {
    if (!this.hud2d || !this.hud2dCanvas) return;
    const cw = this.hud2dCanvas.clientWidth || window.innerWidth;
    const ch = this.hud2dCanvas.clientHeight || window.innerHeight;
    this.hud2d.resize(cw, ch);
    const bars: Hud2dBar[] = [];
    const rw = this.engine.getRenderWidth();
    const rh = this.engine.getRenderHeight();
    if (rw > 0 && rh > 0) {
      const vp = this.camera.viewport.toGlobal(rw, rh);
      const tm = this.scene.getTransformMatrix();
      const sx = cw / rw;
      const sy = ch / rh;
      const px = this.px();
      const pz = this.pz();
      for (const ped of this.peds.peds) {
        if (!ped.active || ped.state === 'down' || ped.dead) continue;
        const isTarget = this.hitTargetPeds.has(ped.id);
        const hurt = ped.health < ped.maxHealth;
        if (!hurt && !isTarget && ped.faction === 'civilian') continue;
        if (Math.hypot(ped.x - px, ped.z - pz) > 55) continue;
        const p = Vector3.Project(new Vector3(ped.x, ped.y + 2.06, ped.z), Matrix.Identity(), tm, vp);
        if (p.z < 0 || p.z > 1) continue;
        bars.push({
          x: p.x * sx,
          y: p.y * sy,
          frac: ped.health / ped.maxHealth,
          hostile: ped.faction !== 'civilian',
          target: isTarget,
          label: isTarget ? 'TARGET' : ped.faction === 'cop' ? 'VCPD' : undefined,
        });
      }
    }
    const spec = WEAPONS[this.weapon as WeaponId];
    const spreadBase = 5 + spec.spread * 240 + this.recoil * 240;
    const spread = this.aiming ? spreadBase * 0.45 : this.carObj ? spreadBase * 1.3 : spreadBase;
    const armed = spec.id !== 'fists';
    this.hud2d.draw({
      crosshair: this.carObj ? spec.driveBy : true,
      aiming: this.aiming,
      inCar: !!this.carObj,
      armed,
      spread,
      hitT: this.hitT,
      hitKill: this.hitKill,
      reload: this.reloadT > 0 && spec.reloadTime > 0 ? 1 - this.reloadT / spec.reloadTime : 0,
      bars,
      hurt: Math.max(0, this.hurtFlash),
      hurtDir: this.hurtDir,
    });
  },

  pushHud(this: any, force: boolean) {
    void force;
    const now = this.time;
    const car = this.carObj;
    const h = ((this.clock % 24) + 24) % 24;
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const clockStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const px = this.px();
    const pz = this.pz();
    // Pass 11 district banner: fires once when the player's district changes while playing
    // (not on first spawn, respawn or reload). pushHud runs at least every 0.1 s.
    const mapDist = this.world && this.player ? this.world.districtName(px, pz) : '';
    if (this.screen === 'playing' && mapDist) {
      if (this._hudDistrict === undefined) this._hudDistrict = mapDist;
      else if (mapDist !== this._hudDistrict) {
        this._hudDistrict = mapDist;
        const def = DISTRICTS.find((d) => d.name === mapDist);
        this._bannerAt = this.time;
        this._bannerInfo = { name: def ? def.name : mapDist, blurb: def ? def.blurb : '' };
      }
    } else if (this.screen !== 'playing' && !this.loading) {
      this._hudDistrict = undefined;
    }
    const bannerAge = this._bannerAt != null ? this.time - this._bannerAt : 99;
    const nearDef = districtAt(px, pz);
    const hud: HudState = {
      screen: this.screen,
      introT: this.screen === 'intro' ? this.introT || 0 : 0,
      loading: this.loading,
      loadProgress: this.loadProgress,
      money: this.money,
      wanted: this.wanted,
      heat: this.heat,
      health: Math.max(0, Math.round(this.health)),
      inCar: !!car,
      carName: car ? car.spec.name : '',
      speedKmh: car ? Math.round(car.speed * 3.6) : 0,
      carHealth: car ? Math.max(0, Math.round((car.health / car.maxHealth) * 100)) : 0,
      prompt: this.prompt,
      mission: this.missions ? this.missions.view() : null,
      clock: clockStr,
      phase: this.env ? this.env.state.phase : 'Day',
      district: this.world && this.player ? this.world.districtName(this.px(), this.pz()) : '',
      toasts: this.toasts.filter((t: Toast) => t.until > now).map((t: Toast) => ({ id: t.id, text: t.text, kind: t.kind, at: t.until - 4.2 })),
      stats: { ...this.stats },
      settings: { ...this.settings },
      hasSave: this.hasSave,
      savedMoney: this.savedMoney,
      saveNote: this.saveNote,
      result: this.result,
      showHelp: false,
      armour: Math.max(0, Math.round(this.armour)),
      weapon: this.weapon,
      weaponName: WEAPONS[this.weapon as WeaponId].name,
      clip: this.arsenal[this.weapon].clip,
      reserve: this.arsenal[this.weapon].reserve,
      reloading: this.reloadT > 0,
      aiming: this.aiming,
      weapons: WEAPON_ORDER.map((id) => ({
        id,
        name: WEAPONS[id].name,
        slot: WEAPONS[id].slot,
        clip: this.arsenal[id].clip,
        reserve: this.arsenal[id].reserve,
        owned: this.arsenal[id].owned,
        active: id === this.weapon,
      })),
      ai: this.aiNpc
        ? this.aiNpc.hud()
        : { enabled: false, state: 'off', progress: 0, loadedMB: 0, totalMB: 0, device: null, note: '', downloaded: false },
      dialogue: this.aiView ? this.aiView() : null,
      loadInfo: this.loadInfo
        ? { ...this.loadInfo, failed: [...(this.loadInfo.failed || [])], percent: this.loading ? this.loadInfo.percent : 1 }
        : {
            loadedFiles: 0,
            totalFiles: 0,
            bytes: 0,
            totalBytes: 0,
            label: '',
            percent: this.loadProgress,
            stage: 'files',
            voice: false,
            failed: [],
            error: false,
            note: '',
          },
      voice: this.voice
        ? this.voice.hud()
        : { state: 'off', progress: 0, loadedMB: 0, totalMB: 0, device: null, note: '', downloaded: false },
      routeActive: !!this.routeTarget,
      routeDist: this.routeTarget && this.routeDistance ? Math.round(this.routeDistance()) : null,
      radio: this.radioInfo ? this.radioInfo() : { name: 'Neon FM 103.9', station: 1, on: true },
      ownedVehicles: [...(this.ownedVehicles || [])],
      ownedProperties: [...(this.ownedProperties || [])],
      wantedLabel: this.wanted > 0 ? WANTED_NAMES[this.wanted] ?? '' : '',
      districtBlurb: nearDef ? nearDef.blurb : '',
      banner: this._bannerInfo && bannerAge < 5 ? { name: this._bannerInfo.name, blurb: this._bannerInfo.blurb, n: Math.max(0, 5 - bannerAge) } : null,
      travelFx: this.travelFx ?? 0,
      ownedUpgrades: [...(this.ownedUpgrades || [])],
      home: this.homeId ?? null,
    };
    this.hudDirty = false;
    this.cb.onHud(hud);
  }
};
export type GameExtras3Shape = typeof GameExtras3;
