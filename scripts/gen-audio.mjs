// Generates the original GVH audio files in public/audio/ with plain math (no samples, no third-party assets).
// Run: node scripts/gen-audio.mjs
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public/audio');
fs.mkdirSync(OUT, { recursive: true });

function writeWav(name, samples, rate = 22050) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32000), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(name, (buf.length / 1024).toFixed(1) + ' kB', (n / rate).toFixed(2) + ' s');
}

function noteHz(semi) {
  return 440 * Math.pow(2, semi / 12);
}

/** Loading music loop: 8 bars at 96 BPM (20 s), Am - F - C - G, original arpeggio, bass and pad. */
function loadingMusic() {
  const SR = 22050;
  const bpm = 96;
  const beat = 60 / bpm;
  const bars = 8;
  const total = bars * 4 * beat;
  const n = Math.round(total * SR);
  const out = new Float32Array(n);
  const chords = [
    [57, 60, 64], // Am
    [53, 57, 60], // F
    [48, 52, 55], // C
    [55, 59, 62], // G
  ];
  const arpOrder = [0, 1, 2, 1, 0, 2, 1, 2];
  const add = (t0, dur, fn) => {
    const i0 = Math.max(0, Math.floor(t0 * SR));
    const i1 = Math.min(n, Math.floor((t0 + dur) * SR));
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR;
      out[i] += fn(t, dur);
    }
  };
  for (let b = 0; b < bars; b++) {
    const root = chords[b % 4];
    const barT = b * 4 * beat;
    // pad (detuned saw-ish, slow attack)
    for (const semi of root) {
      for (const det of [-0.06, 0.06]) {
        add(barT, 4 * beat + 0.4, (t) => {
          const env = Math.min(1, t / 0.35) * Math.min(1, Math.max(0, (4 * beat + 0.4 - t) / 0.4));
          const f = noteHz(semi - 12 + det);
          const ph = 2 * Math.PI * f * t;
          const saw = ((ph / (2 * Math.PI)) % 1) * 2 - 1;
          const tri = Math.asin(Math.sin(ph)) * 0.6;
          return (saw * 0.45 + tri * 0.55) * env * 0.055;
        });
      }
    }
    // arpeggio (triangle pluck, 8th notes)
    for (let s = 0; s < 8; s++) {
      const semi = root[arpOrder[s]] + 12;
      add(barT + s * beat * 0.5, beat * 0.52, (t) => {
        const env = Math.exp(-t * 7) * Math.min(1, t / 0.006);
        const f = noteHz(semi);
        const ph = 2 * Math.PI * f * t;
        return (Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph)) * env * 0.085;
      });
    }
    // bass pulse (quarter notes, soft square)
    for (let q = 0; q < 4; q++) {
      const f = noteHz(root[0] - 24);
      add(barT + q * beat, beat * 0.92, (t) => {
        const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2) * Math.min(1, Math.max(0, (beat * 0.92 - t) / 0.06));
        const ph = 2 * Math.PI * f * t;
        return (Math.tanh(Math.sin(ph) * 1.6) * 0.6 + Math.sin(ph) * 0.4) * env * 0.12;
      });
    }
    // soft kick on 1 and 3, hat on the off-beats (noise from a fixed LCG so the file is stable)
    let seed = 12345 + b * 77;
    const noise = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    for (const kb of [0, 2]) {
      add(barT + kb * beat, 0.22, (t) => {
        const f = 58 * Math.exp(-t * 16) + 36;
        return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * 0.17;
      });
    }
    for (let s = 0; s < 8; s++) {
      if (s % 2 === 0) continue;
      add(barT + s * beat * 0.5, 0.05, (t) => noise() * Math.exp(-t * 70) * 0.035);
    }
  }
  // gentle fade at the very ends avoids a click on loop
  const fade = Math.floor(0.02 * SR);
  for (let i = 0; i < fade; i++) {
    out[i] *= i / fade;
    out[n - 1 - i] *= i / fade;
  }
  // soft clip and normalise
  let peak = 0.001;
  for (let i = 0; i < n; i++) {
    out[i] = Math.tanh(out[i] * 1.15);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const k = 0.82 / peak;
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

/** Short radio station ident jingles (2.6 s). */
function jingle(kind) {
  const SR = 22050;
  const dur = 2.6;
  const n = Math.round(dur * SR);
  const out = new Float32Array(n);
  const semis = kind === 'neon' ? [57, 64, 69, 72, 76] : kind === 'sunset' ? [53, 60, 65, 69] : [45, 52, 57, 64];
  semis.forEach((semi, i) => {
    const t0 = i * 0.14;
    const len = dur - t0;
    const i0 = Math.floor(t0 * SR);
    for (let j = 0; j < len * SR; j++) {
      const t = j / SR;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * (kind === 'static' ? 1.4 : 2.0));
      const ph = 2 * Math.PI * noteHz(semi) * t;
      const tone =
        kind === 'static'
          ? Math.tanh((Math.sin(ph) + Math.sin(2 * ph) * 0.5 + Math.sin(3 * ph) * 0.3) * 2.2) * 0.55
          : (Math.sin(ph) + Math.sin(2 * ph) * 0.3 + Math.sin(3 * ph) * 0.12) * 0.7;
      const idx = i0 + j;
      if (idx < n) out[idx] += tone * env * 0.16;
    }
  });
  // rising sweep tail
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (t > 1.2) out[i] += Math.sin(2 * Math.PI * (300 + (t - 1.2) * 900) * t) * Math.exp(-(t - 1.2) * 5) * 0.05;
  }
  const fade = Math.floor(0.05 * SR);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

function uiClick() {
  const SR = 22050;
  const n = Math.floor(0.07 * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    out[i] = (Math.sin(2 * Math.PI * 880 * t) * 0.7 + Math.sin(2 * Math.PI * 1320 * t) * 0.3) * Math.exp(-t * 60) * 0.5;
  }
  return out;
}

writeWav('loading-music.wav', loadingMusic());
writeWav('radio-neon.wav', jingle('neon'));
writeWav('radio-sunset.wav', jingle('sunset'));
writeWav('radio-static.wav', jingle('static'));
writeWav('ui-click.wav', uiClick());
