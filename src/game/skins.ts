import { Scene, Texture } from '@babylonjs/core';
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
}

export const LOOKS: HumanLook[] = [
  { key: 'pink_jacket', build: 'jacket', shirt: '#ff3d8b', shirt2: '#1b1d2e', pants: '#1b1d2e', skin: '#e8b58c', hair: '#1a1410', hairStyle: 'short', logo: '', shorts: false },
  { key: 'neon_tee', build: 'tee', shirt: '#12c6d8', shirt2: '#ffffff', pants: '#20243a', skin: '#d9a173', hair: '#16120f', hairStyle: 'cap', logo: 'SUNSET', shorts: false, capColor: '#ff3d8b' },
  { key: 'hoodie_grey', build: 'hoodie', shirt: '#6b7280', shirt2: '#3a3f4a', pants: '#2d3142', skin: '#f2c9a0', hair: '#3a2416', hairStyle: 'short', logo: '', shorts: false },
  { key: 'suit_navy', build: 'suit', shirt: '#232a44', shirt2: '#f1f2f4', pants: '#1a1f33', skin: '#c4885a', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false },
  { key: 'hivis', build: 'hivis', shirt: '#ff8a1f', shirt2: '#f5f5dc', pants: '#3a3a42', skin: '#a8703f', hair: '#16120f', hairStyle: 'cap', logo: '', shorts: false, capColor: '#f5f5dc' },
  { key: 'tank_yellow', build: 'tank', shirt: '#ffd166', shirt2: '#ffffff', pants: '#d9d4c8', skin: '#f7dcc0', hair: '#d8c07a', hairStyle: 'long', logo: '', shorts: true },
  { key: 'tee_purple', build: 'tee', shirt: '#7b3ff2', shirt2: '#ffd166', pants: '#1c1d24', skin: '#7a4a2a', hair: '#16120f', hairStyle: 'short', logo: 'VICE', shorts: false },
  { key: 'jacket_red', build: 'jacket', shirt: '#d92b3a', shirt2: '#141418', pants: '#2a2c38', skin: '#f2c9a0', hair: '#7a4a1d', hairStyle: 'mohawk', logo: '', shorts: false },
  { key: 'hoodie_mint', build: 'hoodie', shirt: '#37d39a', shirt2: '#1d6b52', pants: '#4a4f6a', skin: '#8a5632', hair: '#16120f', hairStyle: 'short', logo: '', shorts: false },
  { key: 'tee_white', build: 'tee', shirt: '#f1ede2', shirt2: '#ff4f7a', pants: '#3b3348', skin: '#e3b48a', hair: '#a13a5c', hairStyle: 'bun', logo: 'GVH', shorts: true },
  { key: 'suit_cream', build: 'suit', shirt: '#d7cdb8', shirt2: '#7a2b3a', pants: '#b9ad94', skin: '#f2c9a0', hair: '#2a2a2e', hairStyle: 'long', logo: '', shorts: false },
  { key: 'tee_blue', build: 'tee', shirt: '#3d6bff', shirt2: '#ffffff', pants: '#1c1d24', skin: '#6a3d22', hair: '#16120f', hairStyle: 'bald', logo: 'CITY', shorts: false },
  { key: 'hivis_green', build: 'hivis', shirt: '#b6ff3d', shirt2: '#22252e', pants: '#2d3142', skin: '#d9a173', hair: '#3a2416', hairStyle: 'short', logo: '', shorts: false },
  { key: 'jiu_jacket', build: 'jacket', shirt: '#1e2a4a', shirt2: '#e8e4dc', pants: '#161a28', skin: '#c4885a', hair: '#16120f', hairStyle: 'cap', logo: '', shorts: false, capColor: '#1e2a4a' },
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
