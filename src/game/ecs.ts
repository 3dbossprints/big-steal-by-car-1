/* Pass 10 Unity-style agent layer: entity/component data (SoA) + systems.
 *
 * Unity cannot run in this browser build, so this file gives the game the closest equivalent:
 * a small ECS / data-oriented design. Numeric agent state lives in typed arrays (structure of
 * arrays), one entity slot per pedestrian, and fixed systems run in order every tick:
 *   1. signals  - collect world events (gunfire, drawn gun, fast cars, police, missions)
 *   2. utility  - score each agent for each drive (danger, cover, curiosity, anger)
 *   3. fsm      - pick a state (walk, idle, flee, cover, pursue, tip) with hysteresis
 *   4. path     - ask the nav grid for an A* route (bounded searches per tick)
 * The ECS only writes intents onto Ped objects; PedSystem still moves the people. Game state
 * (jobs, money, wanted, weapons) is never touched by this layer or by AI dialogue.
 */
import type { Ped, PedSystem } from './actors';
import type { NavGrid } from './nav';

export const AGENT_WALK = 0;
export const AGENT_IDLE = 1;
export const AGENT_FLEE = 2;
export const AGENT_COVER = 3;
export const AGENT_PURSUE = 4;
export const AGENT_TIP = 5;
export const AGENT_WORK = 6;

export const AGENT_STATE_NAMES = ['walk', 'idle', 'flee', 'cover', 'pursue', 'tip', 'work'];

export interface AgentSignals {
  time: number;
  px: number;
  pz: number;
  /** Player has a gun drawn, aiming or just fired. */
  playerGun: boolean;
  inCar: boolean;
  playerSpeed: number;
  wanted: number;
  policeNear: boolean;
  missionActive: boolean;
  dialogueOpen: boolean;
  /** World position and time of the last gunshot. */
  gunfireX: number;
  gunfireZ: number;
  gunfireAt: number;
}

export interface AgentCounts {
  agents: number;
  walk: number;
  idle: number;
  flee: number;
  cover: number;
  pursue: number;
  tip: number;
  work: number;
}

const MAX_AGENTS = 128;

export class AgentWorld {
  readonly capacity = MAX_AGENTS;
  count = 0;

  // --- SoA component arrays (one slot per agent) ---
  pedId = new Int32Array(MAX_AGENTS);
  x = new Float32Array(MAX_AGENTS);
  z = new Float32Array(MAX_AGENTS);
  state = new Uint8Array(MAX_AGENTS);
  stateT = new Float32Array(MAX_AGENTS);
  dangerScore = new Float32Array(MAX_AGENTS);
  coverScore = new Float32Array(MAX_AGENTS);
  curiosityScore = new Float32Array(MAX_AGENTS);
  angerScore = new Float32Array(MAX_AGENTS);
  repath = new Float32Array(MAX_AGENTS);
  tipSlot = new Uint8Array(MAX_AGENTS);
  private refs: (Ped | null)[] = [];
  private index = new Map<number, number>();

  // --- brain state ---
  clock = 0;
  utilityAcc = 0;
  utilityTicks = 0;
  lastUtilityMs = 0;
  searches = 0;
  blocks = 0;
  tipPedId = -1;
  tipJob = '';
  tipUntil = 0;
  nextTipAt = 0;
  private tipCount = 0;
  private rnd = 0x9e3779b9;

  stats: AgentCounts = { agents: 0, walk: 0, idle: 0, flee: 0, cover: 0, pursue: 0, tip: 0, work: 0 };

  private rand(): number {
    // xorshift32: deterministic, no allocation, so tests repeat exactly
    let s = this.rnd;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.rnd = s >>> 0;
    return this.rnd / 4294967296;
  }

  private add(ped: Ped): number {
    if (this.count >= MAX_AGENTS) return -1;
    const i = this.count++;
    this.pedId[i] = ped.id;
    this.x[i] = ped.x;
    this.z[i] = ped.z;
    this.state[i] = AGENT_WALK;
    this.stateT[i] = 0;
    this.dangerScore[i] = 0;
    this.coverScore[i] = 0;
    this.curiosityScore[i] = 0;
    this.angerScore[i] = 0;
    this.repath[i] = 0;
    this.tipSlot[i] = 0;
    this.refs[i] = ped;
    this.index.set(ped.id, i);
    return i;
  }

