/* Loading screen music: an original procedural loop in /audio/loading-music.wav.
 * Plays through a plain HTMLAudioElement so it can start before any user gesture
 * (browsers may hold it until the first click; play() errors are ignored).
 * Mute and volume are remembered between visits. */

const MUTE_KEY = 'gvh-load-music-muted';
const VOL_KEY = 'gvh-load-music-vol';

export interface LoadMusicState {
  muted: boolean;
  volume: number; // 0..1
  playing: boolean;
}

export class LoadMusic {
  private el: HTMLAudioElement | null = null;
  muted = false;
  volume = 0.55;
  failed = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      const raw = localStorage.getItem(VOL_KEY);
      const v = raw == null ? NaN : Number(raw);
      if (Number.isFinite(v) && v >= 0 && v <= 1) this.volume = v;
    } catch {
      /* no storage */
    }
  }

  private ensure(): HTMLAudioElement | null {
    if (this.el) return this.el;
    try {
      const el = new Audio('/audio/loading-music.wav');
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.muted ? 0 : this.volume;
      el.addEventListener('error', () => {
        this.failed = true;
      });
      this.el = el;
    } catch {
      this.failed = true;
    }
    return this.el;
  }

  state(): LoadMusicState {
    return { muted: this.muted, volume: this.volume, playing: !!this.el && !this.el.paused && !this.failed };
  }

  play(): void {
    const el = this.ensure();
    if (!el || this.muted) return;
    el.volume = this.volume;
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => undefined);
  }

  stop(): void {
    if (!this.el) return;
    try {
      this.el.pause();
      this.el.currentTime = 0;
    } catch {
      /* ignore */
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (this.el) this.el.volume = muted ? 0 : this.volume;
    if (muted) this.stop();
    else this.play();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(VOL_KEY, String(this.volume));
    } catch {
      /* ignore */
    }
    if (this.el) this.el.volume = this.muted ? 0 : this.volume;
  }
}
