/* Real asset preloader for GVH.
 * Every file the game will use is fetched here, before the title screen appears:
 * map data, car and people models, PBR textures, audio clips and fonts. The loading
 * screen counts and measures these real downloads. Voice model files are added only
 * when AI mode was already turned on before (see voice.ts). */

export type AssetKind = 'map' | 'model' | 'texture' | 'sound' | 'font' | 'voice';

export interface PreloadItem {
  url: string;
  label: string;
  kind: AssetKind;
  /** Optional items do not stop the load when they fail. */
  optional?: boolean;
  /** Store the response in the transformers.js Cache API (voice files). */
  cacheName?: string;
}

export interface FailedItem {
  url: string;
  label: string;
  kind: AssetKind;
  error: string;
  optional: boolean;
}

export interface PreloadProgress {
  loadedFiles: number;
  totalFiles: number;
  bytes: number;
  totalBytes: number;
  currentLabel: string;
  /** 0..1 */
  percent: number;
}

const CAR_FILES = ['sedan', 'sports', 'suv', 'van', 'police', 'exotic', 'taxi'];
const PEOPLE_HIGH = [
  'male_casual',
  'male_shirt',
  'male_suit',
  'male_longsleeve',
  'female_casual',
  'female_alternative',
  'female_dress',
  'female_tanktop',
];
const PEOPLE_LOW = ['male_casual', 'male_shirt', 'female_casual', 'female_alternative'];
const TEXTURES = ['asphalt', 'pavement', 'brick', 'concrete'];
const SOUND_FILES: [string, string][] = [
  ['/audio/loading-music.wav', 'Loading music'],
  ['/audio/radio-neon.wav', 'Neon FM jingle'],
  ['/audio/radio-sunset.wav', 'Sunset Radio jingle'],
  ['/audio/radio-static.wav', 'Static 98 jingle'],
  ['/audio/ui-click.wav', 'UI click'],
];

/** Local (same-origin) files needed for a session at the given quality. */
export function localAssetList(quality: 'high' | 'low'): PreloadItem[] {
  const items: PreloadItem[] = [];
  items.push({ url: '/assets/map/london.json', label: 'London map and roads', kind: 'map' });
  items.push({ url: '/fonts/Boldonse-Regular.woff2', label: 'Title font', kind: 'font' });
  for (const c of CAR_FILES) items.push({ url: `/assets/models/cars/${c}.glb`, label: `${c} model`, kind: 'model' });
  items.push({ url: '/assets/models/cars/Textures/colormap.png', label: 'Car colour map', kind: 'texture' });
  const people = quality === 'high' ? PEOPLE_HIGH : PEOPLE_LOW;
  for (const p of people) {
    const dir = quality === 'high' ? '' : 'low/';
    items.push({ url: `/assets/models/people/${dir}${p}.glb`, label: `${p} model`, kind: 'model' });
  }
  const q = quality === 'high' ? 'high' : 'low';
  for (const t of TEXTURES) {
    for (const f of ['diff.jpg', 'nor.jpg', 'rough.jpg']) {
      items.push({ url: `/assets/textures/${t}/${q}/${f}`, label: `${t} texture`, kind: 'texture' });
    }
  }
  for (const [url, label] of SOUND_FILES) items.push({ url, label, kind: 'sound' });
  return items;
}

/** True when a response length is usable for progress totals. */
function lengthOf(res: Response, compressed = false): number {
  if (compressed) {
    const h = res.headers.get('x-file-size') || res.headers.get('content-length');
    const n = Number(h);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  const n = Number(res.headers.get('content-length'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function fetchOne(item: PreloadItem, onBytes: (loaded: number, total: number) => void): Promise<number> {
  const res = await fetch(item.url, { cache: 'default', credentials: 'same-origin' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let total = lengthOf(res);
  let loaded = 0;
  let buf: ArrayBuffer | null = null;
  const chunks: Uint8Array[] = [];
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onBytes(loaded, total);
      }
    }
    const all = new Uint8Array(loaded);
    let off = 0;
    for (const c of chunks) {
      all.set(c, off);
      off += c.byteLength;
    }
    buf = all.buffer;
  } else {
    buf = await res.arrayBuffer();
    loaded = buf.byteLength;
    total = total || loaded;
    onBytes(loaded, total);
  }
  if (item.cacheName) {
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open(item.cacheName);
        await cache.put(item.url, new Response(buf, { status: 200, headers: { 'Content-Type': res.headers.get('content-type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) } }));
      }
    } catch {
      /* Cache API may be unavailable (private mode); download still worked */
    }
  }
  if (item.kind === 'map' && buf) {
    try {
      const texts = ((globalThis as any).__gvhText ||= {});
      texts[item.url] = new TextDecoder().decode(buf);
    } catch {
      /* decode issue: the map loader falls back to fetch */
    }
  }
  return loaded;
}

/**
 * Download every item with a small concurrency pool, report real progress, and
 * collect failures instead of throwing. Optional failures do not count as errors.
 */
export async function preloadFiles(
  items: PreloadItem[],
  onProgress: (p: PreloadProgress) => void,
  concurrency = 6,
): Promise<{ failed: FailedItem[]; bytes: number }> {
  const total = items.length;
  const perFile: { loaded: number; total: number }[] = items.map(() => ({ loaded: 0, total: 0 }));
  let done = 0;
  let bytes = 0;
  let currentLabel = items[0]?.label ?? '';
  const failed: FailedItem[] = [];
  const emit = () => {
    let loadedBytes = 0;
    let totalBytes = 0;
    for (let i = 0; i < perFile.length; i++) {
      loadedBytes += perFile[i].loaded;
      totalBytes += perFile[i].total;
    }
    for (let i = 0; i < perFile.length; i++) {
      if (perFile[i].total === 0 && perFile[i].loaded > 0) totalBytes += perFile[i].loaded;
    }
    // Per-file progress: a finished file counts 1, a started file counts its byte fraction
    // (files without a usable Content-Length only count once they finish, so the bar never runs ahead).
    let fracSum = 0;
    for (let i = 0; i < perFile.length; i++) {
      const f = perFile[i];
      if (f.total > 0) fracSum += Math.min(1, f.loaded / f.total);
      else if (f.loaded > 0) fracSum += Math.min(0.9, f.loaded / 400000);
      else if (failed.some((x) => x.url === items[i].url)) fracSum += 1;
    }
    const percent = total === 0 ? 1 : Math.min(1, Math.max(done / total, fracSum / total));
    onProgress({ loadedFiles: done, totalFiles: total, bytes: loadedBytes, totalBytes, currentLabel, percent });
  };
  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next++;
      if (i >= total) return;
      const item = items[i];
      currentLabel = item.label;
      emit();
      try {
        await fetchOne(item, (loaded, t) => {
          perFile[i].loaded = loaded;
          if (t > 0) perFile[i].total = Math.max(perFile[i].total, t);
          emit();
        });
        const len = perFile[i].loaded;
        perFile[i].total = Math.max(perFile[i].total, len);
        perFile[i].loaded = len;
        bytes += len;
        done++;
      } catch (e) {
        perFile[i].total = Math.max(perFile[i].total, perFile[i].loaded, 0);
        failed.push({ url: item.url, label: item.label, kind: item.kind, error: e instanceof Error ? e.message : String(e), optional: !!item.optional });
        if (!item.optional) done++;
      }
      emit();
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, total)) }, () => worker()));
  emit();
  return { failed, bytes };
}
