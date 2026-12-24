/* Pass 7: opening cinematic. The camera flies through real London landmarks while title
 * cards tell the player where they are and what the score is. Runs on the `intro` screen
 * and is fully skippable (Esc, Enter or the Skip button). */
import { Vector3 } from './needle';

export interface IntroShot {
  d: number;
  p0: [number, number, number];
  p1: [number, number, number];
  t0: [number, number, number];
  t1: [number, number, number];
  fov: number;
}

/** Camera moves in game space (+X = west, +Z = south), one per London landmark. */
export const INTRO_SHOTS: IntroShot[] = [
  { d: 4.2, p0: [48, 22, 62], p1: [38, 18, 55], t0: [-6, 13, 26], t1: [-6, 13, 26], fov: 0.8 }, // Westminster: Big Ben, Parliament & the Eye
  { d: 3.6, p0: [-144, 13, 36], p1: [-166, 10, 26], t0: [-178, 3, 19], t1: [-178, 3, 19], fov: 0.9 }, // river buses on the Thames
  { d: 3.8, p0: [-100, 15, 29], p1: [-114, 13, 22], t0: [-152, 7, 10], t1: [-152, 7, 10], fov: 0.88 }, // Tower Bridge & the Pool of London
  { d: 3.8, p0: [-24, 64, 86], p1: [-40, 56, 74], t0: [-106, 40, -8], t1: [-106, 40, -8], fov: 0.8 }, // the City: Shard, Gherkin, St Paul's
  { d: 3.8, p0: [-190, 50, 72], p1: [-206, 44, 60], t0: [-281, 40, 10], t1: [-281, 40, 10], fov: 0.82 }, // Canary Wharf
  { d: 4.6, p0: [70, 22, 64], p1: [56, 17, 52], t0: [37, 12, 25], t1: [37, 12, 25], fov: 0.84 }, // Buckingham Palace & The Mall
];

export const INTRO_TOTAL = INTRO_SHOTS.reduce((a, s) => a + s.d, 0);

export interface IntroCard {
  /** seconds from the start of the intro */
  at: number;
  dur: number;
  title: string;
  sub: string;
  kicker?: string;
}

export const INTRO_CARDS: IntroCard[] = [
  { at: 0.4, dur: 3.6, kicker: 'LONDON · 2026', title: 'INSIDE THE M25', sub: 'Twenty-five miles of streets. One city. One shot.' },
  { at: 4.4, dur: 3.1, kicker: 'THE THAMES', title: 'A CITY THAT NEVER STOPS', sub: 'River buses on the Thames. Black cabs on the bridge.' },
  { at: 7.9, dur: 3.4, kicker: 'THE POOL OF LONDON', title: 'EVERY STREET IS A PAYDAY', sub: 'Tower Bridge. The Tower. Old money, new trouble.' },
  { at: 11.8, dur: 3.3, kicker: 'THE SQUARE MILE', title: 'THE CITY', sub: 'The Shard, the Gherkin, St Paul\u2019s. Steel and glass above your head.' },
  { at: 15.6, dur: 3.3, kicker: 'CANARY WHARF', title: 'GOLD ON THE DOCKLANDS', sub: 'Towers built on money. The kind nobody asks about.' },
  { at: 19.4, dur: 4.1, kicker: 'GREAT VEHICLE HEIST', title: 'YOUR CITY. YOUR RULES.', sub: 'You owe the Peckham Firm. You have a phone, a mouth and no car. Press M and start earning. Don\u2019t get nicked.' },
];

export const GameIntro = {
  introT: 0,
  introDur: INTRO_TOTAL,
  cinema: null as { active: boolean; pos: any; target: any; fov: number } | null,

  applyIntroCam(this: any, t: number) {
    if (!this.cinema) this.cinema = { active: true, pos: new Vector3(), target: new Vector3(), fov: 0.9 };
    const cine = this.cinema;
    cine.active = true;
    let acc = 0;
    let shot = INTRO_SHOTS[INTRO_SHOTS.length - 1];
    let k = 1;
    for (let i = 0; i < INTRO_SHOTS.length; i++) {
      const s = INTRO_SHOTS[i];
      if (t < acc + s.d || i === INTRO_SHOTS.length - 1) {
        shot = s;
        k = Math.min(1, Math.max(0, (t - acc) / s.d));
        break;
      }
      acc += s.d;
    }
    // ease in/out for a calm, filmic glide
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const lerp = (a: number, b: number) => a + (b - a) * e;
    cine.pos.set(lerp(shot.p0[0], shot.p1[0]), lerp(shot.p0[1], shot.p1[1]), lerp(shot.p0[2], shot.p1[2]));
    cine.target.set(lerp(shot.t0[0], shot.t1[0]), lerp(shot.t0[1], shot.t1[1]), lerp(shot.t0[2], shot.t1[2]));
    cine.fov = shot.fov;
  },

  /** Start the opening cinematic for a new game. */
  startIntro(this: any) {
    if (!this.ready) return;
    this.closeDialogue?.(true);
    this.closeBark?.();
    this.introT = 0;
    this.screen = 'intro';
    this.input.exitLock();
    this.applyIntroCam(0);
    this.pushHud(true);
  },

  updateIntro(this: any, dt: number) {
    if (this.screen !== 'intro') return;
    this.introT += dt;
    if (this.introT >= this.introDur) {
      this.endIntro();
      return;
    }
    this.applyIntroCam(this.introT);
  },

  /** Finish or skip the intro and hand control to the player. */
  endIntro(this: any) {
    if (this.screen !== 'intro') return;
    if (this.cinema) this.cinema.active = false;
    this.screen = 'playing';
    this.camYaw = 0.6;
    this.camOrbit = 0;
    this.camPitch = 0.24;
    this.camPos.set(this.player.x - Math.sin(this.camYaw) * 5.4, 2.6, this.player.z - Math.cos(this.camYaw) * 5.4);
    this.camTarget.set(this.player.x, 1.7, this.player.z);
    this.audio.resume();
    this.input.requestLock();
    this.pushHud(true);
  },
};
