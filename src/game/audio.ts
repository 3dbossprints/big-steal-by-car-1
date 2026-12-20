/** Procedural WebAudio: engine, tyres, siren, crashes, pickups and a small synth radio loop. No audio files. */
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
  soundOn = true;
  musicOn = true;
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
      this.master.gain.value = 0.7;
      this.master.connect(ctx.destination);

      // engine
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

      // tyres (looped noise through bandpass)
      const len = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseSrc = ctx.createBufferSource();
      this.noiseSrc.buffer = buf;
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

      // siren
      this.sirenOsc = ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 760;
      this.sirenGain = ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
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

  update(dt: number, p: { rpm: number; throttle: number; slipping: number; siren: boolean; active: boolean; sirenPulse: number }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const eng = this.on && p.active && this.soundOn;
    try {
      if (this.engineGain && this.engineOsc && this.engineOsc2) {
        this.engineGain.gain.setTargetAtTime(eng ? 0.055 + p.throttle * 0.05 : 0, t, 0.08);
        const f = 46 + p.rpm * 150 + p.throttle * 14;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.05);
        this.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
        if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime(320 + p.rpm * 900 + p.throttle * 300, t, 0.08);
      }
      if (this.noiseGain) this.noiseGain.gain.setTargetAtTime(this.on && p.active ? Math.min(0.16, p.slipping * 0.028) : 0, t, 0.06);
      if (this.sirenGain && this.sirenOsc) {
        const want = this.on && p.siren;
        if (want !== this.sirenOn) {
          this.sirenOn = want;
          this.sirenGain.gain.setTargetAtTime(want ? 0.05 : 0, t, 0.12);
        }
        if (want) this.sirenOsc.frequency.setTargetAtTime(p.sirenPulse > 0.5 ? 940 : 690, t, 0.05);
      }
    } catch {
      /* ignore */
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

  crash(strength: number) {
    if (!this.on || !this.master || !this.ctx) return;
    const ctx = this.ctx;
    const dur = 0.28;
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
