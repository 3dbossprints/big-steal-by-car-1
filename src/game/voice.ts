/* Local AI voice for GVH NPCs and street reactions.
 *
 * Uses the small Phonon 31M English speech model (Apache-2.0) through
 * transformers.js in the browser. It runs on WebGPU when available and falls
 * back to CPU (WASM). Nothing here loads until AI mode is on, or (when AI mode
 * was already on before) during the loading screen. No API keys, no paid
 * services, no server calls. Generated clips are cached in memory so a repeated
 * line plays instantly.
 */
import type { NpcPersona } from './aiNpc';
import type { PreloadItem } from './preload';

export const TTS_VERSION = '4.3.2';
export const TTS_CDN = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TTS_VERSION}/dist/transformers.min.js`;
export const TTS_MODEL = 'onnx-community/phonon-31m-en-ONNX';
export const TTS_REVISION = 'main';
export const TTS_CACHE_NAME = 'transformers-cache';

export interface TtsVoice {
  id: string;
  name: string;
  gender: 'f' | 'm';
  file: string;
}

/** Eight English voices from the model repo (Apache-2.0) for varied pedestrians. */
export const TTS_VOICES: TtsVoice[] = [
  { id: 'NbpkqMVS3CJeq2j8', name: 'Zoey', gender: 'f', file: 'voices/NbpkqMVS3CJeq2j8.bin' },
  { id: '4SZHfMpw-p46Ywgs', name: 'Harper', gender: 'f', file: 'voices/4SZHfMpw-p46Ywgs.bin' },
  { id: 'vjFyp2BcCyTlUmYb', name: 'Everly', gender: 'f', file: 'voices/vjFyp2BcCyTlUmYb.bin' },
  { id: 'NIWIOv5vTi5eRMj8', name: 'Juniper', gender: 'f', file: 'voices/NIWIOv5vTi5eRMj8.bin' },
  { id: 'LMDIYE0Oa377Qh6Z', name: 'Easton', gender: 'm', file: 'voices/LMDIYE0Oa377Qh6Z.bin' },
  { id: 'd9XCyhjo4JhkHF1d', name: 'Miles', gender: 'm', file: 'voices/d9XCyhjo4JhkHF1d.bin' },
  { id: '0zLApsZfVLLNaEGl', name: 'Trevor', gender: 'm', file: 'voices/0zLApsZfVLLNaEGl.bin' },
  { id: 'qIxlZ7Ei8KvWlyQH', name: 'Preston', gender: 'm', file: 'voices/qIxlZ7Ei8KvWlyQH.bin' },
];

export const VOICE_DOWNLOADED_KEY = 'gvh-voice-downloaded';

/** Download size of the voice pack (model + decoder + tokenizer + voices). */
export const VOICE_SIZE_MB = { webgpu: 43, wasm: 68 };

function hfUrl(path: string): string {
  return `https://huggingface.co/${TTS_MODEL}/resolve/${TTS_REVISION}/${path}`;
}

/** Files needed by the TTS pipeline for the given device. */
export function voiceFileList(device: 'webgpu' | 'wasm'): PreloadItem[] {
  const q = device === 'webgpu' ? 'q4f16' : 'q4';
  const paths: [string, string][] = [
    ['config.json', 'Voice config'],
    ['generation_config.json', 'Voice settings'],
    ['preprocessor_config.json', 'Voice preprocessor'],
    ['processor_config.json', 'Voice processor'],
    ['tokenizer.json', 'Voice tokenizer'],
    ['tokenizer_config.json', 'Voice tokenizer config'],
    [`onnx/model_${q}.onnx`, 'Voice model'],
    [`onnx/model_${q}.onnx_data`, 'Voice model weights'],
    [`onnx/mimi_decoder_${q}.onnx`, 'Voice decoder'],
    [`onnx/mimi_decoder_${q}.onnx_data`, 'Voice decoder weights'],
  ];
  for (const v of TTS_VOICES) paths.push([v.file, `Voice ${v.name}`]);
  return paths.map(([p, label]) => ({ url: hfUrl(p), label, kind: 'voice' as const, optional: true, cacheName: TTS_CACHE_NAME }));
}

export async function detectWebgpu(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown> } };
    if (nav.gpu && typeof nav.gpu.requestAdapter === 'function') {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    /* no WebGPU */
  }
  return 'wasm';
}

export type VoiceState = 'off' | 'loading' | 'ready' | 'error';