  private removeAt(i: number): void {
    const last = --this.count;
    const pid = this.pedId[i];
    this.index.delete(pid);
    if (i !== last) {
      this.pedId[i] = this.pedId[last];
      this.x[i] = this.x[last];
      this.z[i] = this.z[last];
      this.state[i] = this.state[last];
      this.stateT[i] = this.stateT[last];
      this.dangerScore[i] = this.dangerScore[last];
      this.coverScore[i] = this.coverScore[last];
      this.curiosityScore[i] = this.curiosityScore[last];
      this.angerScore[i] = this.angerScore[last];
      this.repath[i] = this.repath[last];
      this.tipSlot[i] = this.tipSlot[last];
      const moved = this.refs[last];
      this.refs[i] = moved;
      if (moved) this.index.set(moved.id, i);
    }
    this.refs[last] = null;
  }

  private forget(pedId: number): void {
    const i = this.index.get(pedId);
    if (i === undefined) return;
    this.removeAt(i);
  }

  /** Current job tip (validated against the world state every tick). */
  activeTip(): { pedId: number; job: string; until: number } | null {
    if (this.tipPedId < 0 || this.clock > this.tipUntil) return null;
    return { pedId: this.tipPedId, job: this.tipJob, until: this.tipUntil };
  }

  clearTip(): void {
    const i = this.index.get(this.tipPedId);
    if (i !== undefined) {
      const p = this.refs[i];
      if (p) {
        p.tipJob = null;
        p.tipUntil = 0;
        if (p.state === 'idle') p.state = 'walk';
      }
      this.tipSlot[i] = 0;
    }
    this.tipPedId = -1;
    this.tipJob = '';
    this.tipUntil = 0;
  }

