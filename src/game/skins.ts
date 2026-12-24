import { Scene, Texture } from './needle';
import { makeRng } from './rng';

/* Procedural "skin layers": fabric weave, stitching, prints, skin shading, hair strands,
   car paint dirt/scratches and blood splats. Everything is drawn on a canvas at load time. */

export type ClothBuild = 'tee' | 'hoodie' | 'jacket' | 'suit' | 'tank' | 'hivis';
export type HairStyle = 'short' | 'cap' | 'long' | 'bun' | 'bald' | 'mohawk';

export interface HumanLook {
  key: string;
  build: ClothBuild;
  shirt: string;
  shirt2: string;
  pants: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  logo: string;
  shorts: boolean;
  capColor?: string;
  /** Which modern human model (Quaternius) wears this look. */
  model?: string;
}

export const LOOKS: HumanLook[] = [
  { key: 'pink_jacket', build: 'jacket', shirt: '#ff3d8b', shirt2: '#1b1d2e', pants: '#1b1d2e', skin: '#e8b58c', hair: '#1a1410', hairStyle: 'short', logo: '', shorts: false , model: 'male_casual' },
  { key: 'neon_tee', build: 'tee', shirt: '#12c6d8', shirt2: '#ffffff', pants: '#20243a', skin: '#d9a173', hair: '#16120f', hairStyle: 'cap', logo: 'SUNSET', shorts: false, capColor: '#ff3d8b' , model: 'female_tanktop' },
  { key: 'hoodie_grey', build: 'hoodie', shirt: '#6b7280', shirt2: '#3a3f4a', pants: '#2d3142', skin: '#f2c9a0', hair: '#3a2416', hairStyle: 'short', logo: '', shorts: false , model: 'male_longsleeve' },
  { key: 'suit_navy', build: 'suit', shirt: '#232a44', shirt2: '#f1f2f4', pants: '#1a1f33', skin: '#c4885a', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false , model: 'male_suit' },
  { key: 'hivis', build: 'hivis', shirt: '#ff8a1f', shirt2: '#f5f5dc', pants: '#3a3a42', skin: '#a8703f', hair: '#16120f', hairStyle: 'cap', logo: '', shorts: false, capColor: '#f5f5dc' , model: 'male_shirt' },
  { key: 'tank_yellow', build: 'tank', shirt: '#ffd166', shirt2: '#ffffff', pants: '#d9d4c8', skin: '#f7dcc0', hair: '#d8c07a', hairStyle: 'long', logo: '', shorts: true , model: 'female_casual' },
  { key: 'tee_purple', build: 'tee', shirt: '#7b3ff2', shirt2: '#ffd166', pants: '#1c1d24', skin: '#7a4a2a', hair: '#16120f', hairStyle: 'short', logo: 'VICE', shorts: false , model: 'male_shirt' },
  { key: 'jacket_red', build: 'jacket', shirt: '#d92b3a', shirt2: '#141418', pants: '#2a2c38', skin: '#f2c9a0', hair: '#7a4a1d', hairStyle: 'mohawk', logo: '', shorts: false , model: 'male_casual' },
  { key: 'hoodie_mint', build: 'hoodie', shirt: '#37d39a', shirt2: '#1d6b52', pants: '#4a4f6a', skin: '#8a5632', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false , model: 'male_longsleeve' },
  { key: 'tee_white', build: 'tee', shirt: '#f1ede2', shirt2: '#ff4f7a', pants: '#3b3348', skin: '#e3b48a', hair: '#a13a5c', hairStyle: 'bun', logo: 'GVH', shorts: true , model: 'female_casual' },
  { key: 'suit_cream', build: 'suit', shirt: '#d7cdb8', shirt2: '#7a2b3a', pants: '#b9ad94', skin: '#f2c9a0', hair: '#2a2a2e', hairStyle: 'long', logo: '', shorts: false , model: 'female_alternative' },
  { key: 'tee_blue', build: 'tee', shirt: '#3d6bff', shirt2: '#ffffff', pants: '#1c1d24', skin: '#6a3d22', hair: '#16120f', hairStyle: 'bald', logo: 'CITY', shorts: false , model: 'male_shirt' },
  { key: 'hivis_green', build: 'hivis', shirt: '#b6ff3d', shirt2: '#22252e', pants: '#2d3142', skin: '#d9a173', hair: '#3a2416', hairStyle: 'short', logo: '', shorts: false , model: 'male_longsleeve' },
  { key: 'jiu_jacket', build: 'jacket', shirt: '#1e2a4a', shirt2: '#e8e4dc', pants: '#161a28', skin: '#c4885a', hair: '#16120f', hairStyle: 'cap', logo: '', shorts: false, capColor: '#1e2a4a' , model: 'female_alternative' },
  // Pass 8: a wider cross-section of London street looks (city workers, trades, market traders, students, nurses, pensioners, tourists)
  { key: 'city_blue', build: 'suit', shirt: '#2f4d7a', shirt2: '#eef1f5', pants: '#243350', skin: '#e3b48a', hair: '#4a3524', hairStyle: 'short', logo: '', shorts: false, model: 'male_suit' },
  { key: 'city_charcoal', build: 'suit', shirt: '#3a3d44', shirt2: '#d9c8a8', pants: '#26282e', skin: '#c4885a', hair: '#1a1410', hairStyle: 'short', logo: '', shorts: false, model: 'male_suit' },
  { key: 'builder_hi', build: 'hivis', shirt: '#ff9d1f', shirt2: '#dfe6ea', pants: '#394252', skin: '#8a5632', hair: '#16120f', hairStyle: 'cap', logo: '', shorts: false, capColor: '#f4c430', model: 'male_longsleeve' },
  { key: 'market_tee', build: 'tee', shirt: '#e2533a', shirt2: '#f7ecd4', pants: '#2c3b4d', skin: '#a8703f', hair: '#201812', hairStyle: 'short', logo: 'PORT', shorts: false, model: 'male_shirt' },
  { key: 'courier_hood', build: 'hoodie', shirt: '#263238', shirt2: '#f2a33a', pants: '#1d2228', skin: '#6a3d22', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false, model: 'male_casual' },
  { key: 'art_student', build: 'tee', shirt: '#f2efe6', shirt2: '#1d5e8a', pants: '#3a3a4a', skin: '#f7dcc0', hair: '#b23a48', hairStyle: 'long', logo: 'ART', shorts: false, model: 'female_tanktop' },
  { key: 'nurse_tunic', build: 'tank', shirt: '#3f7fb8', shirt2: '#ffffff', pants: '#2b3a52', skin: '#5c3620', hair: '#16120f', hairStyle: 'bun', logo: '', shorts: false, model: 'female_casual' },
  { key: 'nana_coat', build: 'jacket', shirt: '#7a6ea8', shirt2: '#e8e2d2', pants: '#3a3a44', skin: '#f2c9a0', hair: '#c9c9cf', hairStyle: 'bun', logo: '', shorts: false, model: 'female_casual' },
  { key: 'grandad_cardigan', build: 'jacket', shirt: '#3f5a3a', shirt2: '#d8c9a8', pants: '#2f3038', skin: '#d9a173', hair: '#b9b3aa', hairStyle: 'bald', logo: '', shorts: false, model: 'male_casual' },
  { key: 'tourist_mac', build: 'hoodie', shirt: '#d9c23a', shirt2: '#1d3b6b', pants: '#3b4a63', skin: '#f7dcc0', hair: '#e0b45a', hairStyle: 'cap', logo: '', shorts: false, capColor: '#d9c23a', model: 'male_longsleeve' },
  { key: 'summer_dress', build: 'tank', shirt: '#e0607e', shirt2: '#f7e9d8', pants: '#e0607e', skin: '#7a4a2a', hair: '#16120f', hairStyle: 'long', logo: '', shorts: false, model: 'female_dress' },
  { key: 'barista_apron', build: 'tee', shirt: '#2e7d5b', shirt2: '#f5ecd8', pants: '#26262c', skin: '#e3b48a', hair: '#6b4a2a', hairStyle: 'bun', logo: 'BEAN', shorts: false, model: 'female_alternative' },
  { key: 'night_shift', build: 'hoodie', shirt: '#1c1f2a', shirt2: '#7a3ff2', pants: '#14151c', skin: '#9a6440', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false, model: 'male_longsleeve' },
  { key: 'tourist_camera', build: 'tee', shirt: '#3a9ad9', shirt2: '#f4f4f0', pants: '#c9b98f', skin: '#f2c9a0', hair: '#3a2416', hairStyle: 'short', logo: 'LDN', shorts: true, model: 'male_shirt' },
];

