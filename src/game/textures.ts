import { CubeTexture, Scene, Texture } from '@babylonjs/core';
import { makeRng } from './rng';

export type RGB = [number, number, number];

function mk(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  return { c, g };
}

function css(c: RGB, a = 1): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
}

function scale(c: RGB, k: number): RGB {
  return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
}

export function textureFromCanvas(scene: Scene, canvas: HTMLCanvasElement, alpha = false, aniso = 4): Texture {
  const t = new Texture(canvas.toDataURL('image/png'), scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = aniso;
  if (alpha) t.hasAlpha = true;
  return t;
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, rng: ReturnType<typeof makeRng>, count: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const s = 1 + rng.next() * 2.2;
    const v = rng.chance(0.5) ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * rng.next()})`;
    g.fillRect(x, y, s, s);
  }
}

/* ------------------------------------------------------------------ */
/* Facades (windows)                                                   */
/* ------------------------------------------------------------------ */

export interface FacadeStyle {
  key: string;
  wall: RGB;
  glass: RGB;
  lit: RGB[];
  litRatio: number;
  windows: string;
}

export const FACADE_STYLES: FacadeStyle[] = [
  { key: 'teal', wall: [28, 62, 78], glass: [12, 28, 42], lit: [[255, 214, 150], [255, 232, 196], [150, 232, 255]], litRatio: 0.34, windows: 'band' },
  { key: 'coral', wall: [168, 86, 74], glass: [22, 30, 44], lit: [[255, 206, 140], [255, 228, 184]], litRatio: 0.3, windows: 'tall' },
  { key: 'cream', wall: [206, 184, 150], glass: [20, 34, 48], lit: [[255, 214, 150], [255, 240, 205]], litRatio: 0.24, windows: 'tall' },
  { key: 'slate', wall: [44, 46, 58], glass: [14, 22, 34], lit: [[170, 226, 255], [255, 216, 160], [255, 170, 210]], litRatio: 0.36, windows: 'band' },
  { key: 'violet', wall: [56, 42, 88], glass: [16, 22, 40], lit: [[255, 170, 220], [160, 220, 255]], litRatio: 0.33, windows: 'band' },
  { key: 'pink', wall: [122, 52, 82], glass: [20, 26, 44], lit: [[255, 198, 150], [255, 172, 214]], litRatio: 0.32, windows: 'tall' },
];

export interface FacadeTextures {
  diffuse: Texture;
  emissive: Texture;
}

export function createFacadeTextures(scene: Scene, style: FacadeStyle, seed: number): FacadeTextures {
  const S = 512;
  const d = mk(S, S);
  const e = mk(S, S);
  const rng = makeRng(seed);
  // wall
  const grd = d.g.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, css(scale(style.wall, 1.08)));
  grd.addColorStop(1, css(scale(style.wall, 0.86)));
  d.g.fillStyle = grd;
  d.g.fillRect(0, 0, S, S);
  e.g.fillStyle = '#000';
  e.g.fillRect(0, 0, S, S);

  const cells = 4;
  const cw = S / cells;
  const ch = S / cells;
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const x = col * cw;
      const y = row * ch;
      const lit = rng.chance(style.litRatio);
      const litCol = rng.pick(style.lit);
      let wx = x + 12;
      let wy = y + 14;
      let ww = cw - 24;
      let wh = ch - 30;
      if (style.windows === 'band') {
        wx = x + 4;
        ww = cw - 8;
        wy = y + 22;
        wh = ch - 44;
      }
      // recess shadow
      d.g.fillStyle = 'rgba(0,0,0,0.45)';
      d.g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      // glass
      const gg = d.g.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh);
      const glassTop = style.glass.map((v) => Math.min(255, v + (lit ? 40 : 16)));
      gg.addColorStop(0, css(glassTop as RGB));
      gg.addColorStop(1, css(scale(style.glass, 0.8)));
      d.g.fillStyle = gg;
      d.g.fillRect(wx, wy, ww, wh);
      // mullion
      d.g.fillStyle = css(scale(style.wall, 0.55));
      d.g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      d.g.fillStyle = css(scale(style.wall, 1.15));
      d.g.fillRect(x, y + ch - 10, cw, 6);

      if (lit) {
        const k = 0.7 + rng.next() * 0.3;
        const lc = scale(litCol, k);
        // warm light in diffuse
        d.g.fillStyle = css(lc, 0.88);
        d.g.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        d.g.fillStyle = css(scale(style.wall, 0.55));
        d.g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
        // blind / lamp variation
        if (rng.chance(0.35)) {
          d.g.fillStyle = 'rgba(0,0,0,0.25)';
          d.g.fillRect(wx + 2, wy + 2, ww - 4, wh * (0.2 + rng.next() * 0.3));
        }
        e.g.fillStyle = css(lc);
        e.g.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        e.g.fillStyle = 'rgba(0,0,0,0.35)';
        e.g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      } else {
        // faint sky reflection
        d.g.fillStyle = 'rgba(120,170,220,0.10)';
        d.g.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.35);
      }
    }
  }
  noise(d.g, S, S, rng, 900, 0.07);
  return { diffuse: textureFromCanvas(scene, d.c), emissive: textureFromCanvas(scene, e.c) };
}

/* ------------------------------------------------------------------ */
/* Roads                                                               */
/* ------------------------------------------------------------------ */

export interface RoadTextures {
  road: Texture;
  junction: Texture;
  sidewalk: Texture;
  ground: Texture;
}

function asphalt(g: CanvasRenderingContext2D, S: number, rng: ReturnType<typeof makeRng>, base: string) {
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  noise(g, S, S, rng, 2600, 0.10);
  // faint patches
  for (let i = 0; i < 10; i++) {
    g.fillStyle = `rgba(${rng.chance(0.5) ? '255,255,255' : '0,0,0'},${0.02 + rng.next() * 0.03})`;
    g.beginPath();
    g.ellipse(rng.next() * S, rng.next() * S, 20 + rng.next() * 50, 12 + rng.next() * 30, rng.next() * 3, 0, Math.PI * 2);
    g.fill();
  }
}

export function createRoadTextures(scene: Scene): RoadTextures {
  const S = 256;
  const road = mk(S, S);
  const rng = makeRng(77);
  asphalt(road.g, S, rng, '#252932');
  // edge lines
  road.g.fillStyle = 'rgba(235,235,235,0.82)';
  road.g.fillRect(Math.round(S * 0.03), 0, 5, S);
  road.g.fillRect(Math.round(S * 0.97) - 5, 0, 5, S);
  // dashed lane separators
  road.g.fillStyle = 'rgba(240,240,240,0.78)';
  for (const u of [0.27, 0.73]) {
    const x = Math.round(S * u) - 2;
    road.g.fillRect(x, 0, 5, Math.round(S * 0.38));
    road.g.fillRect(x, Math.round(S * 0.56), 5, Math.round(S * 0.38));
  }
  // double yellow centre
  road.g.fillStyle = 'rgba(255,206,84,0.92)';
  road.g.fillRect(Math.round(S * 0.487), 0, 4, S);
  road.g.fillRect(Math.round(S * 0.513) - 4, 0, 4, S);

  const junc = mk(S, S);
  const rng2 = makeRng(78);
  asphalt(junc.g, S, rng2, '#252932');
  // crosswalk stripes along all four edges
  junc.g.fillStyle = 'rgba(240,240,240,0.85)';
  const band = 34;
  for (let i = 0; i < 8; i++) {
    const p = 14 + i * 30;
    junc.g.fillRect(p, 6, 16, band);
    junc.g.fillRect(p, S - band - 6, 16, band);
    junc.g.fillRect(6, p, band, 16);
    junc.g.fillRect(S - band - 6, p, band, 16);
  }

  const side = mk(S, S);
  const rng3 = makeRng(79);
  side.g.fillStyle = '#6a6572';
  side.g.fillRect(0, 0, S, S);
  noise(side.g, S, S, rng3, 2400, 0.10);
  side.g.strokeStyle = 'rgba(30,30,40,0.35)';
  side.g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    side.g.beginPath();
    side.g.moveTo(i * 64, 0);
    side.g.lineTo(i * 64, S);
    side.g.moveTo(0, i * 64);
    side.g.lineTo(S, i * 64);
    side.g.stroke();
  }

  const ground = mk(S, S);
  const rng4 = makeRng(80);
  asphalt(ground.g, S, rng4, '#1d1f27');

  return {
    road: textureFromCanvas(scene, road.c, false, 8),
    junction: textureFromCanvas(scene, junc.c, false, 8),
    sidewalk: textureFromCanvas(scene, side.c, false, 8),
    ground: textureFromCanvas(scene, ground.c, false, 4),
  };
}

/* ------------------------------------------------------------------ */
/* Neon signs                                                          */
/* ------------------------------------------------------------------ */

export function createNeonTexture(scene: Scene, text: string, color: string, vertical: boolean): Texture {
  const len = vertical ? 96 * text.length + 60 : 0;
  const W = vertical ? 128 : 96 * text.length + 80;
  const H = vertical ? len : 148;
  const { c, g } = mk(W, H);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${vertical ? 84 : 92}px "Arial Black", Impact, "Trebuchet MS", sans-serif`;
  const drawChar = (ch: string, x: number, y: number) => {
    g.shadowColor = color;
    g.shadowBlur = 26;
    g.fillStyle = color;
    g.fillText(ch, x, y);
    g.fillText(ch, x, y);
    g.shadowBlur = 10;
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.85;
    g.fillText(ch, x, y);
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  };
  if (vertical) {
    for (let i = 0; i < text.length; i++) drawChar(text[i], W / 2, 56 + i * 96);
  } else {
    drawChar(text, W / 2, H / 2 + 4);
  }
  // tube frame
  g.strokeStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.lineWidth = 5;
  g.strokeRect(8, 8, W - 16, H - 16);
  g.shadowBlur = 0;
  return textureFromCanvas(scene, c, true, 4);
}

