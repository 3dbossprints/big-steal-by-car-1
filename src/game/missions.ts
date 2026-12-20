import { Color3, Mesh, MeshBuilder, type Scene, StandardMaterial, TransformNode } from './needle';
import { HALF, N, NODES, P, ROAD_HALF, clamp, nodePos } from './constants';
import type { Car, CarKind, CarRole } from './car';
import type { Player } from './actors';
import type { Rng } from './rng';
import type { MissionKind, MissionView } from './types';
import type { World } from './world';

export interface MissionHost {
  scene: Scene;
  world: World;
  rng: Rng;
  player: Player;
  playerCar(): Car | null;
  spawnMissionCar(kind: CarKind, x: number, z: number, yaw: number, role: CarRole, color: string): Car;
  removeCar(car: Car): void;
  addMoney(n: number): void;
  addWanted(n: number): void;
  setWanted(n: number, silent?: boolean): void;
  toast(text: string, kind?: 'cash' | 'info' | 'bad' | 'good'): void;
  pickupSfx(): void;
  cashSfx(): void;
  failSfx(): void;
  finish(ok: boolean, money: number, title: string, detail: string): void;
  px(): number;
  pz(): number;
  /** Spawn the marked hit target on foot and return its ped id. */
  spawnHitTarget(x: number, z: number): number;
  /** Position and life state of a ped id. */
  pedInfo(id: number): { x: number; z: number; dead: boolean } | null;
}

export interface JobInfo {
  kind: MissionKind;
  title: string;
  blurb: string;
  reward: number;
  tag: string;
}

export const JOBS: JobInfo[] = [
  {
    kind: 'delivery',
    title: 'Hot Package',
    tag: 'DELIVERY',
    blurb: 'Grab a sealed parcel from a drop point and deliver it across town before the clock runs out.',
    reward: 750,
  },
  {
    kind: 'theft',
    title: 'Midnight Collector',
    tag: 'THEFT',
    blurb: 'A one-off neon-pink Marlin GT is parked in town. Steal it, shake the heat and bring it to the chop shop.',
    reward: 1800,
  },
  {
    kind: 'race',
    title: 'Sunset Sprint',
    tag: 'STREET RACE',
    blurb: 'Beat a rival driver through seven checkpoints on the city grid. Bring a fast car.',
    reward: 1500,
  },
  {
    kind: 'getaway',
    title: 'Heat Wave',
    tag: 'GETAWAY',
    blurb: 'The cops are already on you. Stay free for 80 seconds: outrun them, do not get busted.',
    reward: 1200,
  },
  {
    kind: 'robbery',
    title: 'The Big Score',
    tag: 'ROBBERY',
    blurb: 'Hit the corner store, crack the safe while the cops roll in, then carry the bag to the fence. Bring a gun.',
    reward: 2400,
  },
  {
    kind: 'hit',
    title: 'The Contract',
    tag: 'HIT',
    blurb: 'A marked man is out on the street. Take him out with a gun, then lose the heat before it sticks.',
    reward: 1600,
  },
];

interface Pt {
  x: number;
  z: number;
}

interface ActiveMission {
  kind: MissionKind;
  title: string;
  phase: number;
  timer: number | null;
  timeLeft: number;
  reward: number;
  pickup?: Pt;
  dropoff?: Pt;
  target?: Car | null;
  start?: Pt;
  checkpoints?: Pt[];
  cpIndex: number;
  rival?: Car | null;
  rivalIndex: number;
  rivalDone: boolean;
  raceStarted: boolean;
  elapsed: number;
  holdT: number;
  targetPed: number | null;
}

const COLORS: Record<string, Color3> = {
  yellow: new Color3(1, 0.8, 0.22),
  green: new Color3(0.25, 1, 0.55),
  blue: new Color3(0.3, 0.72, 1),
  purple: new Color3(0.78, 0.4, 1),
  red: new Color3(1, 0.25, 0.3),
};

