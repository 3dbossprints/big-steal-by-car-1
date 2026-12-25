/* Pass 10 mixin: Unity-style agent ECS, navigation grid, crowd LOD billboards, lead characters,
 * procedural street furniture stats and the bounded-dialogue self test. Game state stays in game
 * code; the ECS only reads signals and writes movement intents onto pedestrians. */
import { NavGrid } from './nav';
import { AgentWorld, type AgentSignals } from './ecs';
import { AgentLod } from './agentLod';
import { buildLeadSpawns, leadPersonaById } from './leads';
import { JOBS } from './missions';
import { styleLockInfo } from './styleLock';
import { _test } from './aiNpc';
import type { Ped } from './actors';

export const GameExtras6 = {
  initPass10(this: any) {
    if (this.pass10) return;
    const nav = new NavGrid();
    const ecs = new AgentWorld();
    const lod = new AgentLod(this.scene, this.quality);
    this.pass10 = { nav, ecs, lod, lastShotAt: -99, gunfireX: 0, gunfireZ: 0, gunfireAt: -99, blockerT: 0, sig: null };
    // named lead characters stand near the player spawn
    try {
      this.peds.spawnLeads(buildLeadSpawns(this.world, this.world.spawn));
    } catch (e) {
      console.warn('[GVH] lead spawn skipped', e);
    }
    // build the nav grid once around the spawn so the first frames can route at once
    nav.update(this.world.spawn.x, this.world.spawn.z, this.world, true);
    this.world.nav = nav;
  },

  /** Called each playing frame before the traffic loop: refresh signals, nav budget and the agent ECS. */
  pass10Tick(this: any, dt: number) {
    const P = this.pass10;
    if (!P) return;
    const { nav, ecs } = P;
    const px = this.px();
    const pz = this.pz();
    // gunfire signal (rising edge on the last shot time)
    const shotAt = this.aiLastShotAt ?? -99;
    if (shotAt > P.lastShotAt) {
      P.lastShotAt = shotAt;
      P.gunfireX = px;
      P.gunfireZ = pz;
      P.gunfireAt = this.time;
    }
    // nav grid slices around the player + dynamic blockers (wrecks, stopped police / roadblocks)
    nav.update(px, pz, this.world);
    P.blockerT -= dt;
    if (P.blockerT <= 0) {
      P.blockerT = 0.5;
      const list: { x: number; z: number; r: number }[] = [];
      for (const c of this.cars) {
        if (c.isPlayer) continue;
        if (Math.abs(c.x - px) > 320 || Math.abs(c.z - pz) > 320) continue;
        if (c.wrecked) list.push({ x: c.x, z: c.z, r: 2.6 });
        else if ((c.role === 'police' || c.ai === 'police') && Math.abs(c.vf) < 1.4) list.push({ x: c.x, z: c.z, r: 2.8 });
      }
      nav.setBlockers(list);
    }
    nav.beginTick(); // fresh A* budget for this frame: ECS uses it first, traffic uses what is left
    // signals read from game state (read only)
    const playerGun = !this.carObj && this.weapon !== 'fists' && (!!this.aiming || this.time - (this.aiGunDrawnAt ?? -99) < 4 || this.time - shotAt < 2.5);
    const policeNear =
      this.cars.some((c: any) => c.role === 'police' && !c.wrecked && Math.hypot(c.x - px, c.z - pz) < 48) ||
      (this.footCops || []).some((p: Ped) => p.active && !p.dead && Math.hypot(p.x - px, p.z - pz) < 40);
    const sig: AgentSignals = {
      time: this.time,
      px,
      pz,
      playerGun,
      inCar: !!this.carObj,
      playerSpeed: this.carObj ? this.carObj.speed : Math.hypot(this.player.vx, this.player.vz),
      wanted: this.wanted,
      policeNear,
      missionActive: !!this.missions?.active,
      dialogueOpen: !!this.aiDialogueState?.open,
      gunfireX: P.gunfireX,
      gunfireZ: P.gunfireZ,
      gunfireAt: P.gunfireAt,
    };
    P.sig = sig;
    ecs.update(dt, sig, this.peds, nav, JOBS.map((j) => j.kind));
  },

  /** Called after a job contact has spoken: the job offer itself is game code, not the model. */
  onTipTalked(this: any, talker: any, _line: string) {
    const ped: Ped | undefined = talker?.ped;
    const P = this.pass10;
    if (!ped || !ped.tipJob || !P) return;
    const job = JOBS.find((j) => j.kind === ped.tipJob);
    if (job) this.toast(`Job tip: ${job.title} · $${job.reward}. Press M and pick it.`, 'info');
    P.ecs.clearTip();
    ped.tipJob = null;
    ped.aiState = 'walk';
    this.hudDirty = true;
  },

  /** Live checks used by the automated test loop and the debug view. */
  pass10Probe(this: any) {
    const P = this.pass10;
    if (!P) return null;
    const { nav, ecs, lod } = P;
    const px = this.px();
    const pz = this.pz();
    // deterministic little rng so the probe path test is repeatable
    let seed = (Math.round(px * 7 + pz * 13) & 0xffff) + 1;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    nav.beginTick();
    let pathTries = 0;
    let path: { x: number; z: number }[] | null = null;
    for (let k = 0; k < 6 && !path; k++) {
      nav.beginTick();
      const goal = nav.freePointNear(px, pz, 16, 36, rnd);
      if (!goal) continue;
      pathTries++;
      path = nav.search(px, pz, goal.x, goal.z, { maxExpand: 1800 });
    }
    const ms = nav.stats.lastMs;
    // vehicle routing check: nearest road cell to the player -> a road cell 24..44 m away
    let carPath: { x: number; z: number }[] | null = null;
    let carTries = 0;
    const start = nav.roadPointNear(px, pz, 0, 14, rnd);
    for (let k = 0; k < 6 && start && !carPath; k++) {
      nav.beginTick();
      const goal = nav.roadPointNear(start.x, start.z, 24, 44, rnd);
      if (!goal) continue;
      carTries++;
      carPath = nav.search(start.x, start.z, goal.x, goal.z, { car: true, maxExpand: 2600 });
    }
    const carMs = nav.stats.lastMs;
    // bounded dialogue self test: state claims must be rejected (true), normal street lines accepted (false)
    const reject = ['I will give you $5000', 'You now have a new car', 'Mission complete, here is your reward'];
    const allow = ['Press M and pick a job on the phone.', 'Mind the buses out there.'];
    const guard = { rejected: reject.map((t) => _test.stateClaim(t)), accepted: allow.map((t) => _test.stateClaim(t)) };
    const followed = (this.cars || []).filter((c: any) => c.aiDetour && c.aiDetour.length).length;
    return {
      navReady: nav.ready,
      nav: { ...nav.stats },
      path: { ok: !!path, points: path?.length ?? 0, tries: pathTries, ms, result: nav.stats.lastResult },
      carPath: { ok: !!carPath, points: carPath?.length ?? 0, tries: carTries, ms: carMs, result: nav.stats.lastResult },
      ecs: ecs.debug(),
      lod: lod ? { ...lod.stats, thresholds: lod.thresholds } : null,
      cars: {
        detours: followed,
        total: this.cars.length,
        traffic: this.cars.filter((c: any) => c.ai === 'traffic').length,
        detourKinds: (this.cars || []).filter((c: any) => c.aiDetourFor).map((c: any) => c.aiDetourFor),
      },
      leads: (this.peds?.peds ?? [])
        .filter((p: Ped) => p.leadId)
        .map((p: Ped) => ({ id: p.leadId, x: Math.round(p.x), z: Math.round(p.z), state: p.state, name: leadPersonaById(p.leadId || '')?.name ?? '' })),
      props: { total: this.world?._propTotal ?? 0, byKind: this.world?._propByKind ?? {}, sample: (this.world?._propSample ?? []).slice(0, 4) },
      styleLock: styleLockInfo(),
      boundedDialogue: guard,
    };
  },

  /** Force a gunfire signal at the player (tests and debug). */
  pass10Shot(this: any) {
    const P = this.pass10;
    if (!P) return;
    P.gunfireX = this.px();
    P.gunfireZ = this.pz();
    P.gunfireAt = this.time;
  },
};
export type GameExtras6Shape = typeof GameExtras6;