/* ------------------------------------------------------------------ */
/* Environment cube (cheap reflections for wet roads and car paint)    */
/* ------------------------------------------------------------------ */

export function createEnvCube(scene: Scene, top: RGB, horizon: RGB, ground: RGB, sun: RGB, sunSide: number): CubeTexture {
  const S = 32;
  const side = (sunBlotch: boolean) => {
    const { c, g } = mk(S, S);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, css(top));
    gr.addColorStop(0.46, css(horizon));
    gr.addColorStop(0.54, css(scale(ground, 1.5 + 0.4)));
    gr.addColorStop(1, css(ground));
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    if (sunBlotch) {
      const rg = g.createRadialGradient(S * sunSide, S * 0.42, 1, S * sunSide, S * 0.42, S * 0.45);
      rg.addColorStop(0, css(sun, 0.95));
      rg.addColorStop(0.35, css(sun, 0.4));
      rg.addColorStop(1, css(sun, 0));
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    }
    return c.toDataURL('image/png');
  };
  const flat = (col: RGB) => {
    const { c, g } = mk(S, S);
    g.fillStyle = css(col);
    g.fillRect(0, 0, S, S);
    return c.toDataURL('image/png');
  };
  const urls = [side(true), flat(top), side(false), side(false), flat(ground), side(false)];
  try {
    const t = CubeTexture.CreateFromImages(urls, scene, false);
    t.name = 'bscEnv';
    return t;
  } catch {
    const t = CubeTexture.CreateFromImages([flat(horizon), flat(top), flat(horizon), flat(horizon), flat(ground), flat(horizon)], scene, false);
    return t;
  }
}
