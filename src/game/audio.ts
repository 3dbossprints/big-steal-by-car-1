/**
 * Procedural Web Audio: engine with gears, tyre squeal, siren, crash thuds, gunfire,
 * low city ambience (traffic hum and distant horns), pickups and a small synth radio loop.
 * Everything is generated at runtime with the Web Audio API: no audio files, no external services.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenOn = false;
  private noiseGain: GainNode | null = null;
  private noiseSrc: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private squealGain: GainNode | null = null;
  private squealOsc: OscillatorNode | null = null;
  private squealFilter: BiquadFilterNode | null = null;
  private ambGain: GainNode | null = null;
  private ambFilter: BiquadFilterNode | null = null;
  private ambSrc: AudioBufferSourceNode | null = null;
  private roadNoiseGain: GainNode | null = null;
  private roadNoiseSrc: AudioBufferSourceNode | null = null;
  private hornTimer = 4;
  soundOn = true;
  musicOn = true;
  /** Master volume 0..1 (settings). */
  masterVolume = 0.7;
  private musicTimer = 0;
  private musicStep = 0;
  private musicGain: GainNode | null = null;
  private started = false;

  init() {
    if (this.ctx) {
      this.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.masterVolume;
      this.master.connect(ctx.destination);

      const makeNoise = (seconds: number) => {
        const len = Math.floor(ctx.sampleRate * seconds);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        return buf;
      };
      const noiseBuf = makeNoise(1.5);

      // engine: two detuned oscillators through a low-pass
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 27.5;
      this.engineOsc.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();

      // tyres: looped noise through a bandpass
      this.noiseSrc = ctx.createBufferSource();
      this.noiseSrc.buffer = noiseBuf;
      this.noiseSrc.loop = true;
      this.noiseFilter = ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 1500;
      this.noiseFilter.Q.value = 1.4;
      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0;
      this.noiseSrc.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.master);
      this.noiseSrc.start();

      // tyre squeal: a warbling tone that comes in when the car slides
      this.squealOsc = ctx.createOscillator();
      this.squealOsc.type = 'triangle';
      this.squealOsc.frequency.value = 1100;
      this.squealFilter = ctx.createBiquadFilter();
      this.squealFilter.type = 'bandpass';
      this.squealFilter.frequency.value = 1150;
      this.squealFilter.Q.value = 6;
      this.squealGain = ctx.createGain();
      this.squealGain.gain.value = 0;
      this.squealOsc.connect(this.squealFilter);
      this.squealFilter.connect(this.squealGain);
      this.squealGain.connect(this.master);
      this.squealOsc.start();

      // city ambience: low traffic hum
      this.ambSrc = ctx.createBufferSource();
      this.ambSrc.buffer = noiseBuf;
      this.ambSrc.loop = true;
      this.ambFilter = ctx.createBiquadFilter();
      this.ambFilter.type = 'lowpass';
      this.ambFilter.frequency.value = 220;
      this.ambGain = ctx.createGain();
      this.ambGain.gain.value = 0;
      this.ambSrc.connect(this.ambFilter);
      this.ambFilter.connect(this.ambGain);
      this.ambGain.connect(this.master);
      this.ambSrc.start();

      // road / wind noise that rises with speed
      this.roadNoiseSrc = ctx.createBufferSource();
      this.roadNoiseSrc.buffer = noiseBuf;
      this.roadNoiseSrc.loop = true;
      const rnFilter = ctx.createBiquadFilter();
      rnFilter.type = 'bandpass';
      rnFilter.frequency.value = 520;
      rnFilter.Q.value = 0.7;
      this.roadNoiseGain = ctx.createGain();
      this.roadNoiseGain.gain.value = 0;
      this.roadNoiseSrc.connect(rnFilter);
      rnFilter.connect(this.roadNoiseGain);
      this.roadNoiseGain.connect(this.master);
      this.roadNoiseSrc.start();

      // siren
      this.sirenOsc = ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 760;
      const sirenFilter = ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 820;
      sirenFilter.Q.value = 2.5;
      this.sirenGain = ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(sirenFilter);
      sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.master);
      this.sirenOsc.start();

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0.11;
      this.musicGain.connect(this.master);
      this.started = true;
    } catch (e) {
      console.warn('[GVH] audio unavailable', e);
      this.ctx = null;
    }
  }

  setMasterVolume(v: number) {
    this.masterVolume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.03);
      } catch {
        /* ignore */
      }
    }
  }

  resume() {
    try {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* ignore */
    }
  }

  suspend() {
    try {
      if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
    } catch {
      /* ignore */
    }
  }

  private get on(): boolean {
    return !!this.ctx && this.soundOn && this.ctx.state === 'running';
  }

  update(
    dt: number,
    p: {
      rpm: number;
      throttle: number;
      slipping: number;
      siren: boolean;
      active: boolean;
      sirenPulse: number;
      gear?: number;
      speedRatio?: number;
      drifting?: number;
      ambience?: boolean;
    },
  ) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const eng = this.on && (p.active || p.ambience);
    try {
      // engine: pitch rises with rpm and drops a little on each gear change
      if (this.engineGain && this.engineOsc && this.engineOsc2) {
        this.engineGain.gain.setTargetAtTime(eng && p.active ? 0.05 + p.throttle * 0.05 : 0, t, 0.08);
        const f = 44 + p.rpm * 160 + p.throttle * 14;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.04);
        this.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.04);
        if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime(300 + p.rpm * 950 + p.throttle * 320, t, 0.07);
      }
      const drift = Math.max(p.slipping * 0.028, p.drifting ?? 0);
      if (this.noiseGain) this.noiseGain.gain.setTargetAtTime(this.on && p.active ? Math.min(0.2, drift) : 0, t, 0.05);
      // tyre squeal fades in with slide amount
      if (this.squealGain && this.squealOsc) {
        const sq = this.on && p.active ? Math.min(0.11, (p.drifting ?? 0) * 0.12 + p.slipping * 0.008) : 0;
        this.squealGain.gain.setTargetAtTime(sq, t, 0.05);
        this.squealOsc.frequency.setTargetAtTime(1020 + (p.speedRatio ?? 0) * 380 + Math.sin(t * 31) * 60, t, 0.04);
      }
      if (this.roadNoiseGain) {
        const road = this.on && p.active ? Math.min(0.09, (p.speedRatio ?? 0) * 0.085) : 0;
        this.roadNoiseGain.gain.setTargetAtTime(road, t, 0.12);
      }
      if (this.ambGain) this.ambGain.gain.setTargetAtTime(this.on && (p.ambience ?? true) ? 0.11 : 0, t, 0.3);
      if (this.sirenGain && this.sirenOsc) {
        const want = this.on && p.siren;
        if (want !== this.sirenOn) {
          this.sirenOn = want;
          this.sirenGain.gain.setTargetAtTime(want ? 0.055 : 0, t, 0.12);
        }
        if (want) this.sirenOsc.frequency.setTargetAtTime(p.sirenPulse > 0.5 ? 940 : 690, t, 0.05);
      }
    } catch {
      /* ignore */
    }
    // distant horns now and then while playing
    if (this.on && (p.ambience ?? true)) {
      this.hornTimer -= dt;
      if (this.hornTimer <= 0) {
        this.hornTimer = 5 + Math.random() * 9;
        const base = 300 + Math.random() * 180;
        this.blip(base, 0.42, 'square', 0.018);
        this.blip(base * 1.26, 0.42, 'square', 0.012);
      }
    }
    if (this.on && this.musicOn) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = 0.26;
        this.playStep();
      }
    }
  }

  private playStep() {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const t = ctx.currentTime + 0.01;
    // Am - F - C - G, 8 steps each
    const roots = [220, 174.61, 261.63, 196];
    const chord = [0, 3, 7, 12];
    const step = this.musicStep % 32;
    const bar = Math.floor(step / 8);
    const root = roots[bar];
    const note = (n: number) => root * Math.pow(2, n / 12);
    const mk = (freq: number, type: OscillatorType, dur: number, gain: number, cutoff: number, when = 0) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = cutoff;
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t + when);
      g.gain.linearRampToValueAtTime(gain, t + when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + when + dur);
      o.connect(fl);
      fl.connect(g);
      g.connect(this.musicGain!);
      o.start(t + when);
      o.stop(t + when + dur + 0.05);
    };
    const inBar = step % 8;
    if (inBar % 2 === 0) mk(root / 2, 'sawtooth', 0.34, 0.5, 340);
    if (inBar === 0 || inBar === 3 || inBar === 6) mk(note(chord[(inBar + bar) % 4]) * 2, 'triangle', 0.3, 0.22, 1900);
    if (inBar === 4 || inBar === 7) mk(note(chord[(bar + 1) % 4] + 12) * 2, 'square', 0.2, 0.07, 2400);
    this.musicStep++;
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
    if (!this.on || !this.master || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  /** Crash and impact: low thud plus a short metallic clank for harder hits. */
  crash(strength: number) {
    if (!this.on || !this.master || !this.ctx) return;
    const ctx = this.ctx;
    const dur = 0.3;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420 + strength * 260;
    const g = ctx.createGain();
    g.gain.value = Math.min(0.55, 0.14 + strength * 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start();
    // low body thud
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    const t = ctx.currentTime;
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(Math.min(0.45, 0.1 + strength * 0.035), t + 0.008);
    og.gain.exponentialRampToValueAtTime(0.0006, t + 0.24);
    o.connect(og);
    og.connect(this.master);
    o.start(t);
    o.stop(t + 0.27);
    // metal clank for hard crashes
    if (strength > 5) this.burst(0.12, 1800 + strength * 80, Math.min(0.2, 0.05 + strength * 0.012), 'bandpass');
  }

  pickup() {
    this.blip(660, 0.12, 'triangle', 0.2);
    setTimeout(() => this.blip(990, 0.18, 'triangle', 0.2), 90);
  }

  cash() {
    this.blip(880, 0.1, 'square', 0.1);
    setTimeout(() => this.blip(1320, 0.14, 'square', 0.1), 80);
    setTimeout(() => this.blip(1760, 0.22, 'triangle', 0.12), 160);
  }

  fail() {
    this.blip(220, 0.35, 'sawtooth', 0.14, 110);
  }

  star() {
    this.blip(520, 0.14, 'square', 0.09, 780);
  }

  horn() {
    this.blip(392, 0.3, 'square', 0.09);
    this.blip(494, 0.3, 'square', 0.06);
  }

  click() {
    this.blip(740, 0.05, 'triangle', 0.12);
  }

  /** Short noise burst used for gunshots, impacts and punches. */
  private burst(dur: number, cutoff: number, vol: number, type: BiquadFilterType = 'lowpass') {
    if (!this.on || !this.master || !this.ctx) return;
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start();
  }

  /** kind: 0 = pistol, 1 = smg, 2 = rifle, 3 = punch */
  shot(kind: number) {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (kind === 3) {
      this.burst(0.09, 340, 0.3);
      this.blip(120, 0.08, 'sine', 0.16, 70);
      return;
    }
    const loud = kind === 2 ? 0.34 : kind === 1 ? 0.2 : 0.28;
    this.burst(kind === 2 ? 0.3 : kind === 1 ? 0.13 : 0.2, kind === 2 ? 1900 : kind === 1 ? 2600 : 2200, loud);
    this.burst(0.05, 5200, loud * 0.6, 'highpass');
    // low thump
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(kind === 2 ? 130 : 170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * 0.7, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.16);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.2);
  }

  /** A quieter shot from a distant cop or thug. */
  shotFar() {
    this.burst(0.16, 1100, 0.09);
  }

  dry() {
    this.blip(1400, 0.03, 'square', 0.05);
  }

  reload() {
    this.blip(520, 0.06, 'square', 0.07);
    setTimeout(() => this.blip(780, 0.07, 'square', 0.07), 220);
    setTimeout(() => this.blip(1040, 0.05, 'triangle', 0.08), 520);
  }

  bulletHit() {
    this.burst(0.06, 2600, 0.12, 'bandpass');
  }

  splat() {
    this.burst(0.09, 520, 0.16);
  }

  pickupDrop() {
    this.blip(1180, 0.09, 'triangle', 0.14, 1560);
  }
}
