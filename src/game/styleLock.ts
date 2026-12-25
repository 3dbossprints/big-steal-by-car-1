/* Pass 10 style lock: ONE colour palette and ONE roughness set for the whole procedural city.
 *
 * Every generated surface (roads, pavements, facades, roofs, street furniture, billboards) takes
 * its colour and its specular response from this file, so neighbouring blocks never look like
 * they came from different games. Colours are stored as linear sRGB triples and are applied
 * through the same 0.8 albedo scale the London builder used in pass 8/9, which keeps the bright
 * PBR sun from clipping white surfaces.
 */
import type { StandardMaterial } from './needle';

function hex(h: string): [number, number, number] {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Master palette (sRGB hex). One entry per real-world material family. */
export const PALETTE = {
  tarmac: '#34373d',
  tarmacA: '#30333a',
  tarmacService: '#34373d',
  pavement: '#d9d5cb',
  embankment: '#a49f94',
  path: '#c9bfae',
  // pass 11: urban land reads as warm London paving / roof-scape, not a pale field. Greens live in park/grass keys.
  land: '#8a8172',
  country: '#4f7643',
  grass: '#6f9a55',
  brick: '#8a4a36',
  stock: '#b59b6e',
  stucco: '#e6dfd0',
  stone: '#cfc5ad',
  modern: '#8d949b',
  glass: '#3f5f7c',
  roofSlate: '#464f63',
  roofTile: '#a6563d',
  roofFlat: '#4a4d52',
  roofDetail: '#a0a0a6',
  chimney: '#86503d',
  castIron: '#22262c',
  paintCream: '#e9e4d6',
  paintGreen: '#1f4d3a',
  paintRed: '#b3222b',
  paintBlue: '#1f4f9c',
  paintYellow: '#e2b330',
  wood: '#7b5a3a',
  leaf: '#3f6f34',
  trunk: '#5a4634',
  cabBlack: '#101114',
  busRed: '#c21f24',
  plate: '#f2c230',
} as const;

/** Which palette entries share a material treatment. */
export type StyleClass = 'tarmac' | 'paving' | 'masonry' | 'roof' | 'metal' | 'paint' | 'wood' | 'foliage' | 'glass' | 'ground';

/** One specular strength / power / albedo scale per class: the roughness lock. */
export const STYLE_LOCK: Record<StyleClass, { spec: number; pow: number; albedo: number }> = {
  tarmac: { spec: 0.34, pow: 78, albedo: 0.8 },
  paving: { spec: 0.2, pow: 44, albedo: 0.8 },
  masonry: { spec: 0.16, pow: 24, albedo: 0.8 },
  roof: { spec: 0.22, pow: 38, albedo: 0.8 },
  metal: { spec: 0.46, pow: 86, albedo: 0.8 },
  paint: { spec: 0.28, pow: 56, albedo: 0.8 },
  wood: { spec: 0.12, pow: 22, albedo: 0.8 },
  foliage: { spec: 0.05, pow: 14, albedo: 0.86 },
  glass: { spec: 0.7, pow: 120, albedo: 0.8 },
  ground: { spec: 0.02, pow: 10, albedo: 0.8 },
};

export function rgbOf(hexColor: string): [number, number, number] {
  return hex(hexColor);
}

/** Scaled, locked diffuse triple for a palette colour: `styleTuple('brick', 'masonry')`. */
export function styleTuple(hexColor: string, cls: StyleClass): [number, number, number] {
  const c = hex(hexColor);
  const k = STYLE_LOCK[cls].albedo;
  return [c[0] * k, c[1] * k, c[2] * k];
}

export function stylePalette(key: keyof typeof PALETTE, cls: StyleClass): [number, number, number] {
  return styleTuple(PALETTE[key], cls);
}

/** Specular pair for a class: `styleSpec('masonry')`. */
export function styleSpec(cls: StyleClass): { spec: number; pow: number } {
  return { spec: STYLE_LOCK[cls].spec, pow: STYLE_LOCK[cls].pow };
}

/** Facade choices stay inside the same lock: brick gets slate roofs, stock/stucco/stone get clay tile. */
export function roofClassForWall(wall: 'brick' | 'stock' | 'stucco' | 'stone' | 'glass' | 'modern'): 'slate' | 'tile' | 'flat' {
  if (wall === 'brick') return 'slate';
  if (wall === 'glass' || wall === 'modern' || wall === 'stone') return 'flat';
  return 'tile';
}

/** Apply the lock to the London materials so all procedural blocks share one roughness set. */
export function applyStyleLock(L: Record<string, any>): void {
  const lock = (mat: StandardMaterial | null | undefined, cls: StyleClass) => {
    if (!mat) return;
    const s = STYLE_LOCK[cls];
    mat.specularColor?.set?.(s.spec, s.spec, s.spec * 1.08);
    if ('specularPower' in mat) (mat as any).specularPower = s.pow;
  };
  lock(L.roadStreet, 'tarmac');
  lock(L.roadA, 'tarmac');
  lock(L.roadMotorway, 'tarmac');
  lock(L.roadService, 'tarmac');
  lock(L.pavement, 'paving');
  lock(L.embank, 'paving');
  lock(L.path, 'paving');
  lock(L.land, 'ground');
  lock(L.country, 'ground');
  lock(L.grass, 'foliage');
  lock(L.brick, 'masonry');
  lock(L.stock, 'masonry');
  lock(L.stucco, 'masonry');
  lock(L.stone, 'masonry');
  lock(L.modern, 'masonry');
  lock(L.glass, 'glass');
  lock(L.roofFlat, 'roof');
  lock(L.roofSlate, 'roof');
  lock(L.roofTile, 'roof');
  lock(L.roofDetail, 'roof');
  lock(L.chimney, 'masonry');
  lock(L.shopA, 'paint');
  lock(L.shopB, 'paint');
  lock(L.shopC, 'paint');
  lock(L.shopD, 'paint');
  lock(L.shopE, 'paint');
  lock(L.shopF, 'paint');
  lock(L.shopG, 'paint');
  lock(L.shopH, 'paint');
  lock(L.white, 'paint');
  lock(L.propAtlas, 'paint');
}

/** Palette check used by the automated test loop: every tile colour must come from the lock. */
export function styleLockInfo(): { classes: number; palette: number; names: string[] } {
  return { classes: Object.keys(STYLE_LOCK).length, palette: Object.keys(PALETTE).length, names: Object.keys(PALETTE) };
}