function mk(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

function toTex(scene: Scene, c: HTMLCanvasElement, alpha = false): Texture {
  const t = new Texture(c.toDataURL('image/png'), scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  if (alpha) t.hasAlpha = true;
  return t;
}

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgb(c: [number, number, number], a = 1): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
}

function shade(c: [number, number, number], k: number): [number, number, number] {
  return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
}

/* ------------------------------------------------------------------ */
/* Clothing: base colour + weave + shading + stitching + print         */
/* ------------------------------------------------------------------ */

export function createFabricTexture(scene: Scene, look: HumanLook, seed: number): Texture {
  const S = 128;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed);
  const base = hexRgb(look.shirt);
  const second = hexRgb(look.shirt2);
  // base gradient (top lighter, bottom darker)
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, rgb(shade(base, 1.12)));
  gr.addColorStop(0.55, rgb(base));
  gr.addColorStop(1, rgb(shade(base, 0.8)));
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);

  // fabric weave: fine diagonal cross-hatch
  g.globalAlpha = 0.16;
  for (let i = -S; i < S; i += 3) {
    g.strokeStyle = i % 6 === 0 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + S, S);
    g.stroke();
    g.beginPath();
    g.moveTo(i + S, 0);
    g.lineTo(i, S);
    g.stroke();
  }
  g.globalAlpha = 1;
  // fibre noise
  for (let i = 0; i < 700; i++) {
    const v = rng.chance(0.5) ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.05 + rng.next() * 0.05})`;
    g.fillRect(rng.next() * S, rng.next() * S, 1.5, 1.5);
  }

  const dark = shade(base, 0.55);
  const light = shade(base, 1.35);

  if (look.build === 'tee' || look.build === 'tank') {
    // ribbed collar
    g.fillStyle = rgb(shade(base, 0.7));
    g.fillRect(0, 0, S, 9);
    g.fillStyle = rgb(shade(base, 1.22));
    g.fillRect(0, 9, S, 3);
    // hem stitching
    g.strokeStyle = rgb(light, 0.85);
    g.lineWidth = 1.4;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(0, S - 8);
    g.lineTo(S, S - 8);
    g.stroke();
    g.setLineDash([]);
    // side seams
    g.fillStyle = rgb(dark, 0.7);
    g.fillRect(4, 0, 2, S);
    g.fillRect(S - 6, 0, 2, S);
    if (look.build === 'tank') {
      // deep arm holes + straps
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, 0, 16, 36);
      g.fillRect(S - 16, 0, 16, 36);
      g.fillStyle = rgb(second, 0.9);
      g.fillRect(0, 34, S, 5);
    }
  } else if (look.build === 'hoodie') {
    // kangaroo pocket + hood strings + ribbed cuffs
    g.fillStyle = rgb(shade(base, 0.78));
    g.fillRect(22, S - 46, S - 44, 34);
    g.strokeStyle = rgb(dark, 0.9);
    g.lineWidth = 2;
    g.strokeRect(22, S - 46, S - 44, 34);
    g.strokeStyle = rgb(second, 0.95);
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(S / 2 - 10, 8);
    g.lineTo(S / 2 - 12, 46);
    g.moveTo(S / 2 + 10, 8);
    g.lineTo(S / 2 + 12, 44);
    g.stroke();
    g.fillStyle = rgb(shade(base, 0.62));
    g.fillRect(0, S - 10, S, 10);
    g.fillStyle = rgb(shade(base, 0.7));
    g.fillRect(0, 0, S, 14);
  } else if (look.build === 'jacket') {
    // open jacket showing an inner shirt
    g.fillStyle = rgb(second);
    g.fillRect(S * 0.36, 0, S * 0.28, S);
    // inner shirt weave
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < S; y += 4) g.fillRect(S * 0.36, y, S * 0.28, 1.5);
    // lapels
    g.fillStyle = rgb(shade(base, 0.68));
    g.beginPath();
    g.moveTo(S * 0.36, 0);
    g.lineTo(S * 0.36, S);
    g.lineTo(S * 0.24, S);
    g.lineTo(S * 0.3, 30);
    g.lineTo(S * 0.26, 6);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(S * 0.64, 0);
    g.lineTo(S * 0.64, S);
    g.lineTo(S * 0.76, S);
    g.lineTo(S * 0.7, 30);
    g.lineTo(S * 0.74, 6);
    g.closePath();
    g.fill();
    // zipper teeth
    g.strokeStyle = 'rgba(235,235,240,0.9)';
    g.lineWidth = 1.5;
    g.setLineDash([2, 2]);
    g.beginPath();
    g.moveTo(S * 0.36, 0);
    g.lineTo(S * 0.36, S);
    g.moveTo(S * 0.64, 0);
    g.lineTo(S * 0.64, S);
    g.stroke();
    g.setLineDash([]);
    // shoulder seams
    g.strokeStyle = rgb(light, 0.6);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 18);
    g.lineTo(S * 0.26, 22);
    g.moveTo(S, 18);
    g.lineTo(S * 0.74, 22);
    g.stroke();
    // hem rib
    g.fillStyle = rgb(shade(base, 0.6));
    g.fillRect(0, S - 12, S, 12);
  } else if (look.build === 'suit') {
    // lapels + shirt V + tie + buttons
    g.fillStyle = rgb(second);
    g.beginPath();
    g.moveTo(S * 0.34, 0);
    g.lineTo(S * 0.5, 52);
    g.lineTo(S * 0.66, 0);
    g.closePath();
    g.fill();
    g.fillStyle = rgb(shade(base, 0.6));
    g.beginPath();
    g.moveTo(S * 0.34, 0);
    g.lineTo(S * 0.44, 48);
    g.lineTo(S * 0.34, 62);
    g.lineTo(S * 0.26, 10);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(S * 0.66, 0);
    g.lineTo(S * 0.56, 48);
    g.lineTo(S * 0.66, 62);
    g.lineTo(S * 0.74, 10);
    g.closePath();
    g.fill();
    // tie
    g.fillStyle = '#c2243a';
    g.beginPath();
    g.moveTo(S * 0.47, 6);
    g.lineTo(S * 0.53, 6);
    g.lineTo(S * 0.56, 26);
    g.lineTo(S * 0.5, 46);
    g.lineTo(S * 0.44, 26);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(S * 0.47, 6, 2, 34);
    // buttons
    g.fillStyle = '#1a1a1f';
    for (const y of [70, 92, 112]) g.beginPath(), g.arc(S * 0.5, y, 2.6, 0, 6.3), g.fill();
    // pinstripes
    g.globalAlpha = 0.14;
    g.fillStyle = '#fff';
    for (let x = 0; x < S; x += 6) g.fillRect(x, 0, 1, S);
    g.globalAlpha = 1;
  } else if (look.build === 'hivis') {
    // reflective bands + zip + ID pocket
    g.fillStyle = rgb(second, 0.95);
    g.fillRect(0, 44, S, 9);
    g.fillRect(0, 74, S, 9);
    g.fillStyle = 'rgba(180,190,205,0.95)';
    g.fillRect(0, 46, S, 2.5);
    g.fillRect(0, 76, S, 2.5);
    g.strokeStyle = rgb(dark);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(S * 0.5, 0);
    g.lineTo(S * 0.5, S);
    g.stroke();
    g.strokeStyle = rgb(dark, 0.8);
    g.strokeRect(S * 0.6, 88, 26, 20);
    g.fillStyle = rgb(shade(base, 0.65));
    g.fillRect(0, 0, S, 10);
  }

  // chest logo / print
  if (look.logo) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = look.build === 'suit' ? S * 0.2 : S * 0.4;
    g.fillStyle = rgb(second, 0.95);
    g.font = `900 ${look.logo.length > 4 ? 18 : 24}px "Arial Black", Impact, sans-serif`;
    g.fillText(look.logo, S * 0.5, y);
    g.strokeStyle = rgb(dark, 0.8);
    g.lineWidth = 1.2;
    g.strokeText(look.logo, S * 0.5, y);
    // small emblem bar
    g.fillStyle = rgb(second, 0.9);
    g.fillRect(S * 0.5 - 18, y + 14, 36, 3);
  }
  // soft side shading (fake form lighting)
  const side = g.createLinearGradient(0, 0, S, 0);
  side.addColorStop(0, 'rgba(0,0,0,0.28)');
  side.addColorStop(0.16, 'rgba(0,0,0,0)');
  side.addColorStop(0.5, 'rgba(255,255,255,0.07)');
  side.addColorStop(0.84, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = side;
  g.fillRect(0, 0, S, S);
  return toTex(scene, c);
}

/* ------------------------------------------------------------------ */
/* Pants: denim twill + seams + pockets, or suit cloth                 */
/* ------------------------------------------------------------------ */

export function createPantsTexture(scene: Scene, look: HumanLook, seed: number): Texture {
  const S = 96;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed + 11);
  const base = hexRgb(look.pants);
  g.fillStyle = rgb(base);
  g.fillRect(0, 0, S, S);
  const gr = g.createLinearGradient(0, 0, S, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0.3)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.08)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  gr.addColorStop(0.78, 'rgba(255,255,255,0.08)');
  gr.addColorStop(1, 'rgba(0,0,0,0.32)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  if (look.shorts) {
    // bare knee shading is done on the leg mesh; here add a draw-string and hem
    g.strokeStyle = rgb(shade(base, 1.35), 0.8);
    g.lineWidth = 1.5;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(0, S - 12);
    g.lineTo(S, S - 12);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = rgb(shade(base, 0.7));
    g.fillRect(0, S - 7, S, 7);
  } else if (look.build === 'suit') {
    // pressed crease
    g.fillStyle = rgb(shade(base, 1.3), 0.5);
    g.fillRect(S * 0.48, 0, 2, S);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(S * 0.52, 0, 2, S);
  } else {
    // denim twill
    g.globalAlpha = 0.14;
    for (let i = -S; i < S * 2; i += 4) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + S * 0.5, S);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 380; i++) {
      g.fillStyle = `rgba(255,255,255,${rng.next() * 0.05})`;
      g.fillRect(rng.next() * S, rng.next() * S, 1.4, 1.4);
    }
    // back pocket + stitching
    g.strokeStyle = 'rgba(240,200,120,0.75)';
    g.lineWidth = 1.2;
    g.setLineDash([3, 2]);
    g.strokeRect(S * 0.3, 16, S * 0.4, 22);
    g.setLineDash([]);
    // side seam
    g.fillStyle = rgb(shade(base, 0.55), 0.8);
    g.fillRect(8, 0, 2, S);
    g.fillRect(S - 10, 0, 2, S);
    // worn fades on the knees
    const fade = g.createRadialGradient(S * 0.5, S * 0.68, 2, S * 0.5, S * 0.68, S * 0.3);
    fade.addColorStop(0, 'rgba(255,255,255,0.2)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, S, S);
  }
  return toTex(scene, c);
}

/* ------------------------------------------------------------------ */
/* Skin: base tone + subtle shading, blush, pores                      */
/* ------------------------------------------------------------------ */

export function createSkinTexture(scene: Scene, hex: string, seed: number): Texture {
  const S = 64;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed + 23);
  const base = hexRgb(hex);
  g.fillStyle = rgb(base);
  g.fillRect(0, 0, S, S);
  // warm mid-tone gradient
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, rgb(shade(base, 1.08), 0.6));
  gr.addColorStop(1, rgb(shade(base, 0.82), 0.6));
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // rosy cheeks / undertone
  const cheek = g.createRadialGradient(S * 0.25, S * 0.55, 1, S * 0.25, S * 0.55, S * 0.22);
  cheek.addColorStop(0, 'rgba(210,90,80,0.22)');
  cheek.addColorStop(1, 'rgba(210,90,80,0)');
  g.fillStyle = cheek;
  g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.5;
  g.fillStyle = cheek as unknown as string;
  g.fillRect(S * 0.5, 0, S * 0.5, S);
  g.globalAlpha = 1;
  // pores / freckles
  for (let i = 0; i < 220; i++) {
    const dark = rng.chance(0.6);
    g.fillStyle = dark ? 'rgba(60,30,15,0.10)' : 'rgba(255,235,215,0.10)';
    g.fillRect(rng.next() * S, rng.next() * S, 1.2, 1.2);
  }
  // soft side shading for volume
  const side = g.createLinearGradient(0, 0, S, 0);
  side.addColorStop(0, 'rgba(40,20,10,0.22)');
  side.addColorStop(0.3, 'rgba(255,230,210,0.06)');
  side.addColorStop(0.75, 'rgba(255,230,210,0.03)');
  side.addColorStop(1, 'rgba(40,20,10,0.26)');
  g.fillStyle = side;
  g.fillRect(0, 0, S, S);
  return toTex(scene, c);
}

/* ------------------------------------------------------------------ */
/* Hair: strands                                                       */
/* ------------------------------------------------------------------ */

export function createHairTexture(scene: Scene, hex: string, seed: number): Texture {
  const S = 48;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed + 37);
  const base = hexRgb(hex);
  g.fillStyle = rgb(base);
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const x = rng.next() * S;
    g.strokeStyle = rng.chance(0.5) ? rgb(shade(base, 1.6), 0.3) : rgb(shade(base, 0.45), 0.35);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + (rng.next() - 0.5) * 6, S);
    g.stroke();
  }
  // top highlight band
  const gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, 'rgba(255,255,255,0.28)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return toTex(scene, c);
}

/* ------------------------------------------------------------------ */
/* Car paint detail: dust, scratches, chips (greyscale, multiplies)    */
/* ------------------------------------------------------------------ */

export function createCarDetailTexture(scene: Scene): Texture {
  const S = 256;
  const { c, g } = mk(S, S);
  const rng = makeRng(4242);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, S, S);
  // road dust towards the bottom
  const gr = g.createLinearGradient(0, S * 0.45, 0, S);
  gr.addColorStop(0, 'rgba(120,110,95,0)');
  gr.addColorStop(0.7, 'rgba(120,110,95,0.22)');
  gr.addColorStop(1, 'rgba(90,82,70,0.42)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // horizontal mud spatter
  for (let i = 0; i < 260; i++) {
    const y = S * (0.62 + rng.next() * 0.38);
    g.fillStyle = `rgba(98,88,72,${0.04 + rng.next() * 0.12})`;
    g.beginPath();
    g.ellipse(rng.next() * S, y, 1 + rng.next() * 4, 1 + rng.next() * 2, 0, 0, 6.3);
    g.fill();
  }
  // clearcoat orange-peel micro noise
  for (let i = 0; i < 5000; i++) {
    const v = rng.chance(0.5) ? 255 : 170;
    g.fillStyle = `rgba(${v},${v},${v},0.10)`;
    g.fillRect(rng.next() * S, rng.next() * S, 2, 2);
  }
  // scratches
  for (let i = 0; i < 34; i++) {
    const x = rng.next() * S;
    const y = rng.next() * S;
    const len = 8 + rng.next() * 46;
    const a = rng.range(-0.5, 0.5) + (rng.chance(0.5) ? 0 : Math.PI / 2);
    g.strokeStyle = `rgba(255,255,255,${0.35 + rng.next() * 0.35})`;
    g.lineWidth = 0.8 + rng.next() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
    g.strokeStyle = 'rgba(40,40,45,0.22)';
    g.beginPath();
    g.moveTo(x + 1, y + 1);
    g.lineTo(x + Math.cos(a) * len + 1, y + Math.sin(a) * len + 1);
    g.stroke();
  }
  // stone chips (dark dots)
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(35,32,30,0.38)';
    g.beginPath();
    g.arc(rng.next() * S, S * (0.3 + rng.next() * 0.7), 0.8 + rng.next() * 1.8, 0, 6.3);
    g.fill();
  }
  const t = toTex(scene, c);
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}

/* ------------------------------------------------------------------ */
/* Blood splat decal (alpha)                                           */
/* ------------------------------------------------------------------ */

export function createBloodSplatTexture(scene: Scene, seed: number): Texture {
  const S = 128;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed);
  g.clearRect(0, 0, S, S);
  const cx = S / 2;
  const cy = S / 2;
  const red = () => `rgba(${110 + Math.floor(rng.next() * 50)},${4 + Math.floor(rng.next() * 8)},${8 + Math.floor(rng.next() * 8)},${0.72 + rng.next() * 0.2})`;
  // main pool
  for (let i = 0; i < 9; i++) {
    const a = rng.next() * 6.3;
    const d = rng.next() * 16;
    g.fillStyle = red();
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 12 + rng.next() * 16, 10 + rng.next() * 14, rng.next() * 3, 0, 6.3);
    g.fill();
  }
  // droplets and streaks
  for (let i = 0; i < 26; i++) {
    const a = rng.next() * 6.3;
    const d = 22 + rng.next() * 34;
    const r = 1.5 + rng.next() * 4.5;
    g.fillStyle = red();
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r * (1 + rng.next() * 1.4), r, a, 0, 6.3);
    g.fill();
  }
  // darker centre for depth
  const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 30);
  gr.addColorStop(0, 'rgba(55,0,4,0.55)');
  gr.addColorStop(1, 'rgba(55,0,4,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return toTex(scene, c, true);
}

/* ------------------------------------------------------------------ */
/* Face: eyes with whites, iris, pupil and catchlight, brows, nose shade, lips, stubble */
/* ------------------------------------------------------------------ */

const IRIS_COLORS = ['#5a3a1e', '#3c2716', '#3f6fa3', '#4b7a52', '#7a5a2a', '#5d6a74'];

export function createFaceTexture(scene: Scene, look: HumanLook, seed: number, variant: number): Texture {
  const S = 128;
  const { c, g } = mk(S, S);
  const rng = makeRng(seed * 7919 + variant * 131 + 17);
  const skin = hexRgb(look.skin);
  const hair = hexRgb(look.hair);
  g.fillStyle = rgb(skin);
  g.fillRect(0, 0, S, S);
  // forehead / cheek light
  let rad = g.createRadialGradient(S * 0.5, S * 0.24, 2, S * 0.5, S * 0.3, S * 0.58);
  rad.addColorStop(0, rgb(shade(skin, 1.16), 0.85));
  rad.addColorStop(0.6, rgb(shade(skin, 1.05), 0.22));
  rad.addColorStop(1, rgb(skin, 0));
  g.fillStyle = rad;
  g.fillRect(0, 0, S, S);
  // cheeks
  for (const cx of [S * 0.2, S * 0.8]) {
    const rg = g.createRadialGradient(cx, S * 0.58, 1, cx, S * 0.58, S * 0.21);
    rg.addColorStop(0, 'rgba(205,92,78,0.2)');
    rg.addColorStop(1, 'rgba(205,92,78,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
  }
  // temples / sides
  const side = g.createLinearGradient(0, 0, S, 0);
  side.addColorStop(0, rgb(shade(skin, 0.6), 0.55));
  side.addColorStop(0.15, rgb(shade(skin, 0.9), 0));
  side.addColorStop(0.85, rgb(shade(skin, 0.9), 0));
  side.addColorStop(1, rgb(shade(skin, 0.6), 0.55));
  g.fillStyle = side;
  g.fillRect(0, 0, S, S);
  // jaw shading
  const jaw = g.createLinearGradient(0, S * 0.72, 0, S);
  jaw.addColorStop(0, rgb(shade(skin, 0.6), 0));
  jaw.addColorStop(1, rgb(shade(skin, 0.52), 0.5));
  g.fillStyle = jaw;
  g.fillRect(0, 0, S, S);
  // stubble (5 o'clock shadow) on some variants
  const stubble = variant % 4 === 1 || variant % 4 === 3;
  if (stubble) {
    g.save();
    g.beginPath();
    g.ellipse(S * 0.5, S * 0.82, S * 0.34, S * 0.26, 0, 0, 6.3);
    g.clip();
    g.fillStyle = rgb(shade(hair, 0.8), 0.16);
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = `rgba(24,18,14,${0.1 + rng.next() * 0.16})`;
      g.fillRect(rng.next() * S, S * 0.55 + rng.next() * S * 0.45, 1.2, 1.2);
    }
    g.restore();
  }
  // forehead creases on older variants
  if (variant % 6 === 5) {
    g.strokeStyle = rgb(shade(skin, 0.55), 0.4);
    g.lineWidth = 1.1;
    for (const yy of [8, 13]) {
      g.beginPath();
      g.moveTo(S * 0.34, yy);
      g.quadraticCurveTo(S * 0.5, yy - 2, S * 0.66, yy);
      g.stroke();
    }
  }

  /* ---------------- eyes ---------------- */
  const eyeY = 34;
  const eyeW = 14.5;
  const eyeH = 6.4;
  const socket = rgb(shade(skin, 0.5), 0.34);
  const iris = IRIS_COLORS[(variant * 3 + seed + Math.floor(rng.next() * 2)) % IRIS_COLORS.length];
  const look9 = (rng.next() - 0.5) * 2.2;
  const drawEye = (ex: number, tilt: number) => {
    const soc = g.createRadialGradient(ex, eyeY + 1, 2, ex, eyeY + 1, 23);
    soc.addColorStop(0, socket);
    soc.addColorStop(1, rgb(shade(skin, 0.7), 0));
    g.fillStyle = soc;
    g.fillRect(ex - 25, eyeY - 21, 50, 46);
    // sclera (almond)
    g.save();
    g.beginPath();
    g.moveTo(ex - eyeW, eyeY + tilt * 0.5);
    g.quadraticCurveTo(ex, eyeY - eyeH * 1.55, ex + eyeW, eyeY - tilt * 0.5);
    g.quadraticCurveTo(ex + eyeW * 0.5, eyeY + eyeH * 1.5, ex, eyeY + eyeH * 1.12);
    g.quadraticCurveTo(ex - eyeW * 0.5, eyeY + eyeH * 1.42, ex - eyeW, eyeY + tilt * 0.5);
    g.closePath();
    g.fillStyle = '#ece6dc';
    g.fill();
    g.clip();
    const sc = g.createLinearGradient(0, eyeY - eyeH * 1.6, 0, eyeY + eyeH * 1.5);
    sc.addColorStop(0, 'rgba(50,34,26,0.5)');
    sc.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.fillStyle = sc;
    g.fillRect(ex - eyeW, eyeY - eyeH * 2, eyeW * 2, eyeH * 4);
    // iris
    const ir = 5.5 + (variant % 3) * 0.3;
    const ix = ex + look9;
    g.fillStyle = iris;
    g.beginPath();
    g.arc(ix, eyeY, ir, 0, 6.3);
    g.fill();
    g.strokeStyle = 'rgba(18,10,8,0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(ix, eyeY, ir, 0, 6.3);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath();
    g.arc(ix - 1.2, eyeY + 1.7, ir * 0.55, 0, 6.3);
    g.fill();
    // pupil + catchlight
    g.fillStyle = '#0a0707';
    g.beginPath();
    g.arc(ix, eyeY, ir * 0.44, 0, 6.3);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.arc(ix - 1.6, eyeY - 1.7, 1.25, 0, 6.3);
    g.fill();
    g.restore();
    // lash line
    g.strokeStyle = 'rgba(28,17,13,0.92)';
    g.lineWidth = 2.3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - eyeW, eyeY + tilt * 0.5);
    g.quadraticCurveTo(ex, eyeY - eyeH * 1.6, ex + eyeW, eyeY - tilt * 0.5);
    g.stroke();
    // lid crease
    g.strokeStyle = rgb(shade(skin, 0.5), 0.55);
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(ex - eyeW * 0.9, eyeY - eyeH * 0.95);
    g.quadraticCurveTo(ex, eyeY - eyeH * 2.4, ex + eyeW * 0.9, eyeY - eyeH * 1.0);
    g.stroke();
    // lower lid
    g.strokeStyle = rgb(shade(skin, 0.55), 0.55);
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(ex - eyeW * 0.82, eyeY + eyeH * 0.85);
    g.quadraticCurveTo(ex, eyeY + eyeH * 1.55, ex + eyeW * 0.82, eyeY + eyeH * 0.55);
    g.stroke();
  };
  drawEye(38, 0.6);
  drawEye(90, -0.6);

  /* ---------------- brows ---------------- */
  const browCol = rgb(shade(hair, 1.0), 0.95);
  const arch = 2.4 + (variant % 3) * 1.1;
  const stern = (variant % 5) - 2; // -2..2
  const drawBrow = (innerX: number, outerX: number) => {
    const dir = Math.sign(outerX - innerX) || 1;
    const yIn = 22 - stern * 1.9;
    const yOut = 23.5 + stern * 0.9;
    const mx = (innerX + outerX) / 2;
    const yMid = Math.min(yIn, yOut) - arch - 1.2;
    g.strokeStyle = browCol;
    g.lineCap = 'round';
    g.lineWidth = 4.3;
    g.beginPath();
    g.moveTo(innerX, yIn);
    g.quadraticCurveTo(mx, yMid, outerX, yOut);
    g.stroke();
    g.lineWidth = 2.0;
    g.beginPath();
    g.moveTo(innerX, yIn - 1.6);
    g.quadraticCurveTo(mx, yMid - 1.6, outerX, yOut - 1);
    g.stroke();
    g.strokeStyle = rgb(shade(hair, 1.45), 0.5);
    g.lineWidth = 0.9;
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const x = innerX + (outerX - innerX) * t;
      const y = yIn + (yOut - yIn) * t - arch * Math.sin(Math.PI * t) - 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dir * 2, y - 1.5);
      g.stroke();
    }
  };
  drawBrow(56, 22);
  drawBrow(72, 106);

  /* ---------------- nose shading ---------------- */
  g.fillStyle = rgb(shade(skin, 0.52), 0.36);
  g.beginPath();
  g.ellipse(55.5, 49, 3, 15, 0.14, 0, 6.3);
  g.fill();
  g.beginPath();
  g.ellipse(72.5, 49, 3, 15, -0.14, 0, 6.3);
  g.fill();
  g.fillStyle = rgb(shade(skin, 1.22), 0.3);
  g.beginPath();
  g.ellipse(64, 46, 2.4, 14, 0, 0, 6.3);
  g.fill();
  g.fillStyle = rgb(shade(skin, 0.42), 0.5);
  g.beginPath();
  g.ellipse(64, 64.5, 12, 4.2, 0, 0, 6.3);
  g.fill();
  g.fillStyle = 'rgba(26,12,9,0.84)';
  g.beginPath();
  g.ellipse(56.4, 62.5, 3.5, 2.1, 0.28, 0, 6.3);
  g.fill();
  g.beginPath();
  g.ellipse(71.6, 62.5, 3.5, 2.1, -0.28, 0, 6.3);
  g.fill();
  // nasolabial folds (subtle)
  g.strokeStyle = rgb(shade(skin, 0.6), 0.32);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(50, 62);
  g.quadraticCurveTo(46, 74, 48, 86);
  g.moveTo(78, 62);
  g.quadraticCurveTo(82, 74, 80, 86);
  g.stroke();

  /* ---------------- moustache / goatee ---------------- */
  if (variant % 6 === 2) {
    g.fillStyle = rgb(shade(hair, 0.95), 0.9);
    g.beginPath();
    g.moveTo(46, 80);
    g.quadraticCurveTo(52, 74, 64, 77.5);
    g.quadraticCurveTo(76, 74, 82, 80);
    g.quadraticCurveTo(74, 79, 64, 81.5);
    g.quadraticCurveTo(54, 79, 46, 80);
    g.closePath();
    g.fill();
  }
  if (variant % 6 === 5) {
    g.fillStyle = rgb(shade(hair, 0.9), 0.75);
    g.beginPath();
    g.ellipse(64, 110, 10, 12, 0, 0, 6.3);
    g.fill();
    g.beginPath();
    g.ellipse(55, 92, 4, 9, 0.3, 0, 6.3);
    g.fill();
    g.beginPath();
    g.ellipse(73, 92, 4, 9, -0.3, 0, 6.3);
    g.fill();
  }

  /* ---------------- lips ---------------- */
  const lipTone = [(skin[0] * 0.72 + 70) / 1.6 + 40, skin[1] * 0.42 + 44, skin[2] * 0.42 + 44] as [number, number, number];
  const lip = [Math.min(190, lipTone[0]), Math.min(120, lipTone[1]), Math.min(118, lipTone[2])] as [number, number, number];
  const mw = 15 + (variant % 2) * 2;
  const smile = ((variant % 3) - 1) * 1.1;
  g.fillStyle = rgb(shade(lip, 0.82), 0.95);
  g.beginPath();
  g.moveTo(64 - mw, 90 + smile * 0.2);
  g.quadraticCurveTo(64 - mw * 0.45, 85.5, 64, 87.2);
  g.quadraticCurveTo(64 + mw * 0.45, 85.5, 64 + mw, 90 + smile * 0.2);
  g.quadraticCurveTo(64, 92.6, 64 - mw, 90 + smile * 0.2);
  g.closePath();
  g.fill();
  g.fillStyle = rgb(shade(lip, 1.06), 0.95);
  g.beginPath();
  g.moveTo(64 - mw * 0.86, 90.4 + smile * 0.2);
  g.quadraticCurveTo(64, 93.6, 64 + mw * 0.86, 90.4 + smile * 0.2);
  g.quadraticCurveTo(64 + mw * 0.5, 97.2 + smile * 0.25, 64, 97.6 + smile * 0.25);
  g.quadraticCurveTo(64 - mw * 0.5, 97.2 + smile * 0.25, 64 - mw * 0.86, 90.4 + smile * 0.2);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(42,18,16,0.85)';
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(64 - mw * 0.95, 90 + smile * 0.2);
  g.quadraticCurveTo(64, 92.4 + smile * 0.4, 64 + mw * 0.95, 90 + smile * 0.2);
  g.stroke();
  g.fillStyle = 'rgba(255,240,230,0.28)';
  g.beginPath();
  g.ellipse(64, 94 + smile * 0.25, mw * 0.32, 1.5, 0, 0, 6.3);
  g.fill();
  // chin dimple shadow
  g.fillStyle = rgb(shade(skin, 0.5), 0.25);
  g.beginPath();
  g.ellipse(64, 104, 10, 3.2, 0, 0, 6.3);
  g.fill();

  /* ---------------- glasses on one variant ---------------- */
  if (variant % 6 === 4) {
    g.strokeStyle = 'rgba(18,18,22,0.95)';
    g.lineWidth = 2.3;
    for (const ex of [38, 90]) {
      g.beginPath();
      g.roundRect(ex - 19, eyeY - 12, 38, 24, 8);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(57, eyeY - 2);
    g.quadraticCurveTo(64, eyeY - 6, 71, eyeY - 2);
    g.moveTo(19, eyeY - 4);
    g.lineTo(4, eyeY - 8);
    g.moveTo(109, eyeY - 4);
    g.lineTo(124, eyeY - 8);
    g.stroke();
    g.fillStyle = 'rgba(150,190,220,0.08)';
    for (const ex of [38, 90]) {
      g.beginPath();
      g.roundRect(ex - 18, eyeY - 11, 36, 22, 7);
      g.fill();
    }
  }
  return toTex(scene, c);
}

/* Small round soft sprite used for blood mist, sparks and smoke. */
export function createPuffTexture(scene: Scene, hex: string): Texture {
  const S = 32;
  const { c, g } = mk(S, S);
  const [r, gg, b] = hexRgb(hex);
  const gr = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  gr.addColorStop(0, `rgba(${r},${gg},${b},0.95)`);
  gr.addColorStop(0.5, `rgba(${r},${gg},${b},0.45)`);
  gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return toTex(scene, c, true);
}