export interface VoiceStatus {
  state: VoiceState;
  progress: number;
  loadedMB: number;
  totalMB: number;
  device: 'webgpu' | 'wasm' | null;
  note: string;
  downloaded: boolean;
}

interface Clip {
  pcm: Float32Array;
  rate: number;
}

function hash32(n: number): number {
  let x = (n | 0) + 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Deterministic Kokoro-style voice pick from the persona key. */
export function voiceForPersona(persona: NpcPersona): TtsVoice {
  const h = hash32(persona.key.length * 97 + Math.round(persona.pitch * 100) * 31 + persona.name.length * 7);
  // pass 8: lower-pitched personas get the female voice set and higher-pitched ones the male set,
  // so a street full of NPCs sounds mixed instead of drawing from one flat pool
  const female = persona.role === 'shopkeeper' ? persona.pitch < 1.24 : persona.pitch < 1.0;
  const pool = TTS_VOICES.filter((v) => v.gender === (female ? 'f' : 'm'));
  return pool[h % pool.length];
}

let ttsModule: any = null;

async function importTts(): Promise<any> {
  if (ttsModule) return ttsModule;
  const mod: any = await import(/* @vite-ignore */ TTS_CDN);
  const env = mod.env;
  if (env) {
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    try {
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TTS_VERSION}/dist/`;
      }
    } catch {
      /* ignore */
    }
  }
  ttsModule = mod;
  return mod;
}

export class VoiceEngine {
  status: VoiceStatus = { state: 'off', progress: 0, loadedMB: 0, totalMB: 0, device: null, note: '', downloaded: false };
  /** Playback hook set by the game so voice goes through the master volume. */
  playback: ((pcm: Float32Array, rate: number) => void) | null = null;
  onStop: (() => void) | null = null;
  onChange: (() => void) | null = null;
  speechOn = true;
  stats = { spoken: 0, synthesized: 0, fromCache: 0, synthMs: 0, lastSynthMs: 0, failed: 0, playedMs: 0 };
  private pipe: any = null;
  private loading = false;
  private clips = new Map<string, Clip>();
  private order: string[] = [];
  private playing = false;
  private gen = 0;
  private lastOnChange = 0;

  constructor() {
    try {
      this.status.downloaded = localStorage.getItem(VOICE_DOWNLOADED_KEY) === '1';
    } catch {
      this.status.downloaded = false;
    }
  }

  get ready(): boolean {
    return this.status.state === 'ready' && !!this.pipe;
  }

  private changed(force = true) {
    if (!this.onChange) return;
    const now = performance.now();
    if (!force && now - this.lastOnChange < 200) return;
    this.lastOnChange = now;
    this.onChange();
  }

  hud(): VoiceStatus {
    return { ...this.status };
  }

  /** Load the model. Files may already be in the Cache API from the loading screen. */
  async load(deviceHint?: 'webgpu' | 'wasm'): Promise<boolean> {
    if (this.ready) return true;
    if (this.loading) return false;
    this.loading = true;
    this.status.state = 'loading';
    this.status.progress = 0;
    this.status.note = 'Starting the local voice engine…';
    this.changed();
    let device: 'webgpu' | 'wasm' = deviceHint ?? (await detectWebgpu());
    this.status.device = device;
    const onProgress = (info: any) => {
      if (!info) return;
      if (info.status === 'progress' && typeof info.progress === 'number') {
        this.status.progress = Math.min(0.99, Math.max(this.status.progress, info.progress / 100));
        if (info.total) {
          this.status.loadedMB = Math.max(this.status.loadedMB, (info.loaded || 0) / 1e6);
          this.status.totalMB = Math.max(this.status.totalMB, info.total / 1e6);
        }
        this.changed(false);
      }
    };
    try {
      const mod = await importTts();
      const dtype = device === 'webgpu' ? 'q4f16' : 'q4';
      this.status.totalMB = VOICE_SIZE_MB[device];
      try {
        this.pipe = await mod.pipeline('text-to-speech', TTS_MODEL, { dtype, device, progress_callback: onProgress });
      } catch (err) {
        if (device === 'webgpu') {
          device = 'wasm';
          this.status.device = 'wasm';
          this.status.note = 'WebGPU voice failed, switching to CPU…';
          this.changed();
          this.status.totalMB = VOICE_SIZE_MB.wasm;
          this.pipe = await mod.pipeline('text-to-speech', TTS_MODEL, { dtype: 'q4', device: 'wasm', progress_callback: onProgress });
        } else {
          throw err;
        }
      }
      this.status.state = 'ready';
      this.status.progress = 1;
      this.status.downloaded = true;
      if (!this.status.totalMB) this.status.totalMB = VOICE_SIZE_MB[device];
      if (!this.status.loadedMB) this.status.loadedMB = this.status.totalMB;
      this.status.note = device === 'webgpu' ? 'Local voice ready (WebGPU)' : 'Local voice ready (CPU)';
      try {
        localStorage.setItem(VOICE_DOWNLOADED_KEY, '1');
      } catch {
        /* ignore */
      }
      this.loading = false;
      this.changed();
      return true;
    } catch (err) {
      this.loading = false;
      this.pipe = null;
      this.status.state = 'error';
      this.status.progress = 0;
      this.status.note = 'Local voice could not start here. The browser voice is used instead.';
      console.warn('[GVH] local voice load failed, falling back to the browser voice', err instanceof Error ? err.message : err);
      this.changed();
      return false;
    }
  }

  /** Synthesise one short line, or return a cached clip. */
  async synthesize(text: string, persona: NpcPersona): Promise<Clip | null> {
    if (!this.ready) return null;
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 240);
    if (!clean) return null;
    const voice = voiceForPersona(persona);
    const speed = Math.max(0.8, Math.min(1.2, persona.rate));
    const key = `${voice.id}|${speed.toFixed(2)}|${clean}`;
    const hit = this.clips.get(key);
    if (hit) {
      this.stats.fromCache++;
      return hit;
    }
    const started = performance.now();
    try {
      const out = await this.pipe(clean, { speaker_embeddings: hfUrl(voice.file), speed });
      const pcm: Float32Array | undefined = out?.audio ?? (out instanceof Float32Array ? out : out?.data);
      const rate: number = out?.sampling_rate ?? out?.samplingRate ?? 24000;
      if (!pcm || !pcm.length) throw new Error('empty audio');
      const clip: Clip = { pcm: pcm instanceof Float32Array ? pcm : new Float32Array(pcm), rate };
      this.clips.set(key, clip);
      this.order.push(key);
      while (this.order.length > 120) {
        const old = this.order.shift();
        if (old) this.clips.delete(old);
      }
      const ms = Math.round(performance.now() - started);
      this.stats.synthesized++;
      this.stats.synthMs += ms;
      this.stats.lastSynthMs = ms;
      return clip;
    } catch (err) {
      this.stats.failed++;
      console.warn('[GVH] voice synthesis failed', err instanceof Error ? err.message : err);
      return null;
    }
  }

  private play(clip: Clip) {
    this.playing = true;
    try {
      if (this.playback) this.playback(clip.pcm, clip.rate);
      else {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctor() as AudioContext;
        const buf = ctx.createBuffer(1, clip.pcm.length, clip.rate);
        buf.copyToChannel(clip.pcm as any, 0);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.onended = () => {
          this.playing = false;
          void ctx.close();
        };
        src.start();
      }
    } catch {
      this.playing = false;
    }
  }

  /**
   * Speak a line with the local voice. Returns true when the request was taken
   * (cached clips play at once; new clips arrive after synthesis).
   */
  speak(text: string, persona: NpcPersona): boolean {
    if (!this.speechOn || !this.ready || !text) return false;
    const gen = ++this.gen;
    this.stop();
    this.gen = gen;
    this.stats.spoken++;
    const voice = voiceForPersona(persona);
    const speed = Math.max(0.85, Math.min(1.15, persona.rate));
    const key = `${voice.id}|${speed.toFixed(2)}|${text.replace(/\s+/g, ' ').trim().slice(0, 240)}`;
    const hit = this.clips.get(key);
    if (hit) {
      this.stats.fromCache++;
      this.play(hit);
      return true;
    }
    void this.synthesize(text, persona).then((clip) => {
      if (!clip || this.gen !== gen || !this.speechOn) return;
      this.play(clip);
    });
    return true;
  }

  /** Stop playback and drop queued synthesis results. */
  stop(): void {
    this.gen++;
    this.playing = false;
    try {
      this.onStop?.();
    } catch {
      /* ignore */
    }
  }

  setOff(): void {
    this.stop();
  }
}

export { TTS_VOICES as VOICES };