function d2(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export class MissionSystem {
  active: ActiveMission | null = null;
  private beam: Mesh;
  private ring: Mesh;
  private gem: Mesh;
  private beamMat: StandardMaterial;
  private ringMat: StandardMaterial;
  private gemMat: StandardMaterial;
  private markerRoot: TransformNode;
  private t = 0;

  constructor(private host: MissionHost) {
    const scene = host.scene;
    this.markerRoot = new TransformNode('markerRoot', scene);
    this.beamMat = new StandardMaterial('markerBeamMat', scene);
    this.beamMat.disableLighting = true;
    this.beamMat.emissiveColor = COLORS.yellow.clone();
    this.beamMat.diffuseColor = new Color3(0, 0, 0);
    this.beamMat.specularColor = new Color3(0, 0, 0);
    this.beamMat.alpha = 0.24;
    this.beamMat.alphaMode = 1;
    this.beamMat.backFaceCulling = false;
    this.beamMat.disableDepthWrite = true;

    this.beam = MeshBuilder.CreateCylinder('markerBeam', { diameter: 4.6, height: 90, tessellation: 20, cap: Mesh.NO_CAP }, scene);
    this.beam.material = this.beamMat;
    this.beam.isPickable = false;
    this.beam.parent = this.markerRoot;

    this.ringMat = new StandardMaterial('markerRingMat', scene);
    this.ringMat.disableLighting = true;
    this.ringMat.emissiveColor = COLORS.yellow.clone();
    this.ringMat.diffuseColor = new Color3(0, 0, 0);
    this.ringMat.specularColor = new Color3(0, 0, 0);
    this.ring = MeshBuilder.CreateTorus('markerRing', { diameter: 7.5, thickness: 0.28, tessellation: 28 }, scene);
    this.ring.material = this.ringMat;
    this.ring.isPickable = false;
    this.ring.parent = this.markerRoot;

    this.gemMat = new StandardMaterial('markerGemMat', scene);
    this.gemMat.disableLighting = true;
    this.gemMat.emissiveColor = COLORS.yellow.scale(2.4);
    this.gemMat.diffuseColor = new Color3(0, 0, 0);
    this.gemMat.specularColor = new Color3(0, 0, 0);
    this.gem = MeshBuilder.CreateCylinder('markerGem', { diameterTop: 0, diameterBottom: 1.5, height: 2.4, tessellation: 4 }, scene);
    this.gem.material = this.gemMat;
    this.gem.isPickable = false;
    this.gem.parent = this.markerRoot;

    this.markerRoot.setEnabled(false);
  }

  /* --------------------------- helpers --------------------------- */

  private sidewalkPoint(from: Pt | null, minD: number, maxD: number): Pt {
    const rng = this.host.rng;
    let best: Pt = { x: 130, z: 130 };
    for (let tries = 0; tries < 80; tries++) {
      const bx = rng.int(0, N - 1);
      const bz = rng.int(0, N - 1);
      const c = rng.int(0, 3);
      const x0 = bx * P - HALF;
      const z0 = bz * P - HALF;
      const a = x0 + ROAD_HALF + 2;
      const b = x0 + P - ROAD_HALF - 2;
      const a2 = z0 + ROAD_HALF + 2;
      const b2 = z0 + P - ROAD_HALF - 2;
      const pt: Pt = c === 0 ? { x: a, z: a2 } : c === 1 ? { x: b, z: a2 } : c === 2 ? { x: b, z: b2 } : { x: a, z: b2 };
      best = pt;
      if (!from) return pt;
      const d = d2(pt, from);
      if (d >= minD && d <= maxD) return pt;
    }
    return best;
  }

  private nearNode(x: number, z: number): Pt {
    const i = clamp(Math.round((x + HALF) / P), 0, NODES - 1);
    const j = clamp(Math.round((z + HALF) / P), 0, NODES - 1);
    return { x: nodePos(i), z: nodePos(j) };
  }

  /* --------------------------- lifecycle --------------------------- */

  start(kind: MissionKind): boolean {
    if (this.active) {
      this.cleanupCars();
      this.active = null;
      this.markerRoot.setEnabled(false);
    }
    const H = this.host;
    const rng = H.rng;
    const px = H.px();
    const pz = H.pz();
    const here: Pt = { x: px, z: pz };
    const job = JOBS.find((j) => j.kind === kind)!;
    const base: ActiveMission = {
      kind,
      title: job.title,
      phase: 0,
      timer: null,
      timeLeft: 0,
      reward: job.reward,
      cpIndex: 0,
      rivalIndex: 0,
      rivalDone: false,
      raceStarted: false,
      elapsed: 0,
      holdT: 0,
      targetPed: null,
    };

    if (kind === 'delivery') {
      base.pickup = this.sidewalkPoint(here, 110, 280);
      base.dropoff = this.sidewalkPoint(base.pickup, 140, 330);
      base.timer = 125;
      base.timeLeft = 125;
    } else if (kind === 'theft') {
      let spot = H.world.randomParking(rng, here, 140);
      for (let i = 0; i < 10 && d2(spot, here) < 120; i++) spot = H.world.randomParking(rng, here, 140);
      const spotX = spot.x;
      const spotZ = spot.z;
      const spotYaw = spot.yaw;
      base.target = H.spawnMissionCar('gt', spotX, spotZ, spotYaw, 'mission', '#ff4fa3');
      const drop = H.world.randomParking(rng, base.target, 170);
      base.dropoff = { x: drop.x, z: drop.z };
      base.timer = 145;
      base.timeLeft = 145;
    } else if (kind === 'race') {
      const s = this.nearNode(px, pz);
      base.start = s;
      // build a checkpoint loop along the road grid starting at the nearest junction
      const si = clamp(Math.round((s.x + HALF) / P), 0, NODES - 1);
      const sj = clamp(Math.round((s.z + HALF) / P), 0, NODES - 1);
      const dirs: [number, number][] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ];
      const pts: Pt[] = [];
      let ci = si;
      let cj = sj;
      let dIdx = rng.int(0, 3);
      // choose an initial direction that has at least 2 free steps
      for (let k = 0; k < 4; k++) {
        const [di, dj] = dirs[(dIdx + k) % 4];
        if (ci + di * 2 >= 0 && ci + di * 2 < NODES && cj + dj * 2 >= 0 && cj + dj * 2 < NODES) {
          dIdx = (dIdx + k) % 4;
          break;
        }
      }
      let [di, dj] = dirs[dIdx];
      let remaining = 7;
      let guard = 0;
      while (remaining > 0 && guard++ < 40) {
        // try straight first, then a random turn that fits inside the grid
        const turnRoll = rng.next();
        const candidates: [number, number][] = [];
        if (turnRoll < 0.55) candidates.push([di, dj], [dj, -di], [-dj, di]);
        else if (turnRoll < 0.78) candidates.push([di, dj], [dj, -di], [-dj, di]);
        else candidates.push([di, dj], [-dj, di], [dj, -di]);
        let moved = false;
        for (const [ndi, ndj] of candidates) {
          const ni = ci + ndi;
          const nj = cj + ndj;
          if (ni < 0 || nj < 0 || ni >= NODES || nj >= NODES) continue;
          // leave room for at least one more step after this one
          const hasRoom = (ni + ndi >= 0 && ni + ndi < NODES && nj + ndj >= 0 && nj + ndj < NODES) || remaining === 1;
          if (!hasRoom && guard < 35) continue;
          ci = ni;
          cj = nj;
          di = ndi;
          dj = ndj;
          pts.push({ x: nodePos(ci), z: nodePos(cj) });
          remaining--;
          moved = true;
          break;
        }
        if (!moved) break;
      }
      base.checkpoints = pts;
      // rival sits on the grid line beside the start, facing the first leg
      const [fdi, fdj] = [pts[0].x - s.x, pts[0].z - s.z];
      const flen = Math.hypot(fdi, fdj) || 1;
      const rx = fdj / flen;
      const rz = -fdi / flen;
      const rival = H.spawnMissionCar('sports', s.x + rx * 3.4 - (fdi / flen) * 6, s.z + rz * 3.4 - (fdj / flen) * 6, Math.atan2(fdi, fdj), 'rival', '#39d9ff');
      rival.ai = 'rival';
      base.rival = rival;
    } else if (kind === 'getaway') {
      base.timer = 80;
      base.timeLeft = 80;
      H.addWanted(3);
    } else if (kind === 'robbery') {
      base.pickup = this.sidewalkPoint(here, 80, 240);
      base.dropoff = this.sidewalkPoint(base.pickup, 170, 340);
      base.timer = 165;
      base.timeLeft = 165;
    } else if (kind === 'hit') {
      const pos = this.sidewalkPoint(here, 65, 210);
      base.targetPed = H.spawnHitTarget(pos.x, pos.z);
    }

    this.active = base;
    this.markerRoot.setEnabled(false);
    return true;
  }

  private cleanupCars() {
    const a = this.active;
    if (!a) return;
    if (a.rival) {
      this.host.removeCar(a.rival);
      a.rival = null;
    }
    if (a.target && this.host.playerCar() !== a.target) {
      // leave the un-stolen car where it is; it becomes a parked car
      a.target.role = 'parked';
    }
  }

  /** Finish the mission through the host (pays out and shows the banner). */
  private end(ok: boolean, detail: string, money = 0) {
    const a = this.active;
    if (!a) return;
    this.cleanupCars();
    this.active = null;
    this.markerRoot.setEnabled(false);
    this.host.finish(ok, ok ? money : 0, a.title, detail);
  }

  fail(reason: string) {
    if (!this.active) return;
    this.host.failSfx();
    this.end(false, reason);
  }

  /** Player got busted or wasted. */
  onPlayerDown() {
    if (this.active) this.fail(this.active.kind === 'getaway' ? 'The heat caught up with you' : 'You went down');
  }

  /* --------------------------- race helpers --------------------------- */

  raceStarted(): boolean {
    return !!this.active && this.active.kind === 'race' && this.active.phase === 1;
  }

  rivalTarget(): Pt | null {
    const a = this.active;
    if (!a || a.kind !== 'race' || a.phase !== 1 || !a.checkpoints) return null;
    if (a.rivalDone || a.rivalIndex >= a.checkpoints.length) return null;
    return a.checkpoints[a.rivalIndex];
  }

  rivalSpeed(): number {
    const a = this.active;
    if (!a || a.kind !== 'race' || a.phase !== 1 || !a.checkpoints) return 27;
    const playerProg = a.cpIndex;
    const gap = a.rivalIndex - playerProg;
    if (gap >= 2) return 22.5; // rubber band: let the player catch up
    if (gap <= -1) return 31.5;
    return 27.5;
  }

  /* --------------------------- per-frame update --------------------------- */

  update(dt: number) {
    this.t += dt;
    const a = this.active;
    if (!a) return;
    const H = this.host;
    a.elapsed += dt;
    const car = H.playerCar();
    const pPos: Pt = car ? { x: car.x, z: car.z } : { x: H.player.x, z: H.player.z };
    const reach = car ? 6.5 : 4.2;
    const pDist = (pt: Pt, r = reach) => Math.hypot(pPos.x - pt.x, pPos.z - pt.z) < r;

    // timers
    if (a.timer != null) {
      a.timeLeft -= dt;
      if (a.timeLeft <= 0) {
        if (a.kind === 'getaway') {
          H.setWanted(0, true);
          H.toast('You lost the heat', 'good');
          this.end(true, 'You stayed free. The heat is off.', a.reward);
          return;
        }
        this.fail('Out of time');
        return;
      }
    }

    if (a.kind === 'delivery') {
      if (a.phase === 0 && a.pickup && pDist(a.pickup, car ? 7 : 4.5)) {
        a.phase = 1;
        if (a.timer != null) a.timeLeft += 15;
        H.pickupSfx();
        H.toast('Package secured. Deliver it!', 'good');
      } else if (a.phase === 1 && a.dropoff && pDist(a.dropoff, car ? 7.5 : 4.5)) {
        const spare = Math.max(0, Math.floor(a.timeLeft));
        const bonus = spare * 5;
        H.cashSfx();
        this.end(true, `Delivered with ${spare}s to spare (time bonus $${bonus})`, a.reward + bonus);
        return;
      }
    } else if (a.kind === 'theft') {
      const tgt = a.target;
      if (!tgt) return;
      if (a.phase === 0) {
        if (car === tgt) {
          a.phase = 1;
          a.timeLeft += 20;
          H.addWanted(2);
          H.pickupSfx();
          H.toast('Grand theft auto! The cops are on you.', 'bad');
        }
      } else {
        if (tgt.wrecked) {
          this.fail('The Marlin GT is wrecked');
          return;
        }
        if (car === tgt && a.dropoff && Math.hypot(tgt.x - a.dropoff.x, tgt.z - a.dropoff.z) < 9.5) {
          const spare = Math.max(0, Math.floor(a.timeLeft));
          const bonus = spare * 5;
          H.cashSfx();
          this.end(true, `Clean car, clean getaway (time bonus $${bonus})`, a.reward + bonus);
          return;
        }
      }
    } else if (a.kind === 'race') {
      const cps = a.checkpoints;
      const rival = a.rival;
      if (!cps || cps.length === 0) {
        this.end(false, 'Race route missing');
        return;
      }
      if (a.phase === 0 && a.start) {
        if (car && Math.hypot(car.x - a.start.x, car.z - a.start.z) < 10.5) {
          a.phase = 1;
          a.raceStarted = true;
          H.pickupSfx();
          H.toast('GO! Hit every checkpoint before your rival.', 'good');
        }
      } else if (a.phase === 1) {
        const cp = cps[a.cpIndex];
        if (cp && Math.hypot(pPos.x - cp.x, pPos.z - cp.z) < 10.5) {
          a.cpIndex++;
          if (a.cpIndex >= cps.length) {
            H.cashSfx();
            this.end(true, 'You crossed the line first. The city is yours.', a.reward);
            return;
          }
          H.pickupSfx();
          H.toast(`Checkpoint ${a.cpIndex}/${cps.length}`, 'info');
        }
        if (rival && !a.rivalDone) {
          const rcp = cps[a.rivalIndex];
          if (rcp && Math.hypot(rival.x - rcp.x, rival.z - rcp.z) < 8.5) {
            a.rivalIndex++;
            if (a.rivalIndex >= cps.length) {
              a.rivalDone = true;
              this.fail('Your rival crossed the line first');
              return;
            }
          }
        }
      }
    } else if (a.kind === 'getaway') {
      if (a.timeLeft > 0 && a.timeLeft <= 3.01 && Math.abs(a.timeLeft - 3) < dt + 0.02) {
        H.toast('3 more seconds!', 'info');
      }
    } else if (a.kind === 'robbery') {
      if (a.phase === 0 && a.pickup && pDist(a.pickup, car ? 7 : 4.5)) {
        a.phase = 1;
        a.holdT = 0;
        H.pickupSfx();
        H.toast('Crack the safe. Stay in the store!', 'info');
      } else if (a.phase === 1 && a.pickup) {
        const inStore = pDist(a.pickup, car ? 9 : 5);
        a.holdT = inStore ? a.holdT + dt : Math.max(0, a.holdT - dt * 0.6);
        if (inStore && a.holdT >= 5) {
          a.phase = 2;
          H.addWanted(2);
          H.pickupSfx();
          H.toast('Bag secured! The cops are coming — get to the fence.', 'bad');
        }
      } else if (a.phase === 2 && a.dropoff && pDist(a.dropoff, car ? 8.5 : 5)) {
        const spare = Math.max(0, Math.floor(a.timeLeft));
        const bonus = spare * 5;
        H.cashSfx();
        this.end(true, `Bag handed over with ${spare}s to spare (time bonus $${bonus})`, a.reward + bonus);
        return;
      }
    } else if (a.kind === 'hit') {
      if (a.targetPed != null) {
        const info = H.pedInfo(a.targetPed);
        if (info && info.dead) {
          H.cashSfx();
          H.toast('Contract complete. Lose the heat to stay clean.', 'good');
          this.end(true, 'Target eliminated. Payment wired.', a.reward);
          return;
        }
      }
    }

    this.syncMarker(pPos);
  }

  /* --------------------------- markers --------------------------- */

  getMarkers(): { x: number; z: number; color: string }[] {
    const a = this.active;
    if (!a) return [];
    const out: { x: number; z: number; color: string }[] = [];
    if (a.kind === 'delivery') {
      if (a.phase === 0 && a.pickup) out.push({ x: a.pickup.x, z: a.pickup.z, color: 'yellow' });
      else if (a.dropoff) out.push({ x: a.dropoff.x, z: a.dropoff.z, color: 'green' });
    } else if (a.kind === 'theft') {
      if (a.phase === 0 && a.target) out.push({ x: a.target.x, z: a.target.z, color: 'yellow' });
      else if (a.dropoff) out.push({ x: a.dropoff.x, z: a.dropoff.z, color: 'green' });
    } else if (a.kind === 'race') {
      if (a.phase === 0 && a.start) out.push({ x: a.start.x, z: a.start.z, color: 'purple' });
      else if (a.checkpoints && a.cpIndex < a.checkpoints.length) {
        const cp = a.checkpoints[a.cpIndex];
        out.push({ x: cp.x, z: cp.z, color: 'blue' });
      }
    } else if (a.kind === 'robbery') {
      if (a.phase === 0 && a.pickup) out.push({ x: a.pickup.x, z: a.pickup.z, color: 'yellow' });
      else if (a.phase === 1 && a.pickup) out.push({ x: a.pickup.x, z: a.pickup.z, color: 'red' });
      else if (a.dropoff) out.push({ x: a.dropoff.x, z: a.dropoff.z, color: 'green' });
    } else if (a.kind === 'hit') {
      if (a.targetPed != null) {
        const info = this.host.pedInfo(a.targetPed);
        if (info && !info.dead) out.push({ x: info.x, z: info.z, color: 'red' });
      }
    }
    return out;
  }

  /** Current target point for the HUD distance readout. */
  target(): Pt | null {
    const m = this.getMarkers();
    return m.length ? { x: m[0].x, z: m[0].z } : null;
  }

  private syncMarker(p: Pt) {
    const m = this.getMarkers();
    if (m.length === 0) {
      this.markerRoot.setEnabled(false);
      return;
    }
    const tgt = m[0];
    this.markerRoot.setEnabled(true);
    this.markerRoot.position.set(tgt.x, 0, tgt.z);
    const col = COLORS[tgt.color] ?? COLORS.yellow;
    this.beamMat.emissiveColor.copyFrom(col);
    this.ringMat.emissiveColor.copyFrom(col);
    this.gemMat.emissiveColor.set(col.r * 2.6, col.g * 2.6, col.b * 2.6);
    this.beam.position.y = 45;
    this.ring.position.y = 0.45;
    const pulse = 1 + Math.sin(this.t * 4) * 0.08;
    this.ring.scaling.set(pulse, 1, pulse);
    this.ring.rotation.y = this.t * 0.8;
    this.gem.position.y = 6.5 + Math.sin(this.t * 2.2) * 0.5;
    this.gem.rotation.y = this.t * 1.8;
    void p;
  }

  /* --------------------------- HUD view --------------------------- */

  view(): MissionView | null {
    const a = this.active;
    if (!a) return null;
    let objective = '';
    let progress: string | null = null;
    if (a.kind === 'delivery') {
      objective = a.phase === 0 ? 'Pick up the package' : 'Deliver the package to the drop-off';
    } else if (a.kind === 'theft') {
      objective = a.phase === 0 ? 'Find and steal the neon-pink Marlin GT' : 'Drive the Marlin GT to the chop shop';
    } else if (a.kind === 'race') {
      if (a.phase === 0) {
        objective = 'Get in a car and drive to the start line';
      } else {
        objective = 'Race through the checkpoints';
        progress = `Checkpoint ${Math.min(a.cpIndex + 1, a.checkpoints?.length ?? 0)}/${a.checkpoints?.length ?? 0} · ${a.rivalIndex >= a.cpIndex ? '1st' : '2nd'}`;
      }
    } else if (a.kind === 'getaway') {
      objective = 'Stay free until the heat cools off. Do not get busted.';
    } else if (a.kind === 'robbery') {
      if (a.phase === 0) objective = 'Go to the corner store';
      else if (a.phase === 1) {
        objective = 'Hold the store to crack the safe';
        progress = `Safe ${Math.min(100, Math.round((a.holdT / 5) * 100))}%`;
      } else objective = 'Deliver the bag to the fence';
    } else if (a.kind === 'hit') {
      objective = 'Find and eliminate the marked target';
      progress = 'ARMED';
    }
    const tgt = this.target();
    return {
      kind: a.kind,
      title: a.title,
      objective,
      reward: a.reward,
      timer: a.timer != null ? Math.max(0, a.timeLeft) : null,
      progress,
      dist: tgt ? Math.round(Math.hypot(tgt.x - this.host.px(), tgt.z - this.host.pz())) : null,
    };
  }
}