  /** One simulation step of the agent layer. Bounded work: no more than 3 A* searches per call. */
  update(dt: number, sig: AgentSignals, peds: PedSystem, nav: NavGrid | null, jobs: string[]): void {
    this.clock = sig.time;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    this.utilityAcc += dt;
    const scoreNow = this.utilityAcc >= 0.14;
    if (scoreNow) {
      this.utilityAcc = 0;
      this.utilityTicks++;
    }
    let searchesLeft = 3;

    // 1) sync entity slots with the live civilian pedestrian list (leads and hostiles excluded)
    const list = peds.peds;
    let seen = 0;
    for (let k = 0; k < list.length; k++) {
      const p = list[k];
      if (!p.active || p.faction !== 'civilian' || p.leadId || p.state === 'down' || p.dead) continue;
      seen++;
      if (!this.index.has(p.id)) this.add(p);
    }
    for (let i = this.count - 1; i >= 0; i--) {
      const p = this.refs[i];
      if (!p || !p.active || p.dead || p.faction !== 'civilian' || p.leadId) this.removeAt(i);
    }
    void seen;

    // 2) per-agent utility scores + FSM
    for (let i = 0; i < this.count; i++) {
      const ped = this.refs[i];
      if (!ped) continue;
      this.x[i] = ped.x;
      this.z[i] = ped.z;
      this.stateT[i] += dt;
      const st = this.state[i];

      // a tipster who is no longer waiting is no longer a tipster
      if (this.tipPedId === ped.id && (ped.tipJob == null || ped.state !== 'idle' || this.clock > this.tipUntil)) {
        this.clearTip();
      }
      if (this.clock > this.tipUntil && this.tipPedId >= 0) this.clearTip();

      // while the pedestrian is busy fleeing, taking cover or fighting, only refresh pursue paths
      if (ped.state === 'cover' || ped.state === 'flee' || ped.provoked > 0) {
        if (ped.provoked > 0 && ped.state !== 'flee') {
          this.state[i] = AGENT_PURSUE;
          this.repath[i] -= dt;
          if (scoreNow && this.repath[i] <= 0 && nav && searchesLeft > 0 && nav.canSearch(3)) {
            this.repath[i] = 0.9 + this.rand() * 0.5;
            const path = nav.search(ped.x, ped.z, sig.px, sig.pz, { maxExpand: 1700 });
            searchesLeft--;
            this.searches++;
            if (path) {
              ped.navPath = path;
              ped.navI = 0;
            }
          }
        }
        continue;
      }
      if (ped.state !== 'walk' && ped.state !== 'idle' && ped.state !== 'pursue') {
        // knocked down / cross / aim etc: leave it alone
        continue;
      }

      // ---- utility scoring of nearby signals (calm civilians) ----
      if (scoreNow) {
        const px = this.x[i], pz = this.z[i];
        const dpx = sig.px - px, dpz = sig.pz - pz;
        const dp = Math.hypot(dpx, dpz);
        let danger = 0;
        let cov = 0;
        let cur = 0;
        let anger = ped.provoked > 0 ? 1 : 0;
        // gunfire: loud and local for a few seconds
        if (sig.gunfireAt > 0 && sig.time - sig.gunfireAt < 4.5) {
          const dg = Math.hypot(sig.gunfireX - px, sig.gunfireZ - pz);
          if (dg < 36) {
            danger = Math.max(danger, Math.min(1, (1 - dg / 36) * 1.2));
            if (dg > 4.5) cov = Math.max(cov, Math.min(1, (1 - dg / 30) * 1.25));
          }
        }
        // drawn or aimed gun in view
        if (sig.playerGun && dp < 15) {
          danger = Math.max(danger, 1 - dp / 15);
          if (dp > 3.5) cov = Math.max(cov, (1 - dp / 12) * 0.9);
        }
        // fast car heading near
        if (sig.inCar && sig.playerSpeed > 8 && dp < 14) danger = Math.max(danger, 1 - dp / 14);
        // police chase in the area raises tension
        if (sig.wanted > 0 && sig.policeNear && dp < 28) danger = Math.max(danger, 0.25 + 0.45 * (1 - dp / 28));
        // curiosity: calm, on foot, no job running, near enough to chat (strongest close by)
        if (!sig.inCar && !sig.missionActive && !sig.dialogueOpen && danger < 0.15 && dp > 2.5 && dp < 24 && this.tipPedId < 0) {
          cur = (1 - dp / 24) * 0.72;
        }
        this.dangerScore[i] = danger;
        this.coverScore[i] = cov;
        this.curiosityScore[i] = cur;
        this.angerScore[i] = anger;
      }

      const danger = this.dangerScore[i];
      const cov = this.coverScore[i];
      const cur = this.curiosityScore[i];

      // ---- FSM: pick the highest-scoring believable reaction with hysteresis ----
      if (ped.provoked > 0) {
        this.state[i] = AGENT_PURSUE;
        const path = nav && searchesLeft > 0 && nav.canSearch(3) ? nav.search(ped.x, ped.z, sig.px, sig.pz, { maxExpand: 1700 }) : null;
        if (path) searchesLeft--;
        this.searches++;
        peds.startPursue(ped, path);
        this.stateT[i] = 0;
      } else if (cov > 0.42 && cov > danger * 0.78 && nav && nav.ready) {
        const threatX = sig.gunfireAt > 0 && sig.time - sig.gunfireAt < 4.5 ? sig.gunfireX : sig.px;
        const threatZ = sig.gunfireAt > 0 && sig.time - sig.gunfireAt < 4.5 ? sig.gunfireZ : sig.pz;
        const cp = nav.coverPointNear(ped.x, ped.z, threatX, threatZ, () => this.rand());
        if (cp && searchesLeft > 0 && nav.canSearch(3)) {
          const path = nav.search(ped.x, ped.z, cp.x, cp.z, { maxExpand: 2200 });
          searchesLeft--;
          this.searches++;
          if (path) {
            peds.startCover(ped, threatX, threatZ, path, 6.5 + this.rand() * 3);
            this.state[i] = AGENT_COVER;
            this.stateT[i] = 0;
          } else {
            peds.startFlee(ped, threatX, threatZ, null);
            this.state[i] = AGENT_FLEE;
            this.stateT[i] = 0;
          }
        } else if (this.stateT[i] > 0.35) {
          // no search budget this tick: duck away now, refine later
          peds.startFlee(ped, threatX, threatZ, null);
          this.state[i] = AGENT_FLEE;
          this.stateT[i] = 0;
        }
      } else if (danger > 0.26) {
        const threatX = sig.gunfireAt > 0 && sig.time - sig.gunfireAt < 4.5 ? sig.gunfireX : sig.px;
        const threatZ = sig.gunfireAt > 0 && sig.time - sig.gunfireAt < 4.5 ? sig.gunfireZ : sig.pz;
        let path: { x: number; z: number }[] | null = null;
        if (nav && nav.ready && searchesLeft > 0 && nav.canSearch(3)) {
          const goal = nav.freePointNear(ped.x, ped.z, 22, 40, () => this.rand(), { x: threatX, z: threatZ });
          if (goal) path = nav.search(ped.x, ped.z, goal.x, goal.z, { maxExpand: 2400 });
          searchesLeft--;
          this.searches++;
        }
        peds.startFlee(ped, threatX, threatZ, path);
        this.state[i] = AGENT_FLEE;
        this.stateT[i] = 0;
      } else if (cur > 0.3 && this.clock >= this.nextTipAt && jobs.length && this.tipPedId < 0 && ped.state === 'walk') {
        // ---- bounded quest trigger: marks one calm pedestrian as a job contact ----
        const job = jobs[this.tipCount % jobs.length];
        this.tipCount++;
        const seconds = 30;
        this.tipPedId = ped.id;
        this.tipJob = job;
        this.tipUntil = this.clock + seconds;
        this.nextTipAt = this.clock + 26;
        peds.startTip(ped, job, seconds, this.tipUntil);
        this.tipSlot[i] = 1;
        this.state[i] = AGENT_TIP;
        this.stateT[i] = 0;
      } else {
        // calm: keep the current pavement walk / idle
        this.state[i] = ped.state === 'idle' ? AGENT_IDLE : AGENT_WALK;
        if (st === AGENT_FLEE || st === AGENT_COVER || st === AGENT_PURSUE || st === AGENT_TIP) {
          ped.aiState = 'walk';
          this.state[i] = AGENT_WALK;
        }
      }
    }

    // 3) count states from the live pedestrian state (flee/cover agents skip the brain loop)
    let walk = 0, idle = 0, flee = 0, cover = 0, pursue = 0, tip = 0;
    for (let i = 0; i < this.count; i++) {
      const p = this.refs[i];
      if (!p) continue;
      if (p.state === 'cover') cover++;
      else if (p.state === 'flee') flee++;
      else if (p.provoked > 0) pursue++;
      else if (p.tipJob && p.state === 'idle' && this.tipPedId === p.id) tip++;
      else if (p.state === 'idle') idle++;
      else walk++;
    }
    this.stats.agents = this.count;
    this.stats.walk = walk;
    this.stats.idle = idle;
    this.stats.flee = flee;
    this.stats.cover = cover;
    this.stats.pursue = pursue;
    this.stats.tip = tip;
    this.lastUtilityMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : 0) - t0) * 100) / 100;
  }

  debug(): {
    counts: AgentCounts;
    utilityTicks: number;
    lastMs: number;
    searches: number;
    tip: { pedId: number; job: string; until: number } | null;
    sample: { pedId: number; state: string; danger: number; cover: number; curiosity: number }[];
  } {
    const sample: { pedId: number; state: string; danger: number; cover: number; curiosity: number }[] = [];
    for (let i = 0; i < this.count && sample.length < 6; i++) {
      const p = this.refs[i];
      if (!p) continue;
      sample.push({
        pedId: this.pedId[i],
        state: `${AGENT_STATE_NAMES[this.state[i]]}/${p.state}`,
        danger: Math.round(this.dangerScore[i] * 100) / 100,
        cover: Math.round(this.coverScore[i] * 100) / 100,
        curiosity: Math.round(this.curiosityScore[i] * 100) / 100,
      });
    }
    return { counts: { ...this.stats }, utilityTicks: this.utilityTicks, lastMs: this.lastUtilityMs, searches: this.searches, tip: this.activeTip(), sample };
  }
}
