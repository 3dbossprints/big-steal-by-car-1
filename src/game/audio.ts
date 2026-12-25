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
  /** Radio: 0 = off, 1..3 = stations (see RADIO_STATIONS). */
  station = 1;
  stationOn = true;
  private musicTimer = 0;
  private musicStep = 0;
  private musicGain: GainNode | null = null;
  private started = false;
  private sfx = new Map<string, AudioBuffer>();
  private voiceSrc: AudioBufferSourceNode | null = null;
  private voiceGain: GainNode | null = null;
  /** Pass 11: duck target (0..1) and smoothed value - lowers radio and engine bed during phone calls. */
  private duck = 0;
  private duckCur = 0;
  /** Pass 11: which car class is being driven, for the engine tone. */
  private engineKind = 'sedan';
  private noiseBuffer: AudioBuffer | null = null;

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
      this.musicGain.gain.value = 0.12;
      this.musicGain.connect(this.master);
      this.voiceGain = ctx.createGain();
      this.voiceGain.gain.value = 0.95;
      this.voiceGain.connect(this.master);
      this.started = true;
      // preloaded WAV clips: UI click and station jingles
      for (const name of ['ui-click', 'radio-neon', 'radio-sunset', 'radio-static']) void this.loadSfx(name);
    } catch (e) {
      console.warn('[GVH] audio unavailable', e);
      this.ctx = null;
    }
  }

  /** Fetch and decode one of the preloaded WAV clips (best effort). */
  private async loadSfx(name: string) {
    if (this.sfx.has(name) || !this.ctx) return;
    try {
      const res = await fetch(`/audio/${name}.wav`, { cache: 'default' });
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const audio = await this.ctx.decodeAudioData(buf);
      this.sfx.set(name, audio);
    } catch {
      /* clip unavailable: the synth fallback still works */
    }
  }

  /**
   * Pass 11 radio/music duck: 0 = normal, 1 = fully ducked (radio down about 70%, engine and
   * ambience down a little). Smoothed in update(), so callers can set it every frame.
   */
  setDuck(amount: number) {
    this.duck = Math.max(0, Math.min(1, amount || 0));
  }

  /** Pass 11: select the engine tone for a car class (sedan, taxi, sports, gt, exotic, van, courier, suv, police, bus, lorry). */
  setEngineKind(kind: string) {
    if (kind) this.engineKind = kind;
  }

  /** Play a decoded WAV clip through the master volume. */
  playSfx(name: string, gain = 1): boolean {
    const buf = this.sfx.get(name);
    if (!buf || !this.on || !this.master || !this.ctx || !this.voiceGain) return false;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      src.connect(g);
      g.connect(this.master);
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Play a generated voice clip (mono PCM) through the master volume. */
  playPcm(pcm: Float32Array, rate: number, gain = 1): void {
    if (!this.ctx) this.init();
    const ctx = this.ctx;
    if (!ctx || !this.voiceGain || !this.on) return;
    try {
      this.stopPcm();
      const buf = ctx.createBuffer(1, pcm.length, rate);
      buf.copyToChannel(pcm as any, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g);
      g.connect(this.voiceGain);
      src.onended = () => {
        if (this.voiceSrc === src) this.voiceSrc = null;
      };
      this.voiceSrc = src;
      src.start();
    } catch {
      /* ignore */
    }
  }

  stopPcm(): void {
    if (this.voiceSrc) {
      try {
        this.voiceSrc.stop();
      } catch {
        /* already stopped */
      }
      this.voiceSrc = null;
    }
  }

  setRadio(station: number, on: boolean, jingle = false): void {
    this.station = Math.max(0, Math.min(RADIO_STATIONS.length - 1, Math.floor(station)));
    this.stationOn = on;
    if (jingle && on) {
      const st = RADIO_STATIONS[this.station];
      if (st && st.sfx) this.playSfx(st.sfx, 0.9);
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
    // pass 11: smooth the radio/music duck and mix levels
    this.duckCur += (this.duck - this.duckCur) * Math.min(1, dt * 5);
    const ducked = 1 - 0.68 * this.duckCur;
    try {
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(0.12 * ducked, t, 0.1);
      // engine: pitch rises with rpm and drops a little on each gear change; tone depends on the car class
      if (this.engineGain && this.engineOsc && this.engineOsc2) {
        const tone = ENGINE_TONES[this.engineKind] ?? ENGINE_TONES.sedan;
        this.engineGain.gain.setTargetAtTime(eng && p.active ? (0.046 + p.throttle * 0.046) * tone.body * (1 - 0.22 * this.duckCur) : 0, t, 0.08);
        const f = (44 + p.rpm * 160 + p.throttle * 14) * tone.mul;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.04);
        this.engineOsc2.frequency.setTargetAtTime(f * 0.5 * tone.sub, t, 0.04);
        if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime((300 + p.rpm * 950 + p.throttle * 320) * tone.filt, t, 0.07);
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
        const road = this.on && p.active ? Math.min(0.078, (p.speedRatio ?? 0) * 0.075) : 0;
        this.roadNoiseGain.gain.setTargetAtTime(road, t, 0.12);
      }
      if (this.ambGain) this.ambGain.gain.setTargetAtTime(this.on && (p.ambience ?? true) ? 0.085 * (1 - 0.3 * this.duckCur) : 0, t, 0.3);
      if (this.sirenGain && this.sirenOsc) {
        const want = this.on && p.siren;
        if (want !== this.sirenOn) {
          this.sirenOn = want;
          this.sirenGain.gain.setTargetAtTime(want ? 0.078 : 0, t, 0.12);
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
    if (this.on && this.musicOn && this.stationOn && this.station > 0) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = RADIO_STATIONS[this.station].step;
        this.playStep();
      }
    } else if (this.musicTimer > 0) {
      this.musicTimer = 0;
    }
  }

  private playStep() {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const t = ctx.currentTime + 0.01;
    const station = Math.max(1, Math.min(RADIO_STATIONS.length - 1, this.station));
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
    const note = (root: number, n: number) => root * Math.pow(2, n / 12);
    if (station === 1) {
      // Neon FM: upbeat synthwave arp (Am - F - C - G, 8 steps each)
      const roots = [220, 174.61, 261.63, 196];
      const chord = [0, 3, 7, 12];
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8);
      const root = roots[bar];
      const inBar = step % 8;
      if (inBar % 2 === 0) mk(root / 2, 'sawtooth', 0.34, 0.5, 340);
      if (inBar === 0 || inBar === 3 || inBar === 6) mk(note(root, chord[(inBar + bar) % 4]) * 2, 'triangle', 0.3, 0.22, 1900);
      if (inBar === 4 || inBar === 7) mk(note(root, chord[(bar + 1) % 4] + 12) * 2, 'square', 0.2, 0.07, 2400);
    } else if (station === 2) {
      // Sunset Radio: slow mellow chords (Dm - Bb - F - C)
      const roots = [146.83, 116.54, 174.61, 130.81];
      const chord = [0, 4, 7, 11];
      const step = this.musicStep % 16;
      const bar = Math.floor(step / 4);
      const root = roots[bar];
      if (step % 4 === 0) {
        mk(root / 2, 'sine', 1.3, 0.5, 420);
        mk(note(root, chord[0]) * 2, 'sine', 1.6, 0.2, 1800);
        mk(note(root, chord[1]) * 2, 'sine', 1.5, 0.14, 1600);
        mk(note(root, chord[2]) * 2, 'triangle', 1.4, 0.12, 2000);
      }
      if (step % 4 === 2) mk(note(root, chord[3]) * 4, 'triangle', 0.5, 0.08, 2600);
    } else if (station === 4) {
      // Bassline 104.4: 2-step UK garage — shuffled hats, deep sub bass, bright organ stabs
      const roots = [65.41, 65.41, 73.42, 55.0]; // C2 C2 D2 A1
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8);
      const inBar = step % 8;
      const root = roots[bar];
      // sub bass: long notes on 1 and the 'and' of 2
      if (inBar === 0) mk(root, 'sine', 0.52, 0.62, 160);
      if (inBar === 3) mk(root * 1.5, 'sine', 0.22, 0.34, 190);
      if (inBar === 5) mk(root * 2, 'sine', 0.3, 0.4, 210);
      // organ chord stab
      if (inBar === 0 || inBar === 4 || inBar === 6) {
        const dur = inBar === 0 ? 0.4 : 0.18;
        mk(note(root, 19), 'triangle', dur, 0.14, 2400); // fifth + octave
        mk(note(root, 24) * 1.5, 'square', dur, 0.05, 2100);
        mk(note(root, 27), 'sawtooth', dur, 0.05, 1800);
      }
      // 2-step kick/snare pattern
      if (inBar === 0 || inBar === 3) mk(56, 'sine', 0.16, 0.62, 170);
      if (inBar === 2 || inBar === 6) mk(190, 'triangle', 0.08, 0.2, 1400);
      // shuffled hats
      if (inBar === 1 || inBar === 4 || inBar === 7) mk(7200, 'square', 0.03, 0.035, 11000);
      if (inBar === 3) mk(6200, 'square', 0.025, 0.028, 10000, 0.07);
      if (inBar === 5) mk(7800, 'square', 0.025, 0.028, 11000, 0.05);
    } else if (station === 5) {
      // Rinse Grime 106.2: dark grime instrumental — square-wave bass stabs, icy pad, snare rolls
      const roots = [55.0, 55.0, 49.0, 61.74]; // A1 A1 G1 B1
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8);
      const inBar = step % 8;
      const root = roots[bar];
      // icy two-note pad
      if (inBar === 0) {
        mk(note(root, 24) * 2, 'triangle', 1.1, 0.1, 2600);
        mk(note(root, 31) * 2, 'sine', 1.0, 0.075, 3000);
      }
      // grime bass stabs
      if (inBar === 0 || inBar === 3 || inBar === 6) mk(root, 'square', 0.26, 0.34, 300);
      if (inBar === 2) mk(root * 1.5, 'square', 0.16, 0.2, 380);
      // heavy kick + rimshot + triplet hats
      if (inBar === 0 || inBar === 4) mk(48, 'sine', 0.2, 0.68, 150);
      if (inBar === 2 || inBar === 7) mk(210, 'triangle', 0.07, 0.24, 1700);
      if (inBar === 5 || inBar === 6) {
        mk(6800, 'square', 0.025, 0.032, 10500);
        mk(6800, 'square', 0.025, 0.032, 10500, 0.075);
        mk(6800, 'square', 0.025, 0.032, 10500, 0.15);
      }
      // sparse high pluck answering the bass
      if (inBar === 1) mk(note(root, 36), 'sawtooth', 0.14, 0.09, 3400);
      if (inBar === 5) mk(note(root, 43), 'sawtooth', 0.12, 0.075, 3600);
    } else if (station === 6) {
      // Camden Rock 98.6: driving rock — open power chords, kick/snare backbeat, crash cymbal
      const roots = [82.41, 65.41, 98.0, 73.42]; // E2 C2 G2 D2
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8);
      const inBar = step % 8;
      const root = roots[bar];
      if (inBar === 0 || inBar === 2 || inBar === 3 || inBar === 5 || inBar === 6) {
        const dur = inBar === 0 ? 0.34 : 0.16;
        mk(root, 'sawtooth', dur, 0.4, 950);
        mk(note(root, 7), 'sawtooth', dur, 0.26, 1050);
        mk(note(root, 12) * 2, 'square', dur, 0.08, 1900);
      }
      if (inBar === 0 || inBar === 4) mk(50, 'sine', 0.16, 0.62, 160);
      if (inBar === 2 || inBar === 6) mk(180, 'triangle', 0.1, 0.3, 1500);
      if (inBar === 3) mk(160, 'triangle', 0.07, 0.22, 1300, 0.12);
      if (inBar % 2 === 0) mk(7000, 'square', 0.03, 0.03, 10500);
      if (bar === 0 && inBar === 0) mk(8200, 'square', 0.22, 0.05, 12000);
    } else if (station === 7) {
      // Thames Jazz 91.2: swung late-night jazz — seventh chords, walking bass, brushed ride
      const roots = [146.83, 98.0, 130.81, 110.0]; // D3 G2 C3 A2
      const chords = [[0, 3, 7, 10], [0, 4, 7, 10], [0, 4, 7, 11], [0, 4, 7, 10]];
      const step = this.musicStep % 16;
      const bar = Math.floor(step / 4);
      const inBar = step % 4;
      const root = roots[bar];
      const ch = chords[bar];
      const walk = [0, 3, 7, 10];
      mk(note(root / 2, walk[(inBar + bar) % 4]), 'triangle', 0.42, 0.46, 520);
      if (inBar === 0 || inBar === 2) {
        for (let i = 0; i < ch.length; i++) mk(note(root * 2, ch[i]), 'sine', inBar === 0 ? 0.55 : 0.4, 0.11, 2200);
        mk(note(root * 2, ch[1] + 12), 'triangle', 0.3, 0.06, 2600);
      }
      if (inBar !== 1) mk(5600, 'square', 0.035, 0.024, 9000);
      if (inBar === 1) mk(4800, 'square', 0.06, 0.02, 8000);
      if (inBar === 0) mk(60, 'sine', 0.12, 0.3, 150);
      if (bar === 3 && inBar === 3) mk(note(root * 4, 14), 'sine', 0.18, 0.08, 3000);
    } else {
      // Static 98: gritty rock power chords (E - G - A - D)
      const roots = [82.41, 98, 110, 73.42];
      const step = this.musicStep % 32;
      const bar = Math.floor(step / 8);
      const root = roots[bar];
      const inBar = step % 8;
      if (inBar === 0 || inBar === 3 || inBar === 4 || inBar === 6) {
        const dur = inBar === 4 ? 0.4 : 0.18;
        mk(root * 2, 'sawtooth', dur, 0.38, 1100);
        mk(note(root, 7) * 2, 'sawtooth', dur, 0.24, 1200);
        mk(root, 'square', dur, 0.3, 260);
      }
      if (inBar % 2 === 0) mk(52, 'sine', 0.14, 0.5, 180);
      if (inBar === 2 || inBar === 5 || inBar === 7) mk(6400, 'square', 0.03, 0.03, 9000);
    }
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
    if (!this.playSfx('ui-click', 0.8)) this.blip(740, 0.05, 'triangle', 0.12);
  }

  /** Shared 1.5 s white-noise buffer (created once, played from a random offset per shot). */
  private noiseBuf(): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  /** Short filtered noise burst used for gunshots, impacts and punches (envelope + random offset). */
  private burst(dur: number, cutoff: number, vol: number, type: BiquadFilterType = 'lowpass', q = 0.9, attack = 0.004) {
    if (!this.on || !this.master || !this.ctx) return;
    const ctx = this.ctx;
    const buf = this.noiseBuf();
    if (!buf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = cutoff;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    const span = Math.max(0.005, buf.duration - dur - 0.02);
    src.start(t, Math.random() * span, dur + 0.05);
  }

  /** Low-frequency thump layer (gun body, crash, punch). */
  private thump(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine') {
    if (!this.on || !this.master || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  /**
   * Pass 11: five distinct gun reports. kind: 0 = pistol (sharp bright crack), 1 = smg (short dry
   * rattle), 2 = rifle (heavy boom), 3 = punch (dull thud), 4 = shotgun (big low boom, long tail).
   */
  shot(kind: number) {
    if (!this.on || !this.ctx || !this.master) return;
    if (kind === 3) {
      this.burst(0.09, 360, 0.3, 'lowpass', 0.8, 0.006);
      this.thump(125, 68, 0.09, 0.17, 'sine');
      return;
    }
    if (kind === 4) {
      // shotgun: big low boom, hard crack and a long street tail
      this.burst(0.34, 1500, 0.4, 'lowpass', 0.8, 0.004);
      this.burst(0.07, 3600, 0.26, 'highpass', 0.8, 0.004);
      this.thump(98, 34, 0.3, 0.36, 'sine');
      this.thump(150, 52, 0.16, 0.2, 'triangle');
      this.burst(0.62, 420, 0.1, 'lowpass', 0.6, 0.02);
      return;
    }
    if (kind === 2) {
      // rifle: heavy crack with a longer, deeper tail
      this.burst(0.24, 2000, 0.32, 'lowpass', 0.8, 0.004);
      this.burst(0.06, 4200, 0.19, 'highpass', 0.8, 0.004);
      this.thump(124, 42, 0.19, 0.28, 'triangle');
      this.burst(0.4, 520, 0.075, 'lowpass', 0.6, 0.02);
      return;
    }
    if (kind === 1) {
      // smg: short, dry, mid-heavy rattle with almost no low end
      this.burst(0.06, 2300, 0.15, 'bandpass', 0.9, 0.005);
      this.burst(0.028, 5200, 0.085, 'highpass', 0.8, 0.004);
      this.thump(200, 86, 0.055, 0.09, 'sine');
      this.burst(0.16, 1500, 0.03, 'lowpass', 0.6, 0.02);
      return;
    }
    // pistol: sharp bright crack with a short thump
    this.burst(0.075, 3200, 0.24, 'lowpass', 0.8, 0.004);
    this.burst(0.045, 5200, 0.15, 'highpass', 0.8, 0.004);
    this.thump(168, 56, 0.11, 0.21, 'triangle');
    this.burst(0.2, 900, 0.04, 'lowpass', 0.6, 0.02);
  }

  /** A quieter shot from a distant cop or thug. */
  shotFar() {
    this.burst(0.16, 1100, 0.09, 'lowpass', 0.7, 0.005);
  }

  /** Pass 11: soft tick when a bullet hits a person. */
  hitTick() {
    if (!this.on) return;
    this.burst(0.028, 3400, 0.07, 'bandpass', 1.2, 0.003);
    this.blip(1500, 0.035, 'triangle', 0.055, 1120);
  }

  /** Pass 11: short two-note confirm when a hit drops a target. */
  killConfirm() {
    if (!this.on) return;
    this.blip(980, 0.07, 'triangle', 0.11);
    setTimeout(() => this.blip(1470, 0.13, 'triangle', 0.1), 65);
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
    this.burst(0.09, 520, 0.16, 'lowpass', 0.8, 0.006);
  }

  pickupDrop() {
    this.blip(1180, 0.09, 'triangle', 0.14, 1560);
  }
}

/** Radio stations: 0 = off, 1..3 = music stations with an original station ident. */
/** Engine tone per car class: mul = pitch, filt = low-pass brightness, body = loudness, sub = sub-octave weight. */
const ENGINE_TONES: Record<string, { mul: number; filt: number; body: number; sub: number }> = {
  sedan: { mul: 1, filt: 1, body: 1, sub: 1 },
  taxi: { mul: 0.9, filt: 0.85, body: 1.05, sub: 1.15 },
  sports: { mul: 1.16, filt: 1.15, body: 1, sub: 0.85 },
  gt: { mul: 1.22, filt: 1.25, body: 0.95, sub: 0.8 },
  exotic: { mul: 1.3, filt: 1.35, body: 0.9, sub: 0.75 },
  suv: { mul: 0.94, filt: 0.9, body: 1.05, sub: 1.1 },
  van: { mul: 0.84, filt: 0.78, body: 1.08, sub: 1.2 },
  courier: { mul: 0.9, filt: 0.9, body: 1, sub: 1.05 },
  police: { mul: 1.06, filt: 1.06, body: 1, sub: 0.95 },
  bus: { mul: 0.7, filt: 0.62, body: 1.1, sub: 1.35 },
  lorry: { mul: 0.66, filt: 0.58, body: 1.1, sub: 1.4 },
};

export const RADIO_STATIONS: { name: string; tagline: string; sfx: string | null; step: number }[] = [
  { name: 'Radio Off', tagline: 'No music', sfx: null, step: 0.3 },
  { name: 'Neon FM 103.9', tagline: 'synthwave drive', sfx: 'radio-neon', step: 0.24 },
  { name: 'London Soul 87.6', tagline: 'slow city soul', sfx: 'radio-sunset', step: 0.42 },
  { name: 'Static 98.1', tagline: 'garage rock', sfx: 'radio-static', step: 0.19 },
  { name: 'Bassline 104.4', tagline: 'UK garage & bass', sfx: null, step: 0.205 },
  { name: 'Rinse Grime 106.2', tagline: 'grime instrumentals', sfx: null, step: 0.225 },
  { name: 'Camden Rock 98.6', tagline: 'loud guitar rock', sfx: null, step: 0.2 },
  { name: 'Thames Jazz 91.2', tagline: 'late-night jazz', sfx: null, step: 0.46 },
];
