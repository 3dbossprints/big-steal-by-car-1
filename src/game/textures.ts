import { CubeTexture, Scene, Texture } from './needle';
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

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function dark(c: RGB, a: number): string {
  return `rgba(0,0,0,${a})`;
}

function light(c: RGB, a: number): string {
  return css(scale(c, 1.35), a);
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
    const s = 0.8 + rng.next() * 2.0;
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
  /** 'curtain' = full glass tower, 'band' = ribbon windows in concrete, 'tall' = stone pair, 'grid' = punched windows */
  windows: string;
  /** wall material: glass, brick, concrete, stone, plaster */
  mat?: 'glass' | 'brick' | 'concrete' | 'stone' | 'plaster';
  frame?: RGB;
}

/** Natural, muted city palette: brick, stone, concrete, plaster and blue / teal glass towers. */
export const FACADE_STYLES: FacadeStyle[] = [
  {
    key: 'glass-blue',
    wall: [62, 70, 82],
    glass: [30, 50, 74],
    lit: [[255, 214, 150], [255, 228, 184], [244, 218, 172]],
    litRatio: 0.27,
    windows: 'curtain',
    mat: 'glass',
    frame: [84, 92, 104],
  },
  {
    key: 'brick-red',
    wall: [118, 64, 50],
    glass: [26, 36, 48],
    lit: [[255, 202, 138], [255, 224, 172], [250, 210, 150]],
    litRatio: 0.3,
    windows: 'grid',
    mat: 'brick',
    frame: [44, 40, 40],
  },
  {
    key: 'stone-tan',
    wall: [166, 146, 118],
    glass: [28, 40, 52],
    lit: [[255, 210, 146], [255, 230, 190], [252, 218, 164]],
    litRatio: 0.26,
    windows: 'tall',
    mat: 'stone',
    frame: [52, 50, 48],
  },
  {
    key: 'concrete-slate',
    wall: [104, 108, 114],
    glass: [20, 30, 42],
    lit: [[255, 208, 150], [238, 226, 198], [255, 220, 168]],
    litRatio: 0.3,
    windows: 'band',
    mat: 'concrete',
    frame: [46, 50, 56],
  },
  {
    key: 'glass-teal',
    wall: [74, 90, 92],
    glass: [24, 56, 64],
    lit: [[255, 216, 156], [240, 230, 204], [255, 224, 172]],
    litRatio: 0.22,
    windows: 'curtain',
    mat: 'glass',
    frame: [96, 108, 108],
  },
  {
    key: 'plaster-cream',
    wall: [182, 168, 144],
    glass: [26, 36, 48],
    lit: [[255, 206, 142], [255, 230, 186], [250, 214, 158]],
    litRatio: 0.28,
    windows: 'grid',
    mat: 'plaster',
    frame: [58, 54, 50],
  },
];

export interface FacadeTextures {
  diffuse: Texture;
  emissive: Texture;
}

function facadeBase(g: CanvasRenderingContext2D, S: number, rng: ReturnType<typeof makeRng>, wall: RGB, mat: NonNullable<FacadeStyle['mat']>) {
  if (mat === 'brick') {
    // mortar bed, then staggered bricks with slight per-brick colour variation
    g.fillStyle = css(mix(wall, [168, 158, 144], 0.5));
    g.fillRect(0, 0, S, S);
    const bh = 12;
    const bw = 44;
    for (let r = 0; r * bh < S; r++) {
      const off = r % 2 ? bw / 2 : 0;
      for (let x = -bw; x < S; x += bw) {
        const k = 0.82 + rng.next() * 0.3;
        const warm = rng.next() * 0.22;
        const c = mix(scale(wall, k), [wall[0] + 26, wall[1] + 12, wall[2] + 6], warm);
        g.fillStyle = css(c);
        g.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2);
        if (rng.chance(0.08)) {
          g.fillStyle = dark(c, 0.16);
          g.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2);
        }
      }
    }
    return;
  }
  if (mat === 'stone') {
    const grd = g.createLinearGradient(0, 0, 0, S);
    grd.addColorStop(0, css(scale(wall, 1.05)));
    grd.addColorStop(1, css(scale(wall, 0.92)));
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    // ashlar stone courses
    const ch = 26;
    for (let r = 0; r * ch < S; r++) {
      const off = (r % 2) * 48;
      for (let x = -96 + off; x < S; x += 96) {
        const k = 0.93 + rng.next() * 0.14;
        g.fillStyle = css(scale(wall, k), 0.55);
        g.fillRect(x + 1, r * ch + 1, 94, ch - 2);
      }
      g.fillStyle = dark(wall, 0.24);
      g.fillRect(0, r * ch, S, 1.5);
    }
    for (let c = 0; c < 28; c++) {
      const x = rng.next() * S;
      const y = rng.next() * S;
      const rad = 30 + rng.next() * 90;
      const rg = g.createRadialGradient(x, y, 1, x, y, rad);
      rg.addColorStop(0, rng.chance(0.6) ? dark(wall, 0.10) : light(wall, 0.07));
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    return;
  }
  if (mat === 'plaster') {
    const grd = g.createLinearGradient(0, 0, 0, S);
    grd.addColorStop(0, css(scale(wall, 1.04)));
    grd.addColorStop(0.5, css(scale(wall, 0.97)));
    grd.addColorStop(1, css(scale(wall, 0.9)));
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    for (let c = 0; c < 46; c++) {
      const x = rng.next() * S;
      const y = rng.next() * S;
      const rx = 30 + rng.next() * 110;
      const ry = 20 + rng.next() * 70;
      g.fillStyle = rng.chance(0.5) ? dark(wall, 0.045) : light(wall, 0.05);
      g.beginPath();
      g.ellipse(x, y, rx, ry, rng.next() * 3, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  // concrete / precast panels (also the backing for glass curtain walls)
  const grd = g.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, css(scale(wall, 1.08)));
  grd.addColorStop(1, css(scale(wall, 0.88)));
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  // precast panel seams
  for (let i = 0; i <= 4; i++) {
    const p = i * (S / 4);
    g.fillStyle = dark(wall, 0.32);
    g.fillRect(p - 1, 0, 2.5, S);
    g.fillRect(0, p - 1, S, 2.5);
    g.fillStyle = light(wall, 0.10);
    g.fillRect(p + 2, 0, 1.5, S);
    g.fillRect(0, p + 2, S, 1.5);
  }
  for (let c = 0; c < 34; c++) {
    const x = rng.next() * S;
    const y = rng.next() * S;
    const rad = 30 + rng.next() * 120;
    const rg = g.createRadialGradient(x, y, 1, x, y, rad);
    rg.addColorStop(0, rng.chance(0.65) ? dark(wall, 0.12) : light(wall, 0.07));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // fine vertical rain streaks on concrete
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * S;
    const w = 2 + rng.next() * 7;
    const h = 80 + rng.next() * 320;
    const y = rng.next() * S;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, dark(wall, 0.13));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
  }
}

function drawGlassInterior(g: CanvasRenderingContext2D, eg: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, litCol: RGB, rng: ReturnType<typeof makeRng>, bright: number) {
  const top = scale(litCol, 0.98 * bright);
  const bot = scale(litCol, 0.6 * bright);
  const draw = (ctx: CanvasRenderingContext2D) => {
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, css(top));
    gr.addColorStop(0.55, css(scale(litCol, 0.8 * bright)));
    gr.addColorStop(1, css(bot));
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, w, h);
  };
  draw(g);
  draw(eg);
  // ceiling light strip
  const strip = [x + w * 0.18, y + 4, w * 0.64, Math.max(4, h * 0.07)] as const;
  g.fillStyle = 'rgba(255,246,226,0.85)';
  g.fillRect(strip[0], strip[1], strip[2], strip[3]);
  eg.fillStyle = 'rgba(255,246,226,0.95)';
  eg.fillRect(strip[0], strip[1], strip[2], strip[3]);
  // furniture / lamp silhouette at the bottom
  if (rng.chance(0.55)) {
    const sw = w * (0.2 + rng.next() * 0.3);
    const sx = x + rng.next() * (w - sw);
    const sh = h * (0.18 + rng.next() * 0.22);
    const col = scale(litCol, 0.32);
    g.fillStyle = css(col, 0.72);
    g.fillRect(sx, y + h - sh, sw, sh);
    eg.fillStyle = dark(litCol, 0.7);
    eg.fillRect(sx, y + h - sh, sw, sh);
  }
  // blinds
  if (rng.chance(0.45)) {
    const bh = h * (0.22 + rng.next() * 0.42);
    const c = scale(litCol, 0.86);
    g.fillStyle = css(c, 0.88);
    g.fillRect(x, y, w, bh);
    g.fillStyle = dark(litCol, 0.2);
    for (let yy = y + 5; yy < y + bh; yy += 7) g.fillRect(x, yy, w, 1.5);
    eg.fillStyle = dark(litCol, 0.42);
    eg.fillRect(x, y, w, bh);
  } else if (rng.chance(0.4)) {
    // curtains at the sides
    const cw2 = w * (0.14 + rng.next() * 0.1);
    const c = scale(litCol, 0.78);
    g.fillStyle = css(c, 0.9);
    g.fillRect(x, y, cw2, h);
    g.fillRect(x + w - cw2, y, cw2, h);
    eg.fillStyle = dark(litCol, 0.35);
    eg.fillRect(x, y, cw2, h);
    eg.fillRect(x + w - cw2, y, cw2, h);
  }
}

function drawGlassReflection(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, glass: RGB, rng: ReturnType<typeof makeRng>) {
  const top = mix(glass, [118, 142, 180], 0.52 + rng.next() * 0.16);
  const mid = mix(glass, [64, 84, 112], 0.3);
  const bot = scale(glass, 0.82);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, css(top));
  gr.addColorStop(0.55, css(mid));
  gr.addColorStop(1, css(bot));
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  // diagonal sky sheen
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.055)';
  g.beginPath();
  g.moveTo(x + w * (0.05 + rng.next() * 0.2), y);
  g.lineTo(x + w * (0.45 + rng.next() * 0.2), y);
  g.lineTo(x + w * 0.1, y + h);
  g.lineTo(x - w * 0.25, y + h);
  g.closePath();
  g.fill();
  // faint reflection of a neighbouring building
  g.fillStyle = 'rgba(10,14,22,0.18)';
  g.fillRect(x + w * (0.55 + rng.next() * 0.2), y, w * 0.2, h);
  g.restore();
}

function drawCurtainCell(g: CanvasRenderingContext2D, eg: CanvasRenderingContext2D, x: number, y: number, cw: number, ch: number, style: FacadeStyle, rng: ReturnType<typeof makeRng>) {
  const wall = style.wall;
  const frame = style.frame ?? [84, 92, 104];
  // opaque spandrel panel at the bottom of each floor
  const spH = 50;
  const gr = g.createLinearGradient(0, y + ch - spH, 0, y + ch);
  gr.addColorStop(0, css(scale(wall, 1.22)));
  gr.addColorStop(0.2, css(wall));
  gr.addColorStop(1, css(scale(wall, 0.72)));
  g.fillStyle = gr;
  g.fillRect(x, y + ch - spH, cw, spH);
  g.fillStyle = light(wall, 0.18);
  g.fillRect(x, y + ch - spH, cw, 2);
  // floor slab shadow
  g.fillStyle = dark(wall, 0.5);
  g.fillRect(x, y + ch - 7, cw, 7);
  // glazing
  const gx = x + 5;
  const gy = y + 6;
  const gw = cw - 10;
  const gh = ch - spH - 8;
  for (let p = 0; p < 2; p++) {
    const px = gx + p * (gw / 2) + (p ? 2 : 0);
    const pw = gw / 2 - 2;
    drawGlassReflection(g, px, gy, pw, gh, style.glass, rng);
    if (rng.chance(style.litRatio)) {
      const litCol = rng.pick(style.lit);
      drawGlassInterior(g, eg, px + 1, gy + 1, pw - 2, gh - 2, litCol, rng, 0.86 + rng.next() * 0.2);
    }
  }
  // mullions: vertical at the cell edges and between the two panes
  const mull = (run: (ctx: CanvasRenderingContext2D, a: number, b: number, c: number, d: number) => void) => {
    run(g, x, y, 6, ch);
    run(g, x + cw / 2 - 2, gy, 4, gh);
  };
  g.fillStyle = css(frame);
  mull((ctx, a, b, c, d) => ctx.fillRect(a, b, c, d));
  g.fillStyle = light(frame, 0.35);
  g.fillRect(x, y, 2, ch);
  g.fillStyle = dark(wall, 0.4);
  g.fillRect(x + 6, y, 2, ch);
  // top shadow line of the floor above
  g.fillStyle = dark(wall, 0.35);
  g.fillRect(x, y, cw, 4);
}

function drawFrameGlass(g: CanvasRenderingContext2D, eg: CanvasRenderingContext2D, wx: number, wy: number, ww: number, wh: number, style: FacadeStyle, rng: ReturnType<typeof makeRng>, f: number, litRatio: number) {
  const frame = style.frame ?? [46, 48, 54];
  // recess shadow
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
  // frame
  const fg = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
  fg.addColorStop(0, light(frame, 0.2));
  fg.addColorStop(0.5, css(frame));
  fg.addColorStop(1, css(scale(frame, 0.8)));
  g.fillStyle = fg;
  g.fillRect(wx, wy, ww, wh);
  const gx = wx + f;
  const gy = wy + f;
  const gw = ww - f * 2;
  const gh = wh - f * 2;
  drawGlassReflection(g, gx, gy, gw, gh, style.glass, rng);
  const lit = rng.chance(litRatio);
  if (lit) {
    const litCol = rng.pick(style.lit);
    drawGlassInterior(g, eg, gx, gy, gw, gh, litCol, rng, 0.82 + rng.next() * 0.24);
  }
  // sash bars (double-hung window)
  g.fillStyle = css(frame);
  g.fillRect(wx, wy + wh * 0.52, ww, Math.max(3, f * 0.7));
  g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  g.fillStyle = light(frame, 0.3);
  g.fillRect(wx, wy + wh * 0.52, ww, 1.5);
  // top inner shadow on the glass
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(gx, gy, gw, Math.max(3, gh * 0.06));
  // white-ish inner sash frame highlight
  g.strokeStyle = light(frame, 0.28);
  g.lineWidth = 1.5;
  g.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
  if (lit) {
    // dim the sash silhouette on the emissive map
    eg.fillStyle = dark(style.lit[0], 0.55);
    eg.fillRect(wx, wy + wh * 0.52 - 1, ww, 3);
    eg.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
  }
}

function drawPunchedCell(g: CanvasRenderingContext2D, eg: CanvasRenderingContext2D, x: number, y: number, cw: number, ch: number, style: FacadeStyle, rng: ReturnType<typeof makeRng>) {
  const wall = style.wall;
  const kind = style.windows;
  const trim = mix(wall, [226, 216, 196], 0.62);
  const trimDark = scale(trim, 0.62);
  // floor line / AO at the bottom of each storey
  const ao = g.createLinearGradient(0, y + ch - 26, 0, y + ch);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.26)');
  g.fillStyle = ao;
  g.fillRect(x, y + ch - 26, cw, 26);

  let wx: number;
  let wy: number;
  let ww: number;
  let wh: number;
  if (kind === 'band') {
    wx = x + 16;
    wy = y + 58;
    ww = cw - 20;
    wh = 116;
  } else if (kind === 'tall') {
    wx = x + 58;
    wy = y + 26;
    ww = 140;
    wh = 192;
  } else {
    wx = x + 62;
    wy = y + 44;
    ww = 132;
    wh = 148;
  }

  if (kind === 'band') {
    // ribbon window in a concrete frame: continuous band with piers at the cell edges
    const f = 7;
    // sill band under the ribbon
    g.fillStyle = css(scale(wall, 1.12));
    g.fillRect(x, wy + wh + f, cw, 12);
    g.fillStyle = dark(wall, 0.4);
    g.fillRect(x, wy + wh + f + 12, cw, 4);
    drawFrameGlass(g, eg, wx, wy, ww, wh, style, rng, f, style.litRatio);
    return;
  }

  if (kind === 'tall') {
    // string course at each floor line
    g.fillStyle = css(trim);
    g.fillRect(x, y + ch - 18, cw, 12);
    g.fillStyle = light(trim, 0.5);
    g.fillRect(x, y + ch - 18, cw, 2);
    g.fillStyle = dark(wall, 0.45);
    g.fillRect(x, y + ch - 6, cw, 6);
    // stone surround
    g.fillStyle = css(mix(wall, [236, 226, 206], 0.4));
    g.fillRect(wx - 14, wy - 16, ww + 28, wh + 34);
    g.fillStyle = dark(wall, 0.3);
    g.fillRect(wx - 14, wy - 16, ww + 28, 2);
    drawFrameGlass(g, eg, wx, wy, ww, wh, style, rng, 8, style.litRatio);
    // keystone
    g.fillStyle = css(trim);
    g.fillRect(wx + ww / 2 - 12, wy - 22, 24, 10);
    // small balcony on some floors
    if (rng.chance(0.24)) {
      const by = wy + wh + 4;
      g.fillStyle = css(mix(wall, [210, 204, 192], 0.55));
      g.fillRect(wx - 26, by, ww + 52, 9);
      g.fillStyle = dark(wall, 0.45);
      g.fillRect(wx - 26, by + 9, ww + 52, 5);
      g.strokeStyle = css(scale(wall, 0.3));
      g.lineWidth = 3;
      g.strokeRect(wx - 24, by - 40, ww + 48, 40);
      g.beginPath();
      g.moveTo(wx - 24, by - 20);
      g.lineTo(wx + ww + 24, by - 20);
      g.stroke();
      for (let px = wx - 24; px <= wx + ww + 24; px += 22) {
        g.beginPath();
        g.moveTo(px, by - 40);
        g.lineTo(px, by);
        g.stroke();
      }
    }
    return;
  }

  // 'grid': punched windows in brick / plaster with stone lintel and sill
  g.fillStyle = css(trim);
  g.fillRect(wx - 12, wy - 18, ww + 24, 14);
  g.fillStyle = css(trimDark);
  g.fillRect(wx - 12, wy - 5, ww + 24, 3);
  g.fillStyle = light(trim, 0.4);
  g.fillRect(wx - 12, wy - 18, ww + 24, 2);
  drawFrameGlass(g, eg, wx, wy, ww, wh, style, rng, 7, style.litRatio);
  // sill
  g.fillStyle = light(trim, 0.15);
  g.fillRect(wx - 14, wy + wh + 2, ww + 28, 11);
  g.fillStyle = css(trimDark);
  g.fillRect(wx - 14, wy + wh + 13, ww + 28, 3);
  // rain grime running down from the sill corners
  const gr = g.createLinearGradient(0, wy + wh + 14, 0, wy + wh + 90);
  gr.addColorStop(0, 'rgba(0,0,0,0.26)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(wx - 10, wy + wh + 14, ww + 20, 76);
}

export function createFacadeTextures(scene: Scene, style: FacadeStyle, seed: number): FacadeTextures {
  const S = 1024;
  const d = mk(S, S);
  const e = mk(S, S);
  const rng = makeRng(seed);
  e.g.fillStyle = '#000';
  e.g.fillRect(0, 0, S, S);
  const mat = style.mat ?? 'concrete';
  if (mat === 'glass') {
    d.g.fillStyle = css(style.wall);
    d.g.fillRect(0, 0, S, S);
  } else {
    facadeBase(d.g, S, rng, style.wall, mat);
  }
  const cells = 4;
  const cw = S / cells;
  const ch = S / cells;
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const x = col * cw;
      const y = row * ch;
      if (mat === 'glass') drawCurtainCell(d.g, e.g, x, y, cw, ch, style, rng);
      else drawPunchedCell(d.g, e.g, x, y, cw, ch, style, rng);
    }
  }
  // overall grime and grain
  noise(d.g, S, S, rng, 1500, 0.055);
  return {
    diffuse: textureFromCanvas(scene, d.c, false, 8),
    emissive: textureFromCanvas(scene, e.c, false, 4),
  };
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

function asphalt(g: CanvasRenderingContext2D, S: number, rng: ReturnType<typeof makeRng>, base: RGB) {
  g.fillStyle = css(base);
  g.fillRect(0, 0, S, S);
  // large tonal blotches (older and newer tarmac)
  for (let i = 0; i < 18; i++) {
    const x = rng.next() * S;
    const y = rng.next() * S;
    const rx = 30 + rng.next() * 110;
    const ry = 24 + rng.next() * 90;
    const rg = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
    const c = rng.chance(0.55) ? dark(base, 0.16) : light(base, 0.12);
    rg.addColorStop(0, c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rng.next() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // aggregate speckle
  for (let i = 0; i < 5200; i++) {
    const v = rng.next();
    const c = v > 0.55 ? 190 : 20;
    g.fillStyle = `rgba(${c},${c},${c},${0.04 + rng.next() * 0.09})`;
    g.fillRect(rng.next() * S, rng.next() * S, 1 + rng.next() * 1.6, 1 + rng.next() * 1.6);
  }
  // cracks
  g.strokeStyle = 'rgba(8,8,10,0.55)';
  for (let i = 0; i < 9; i++) {
    let x = rng.next() * S;
    let y = rng.next() * S;
    g.lineWidth = 0.8 + rng.next() * 1.2;
    g.beginPath();
    g.moveTo(x, y);
    const steps = 6 + Math.floor(rng.next() * 8);
    for (let k = 0; k < steps; k++) {
      x += (rng.next() - 0.5) * 34;
      y += (rng.next() - 0.5) * 34;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // oil drip stains
  for (let i = 0; i < 7; i++) {
    const x = rng.next() * S;
    const y = rng.next() * S;
    const r = 6 + rng.next() * 18;
    const rg = g.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0, 'rgba(4,4,6,0.42)');
    rg.addColorStop(0.6, 'rgba(4,4,6,0.2)');
    rg.addColorStop(1, 'rgba(4,4,6,0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function manhole(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(x + 2, y + 3, r + 3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3b3d42';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#17181b';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(120,124,132,0.55)';
  g.lineWidth = 1.5;
  for (let i = 1; i < 3; i++) {
    g.beginPath();
    g.arc(x, y, (r * i) / 3, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(x - r * 0.8, y);
  g.lineTo(x + r * 0.8, y);
  g.moveTo(x, y - r * 0.8);
  g.lineTo(x, y + r * 0.8);
  g.stroke();
}

function wearMark(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: RGB, rng: ReturnType<typeof makeRng>) {
  // scuff the paint with small patches of asphalt colour
  const n = Math.max(1, Math.floor((w * h) / 220));
  for (let i = 0; i < n; i++) {
    g.fillStyle = css(base, 0.35 + rng.next() * 0.4);
    g.fillRect(x + rng.next() * Math.max(1, w), y + rng.next() * Math.max(1, h), 1 + rng.next() * 4, 1 + rng.next() * 3);
  }
}

function tyreBands(g: CanvasRenderingContext2D, S: number, centres: number[], width: number) {
  for (const c of centres) {
    for (const d of [-width * 0.55, width * 0.55]) {
      const x = c * S + d;
      const gr = g.createLinearGradient(x - width * 0.5, 0, x + width * 0.5, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.25)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - width * 0.5, 0, width, S);
    }
  }
}

export function createRoadTextures(scene: Scene): RoadTextures {
  const S = 512;
  const BASE: RGB = [56, 58, 64];
  const rng = makeRng(77);
  const road = mk(S, S);
  asphalt(road.g, S, rng, BASE);
  // worn wheel tracks in each of the four lanes
  tyreBands(road.g, S, [0.15, 0.38, 0.62, 0.85], 34);
  // tar seam repairs
  road.g.fillStyle = 'rgba(18,18,22,0.5)';
  road.g.fillRect(0, Math.round(S * 0.62), S, 3);
  road.g.fillRect(0, Math.round(S * 0.63), S, 1);
  manhole(road.g, Math.round(S * 0.6), Math.round(S * 0.3), 17);
  // white edge lines
  road.g.fillStyle = 'rgba(224,224,216,0.8)';
  road.g.fillRect(Math.round(S * 0.035), 0, 6, S);
  road.g.fillRect(Math.round(S * 0.965) - 6, 0, 6, S);
  wearMark(road.g, Math.round(S * 0.035), 0, 6, S, BASE, rng);
  wearMark(road.g, Math.round(S * 0.965) - 6, 0, 6, S, BASE, rng);
  // dashed lane separators (two dashes per 16 m tile)
  for (const u of [0.27, 0.73]) {
    const x = Math.round(S * u) - 3;
    road.g.fillStyle = 'rgba(228,228,220,0.84)';
    road.g.fillRect(x, Math.round(S * 0.04), 6, Math.round(S * 0.27));
    road.g.fillRect(x, Math.round(S * 0.54), 6, Math.round(S * 0.27));
    wearMark(road.g, x, Math.round(S * 0.04), 6, Math.round(S * 0.27), BASE, rng);
    wearMark(road.g, x, Math.round(S * 0.54), 6, Math.round(S * 0.27), BASE, rng);
  }
  // double yellow centre line
  road.g.fillStyle = 'rgba(236,178,48,0.95)';
  road.g.fillRect(Math.round(S * 0.487), 0, 5, S);
  road.g.fillRect(Math.round(S * 0.513) - 5, 0, 5, S);
  wearMark(road.g, Math.round(S * 0.487), 0, 5, S, BASE, rng);
  wearMark(road.g, Math.round(S * 0.513) - 5, 0, 5, S, BASE, rng);

  // ---- junction: crosswalks on all four approaches ----
  const junc = mk(S, S);
  const rng2 = makeRng(78);
  asphalt(junc.g, S, rng2, BASE);
  tyreBands(junc.g, S, [0.15, 0.38, 0.62, 0.85], 34);
  const band = 58; // depth of the zebra bars
  const stripeW = 24;
  const gap = 34;
  for (let i = 0; i < 8; i++) {
    const p = Math.round(26 + i * (stripeW + gap));
    junc.g.fillStyle = 'rgba(228,228,220,0.86)';
    // top and bottom crossings (stripes run along Z)
    junc.g.fillRect(p, 14, stripeW, band);
    junc.g.fillRect(p, S - band - 14, stripeW, band);
    // left and right crossings (stripes run along X)
    junc.g.fillRect(14, p, band, stripeW);
    junc.g.fillRect(S - band - 14, p, band, stripeW);
  }
  // stop bars just outside each zebra
  junc.g.fillStyle = 'rgba(224,224,216,0.82)';
  junc.g.fillRect(0, 84, S / 2, 9);
  junc.g.fillRect(S / 2, S - 93, S / 2, 9);
  junc.g.fillRect(84, S / 2, 9, S / 2);
  junc.g.fillRect(S - 93, 0, 9, S / 2);
  // scuff the paint
  for (let i = 0; i < 1600; i++) {
    junc.g.fillStyle = css(BASE, 0.25 + rng2.next() * 0.4);
    junc.g.fillRect(rng2.next() * S, rng2.next() * S, 1 + rng2.next() * 4, 1 + rng2.next() * 3);
  }
  manhole(junc.g, Math.round(S * 0.36), Math.round(S * 0.4), 16);

  // ---- sidewalk: concrete paving slabs ----
  const side = mk(S, S);
  const rng3 = makeRng(79);
  const SB: RGB = [148, 146, 141];
  side.g.fillStyle = css(SB);
  side.g.fillRect(0, 0, S, S);
  const slab = S / 2;
  for (let a = 0; a < 2; a++) {
    for (let b = 0; b < 2; b++) {
      const x = a * slab;
      const y = b * slab;
      const k = 0.93 + rng3.next() * 0.12;
      const gr = side.g.createLinearGradient(x, y, x + slab, y + slab);
      gr.addColorStop(0, css(scale(SB, k * 1.03)));
      gr.addColorStop(1, css(scale(SB, k * 0.92)));
      side.g.fillStyle = gr;
      side.g.fillRect(x + 2, y + 2, slab - 4, slab - 4);
      // speckle and stains per slab
      for (let i = 0; i < 110; i++) {
        const v = rng3.chance(0.5) ? 255 : 20;
        side.g.fillStyle = `rgba(${v},${v},${v},${0.04 + rng3.next() * 0.07})`;
        side.g.fillRect(x + rng3.next() * slab, y + rng3.next() * slab, 1 + rng3.next() * 2, 1 + rng3.next() * 2);
      }
      for (let i = 0; i < 3; i++) {
        const cx = x + rng3.next() * slab;
        const cy = y + rng3.next() * slab;
        const rad = 14 + rng3.next() * 44;
        const rg = side.g.createRadialGradient(cx, cy, 1, cx, cy, rad);
        rg.addColorStop(0, 'rgba(40,36,30,0.12)');
        rg.addColorStop(1, 'rgba(40,36,30,0)');
        side.g.fillStyle = rg;
        side.g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      // hairline crack on some slabs
      if (rng3.chance(0.5)) {
        side.g.strokeStyle = 'rgba(30,28,26,0.4)';
        side.g.lineWidth = 1.2;
        let cx = x + rng3.next() * slab;
        let cy = y + 4;
        side.g.beginPath();
        side.g.moveTo(cx, cy);
        for (let k2 = 0; k2 < 5; k2++) {
          cx += (rng3.next() - 0.5) * 30;
          cy += slab / 5;
          side.g.lineTo(cx, cy);
        }
        side.g.stroke();
      }
      // chipped corner
      if (rng3.chance(0.35)) {
        const cxp = rng3.chance(0.5) ? x + 2 : x + slab - 2;
        const cyp = rng3.chance(0.5) ? y + 2 : y + slab - 2;
        side.g.fillStyle = 'rgba(60,56,52,0.5)';
        side.g.beginPath();
        side.g.arc(cxp, cyp, 5 + rng3.next() * 6, 0, Math.PI * 2);
        side.g.fill();
      }
    }
  }
  // joints
  side.g.fillStyle = 'rgba(42,40,38,0.62)';
  side.g.fillRect(0, 0, S, 3);
  side.g.fillRect(0, S / 2 - 1, S, 3);
  side.g.fillRect(0, 0, 3, S);
  side.g.fillRect(S / 2 - 1, 0, 3, S);
  side.g.fillStyle = 'rgba(255,255,255,0.10)';
  side.g.fillRect(0, 3, S, 1);
  side.g.fillRect(S / 2 + 2, 0, 1, S);
  noise(side.g, S, S, rng3, 2400, 0.07);

  // ---- general ground (parking bays, back lots) ----
  const ground = mk(S, S);
  const rng4 = makeRng(80);
  asphalt(ground.g, S, rng4, [46, 48, 54]);
  // faint parking bay corner marks
  ground.g.strokeStyle = 'rgba(220,220,210,0.25)';
  ground.g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ground.g.strokeRect(i * 128 + 40, 40, 48, 48);
  }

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

/** Opaque shop-sign board texture: dark backing, bright border and big readable letters. */
export function createShopSignTexture(scene: Scene, text: string, color: string): Texture {
  const W = 64 * text.length + 160;
  const H = 176;
  const { c, g } = mk(W, H);
  g.fillStyle = '#12101a';
  g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#221d33');
  gr.addColorStop(0.5, '#14111f');
  gr.addColorStop(1, '#0c0a13');
  g.fillStyle = gr;
  g.fillRect(10, 10, W - 20, H - 20);
  g.strokeStyle = color;
  g.lineWidth = 10;
  g.shadowColor = color;
  g.shadowBlur = 16;
  g.strokeRect(10, 10, W - 20, H - 20);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${Math.min(118, Math.floor((W - 60) / (text.length * 0.82)))}px "Arial Black", Impact, "Trebuchet MS", sans-serif`;
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 22;
  g.fillText(text, W / 2, H / 2 + 6);
  g.fillText(text, W / 2, H / 2 + 6);
  g.shadowBlur = 0;
  g.fillStyle = '#ffffff';
  g.globalAlpha = 0.7;
  g.fillText(text, W / 2, H / 2 + 6);
  g.globalAlpha = 1;
  return textureFromCanvas(scene, c, false, 4);
}

/* ------------------------------------------------------------------ */
/* Environment cube (cheap reflections for wet roads and car paint)    */
/* ------------------------------------------------------------------ */

export function createEnvCube(scene: Scene, top: RGB, horizon: RGB, ground: RGB, sun: RGB, sunSide: number): CubeTexture {
  const S = 64;
  const side = (sunBlotch: boolean) => {
    const { c, g } = mk(S, S);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, css(top));
    gr.addColorStop(0.34, css(mix(top, horizon, 0.45)));
    gr.addColorStop(0.46, css(horizon));
    gr.addColorStop(0.54, css(scale(mix(horizon, ground, 0.5), 1.2)));
    gr.addColorStop(0.7, css(ground));
    gr.addColorStop(1, css(scale(ground, 0.6)));
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    // soft cloud bands for more lively reflections
    for (let i = 0; i < 5; i++) {
      const y = S * (0.12 + i * 0.055);
      const rg = g.createRadialGradient(S * (0.2 + i * 0.17), y, 1, S * (0.2 + i * 0.17), y, S * 0.3);
      rg.addColorStop(0, 'rgba(255,255,255,0.10)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S * 0.5);
    }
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

/* ------------------------------------------------------------------ */
/* Weather + street sign helpers (puddles, lamp pools, splashes, signs) */
/* ------------------------------------------------------------------ */

/** Soft irregular puddle: light grey fill, alpha blob shape. Tinted by the material colour. */
export function createPuddleTexture(scene: Scene): Texture {
  const S = 256;
  const { c, g } = mk(S, S);
  const rng = makeRng(60606);
  g.clearRect(0, 0, S, S);
  const blob = (x: number, y: number, rx: number, ry: number, rot: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx);
    rg.addColorStop(0, 'rgba(225,232,240,0.95)');
    rg.addColorStop(0.62, 'rgba(215,224,236,0.82)');
    rg.addColorStop(0.88, 'rgba(205,216,230,0.35)');
    rg.addColorStop(1, 'rgba(200,212,228,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  blob(S / 2, S / 2, S * 0.44, S * 0.34, 0.2);
  for (let i = 0; i < 9; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = rng.next() * S * 0.24;
    blob(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r * 0.75, S * (0.1 + rng.next() * 0.13), S * (0.08 + rng.next() * 0.1), rng.next() * 3);
  }
  // darker wet rim so the edge reads against the road
  g.globalCompositeOperation = 'source-atop';
  const rim = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.5);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, 'rgba(20,26,36,0.45)');
  g.fillStyle = rim;
  g.fillRect(0, 0, S, S);
  return textureFromCanvas(scene, c, true, 4);
}

/** Warm radial pool of lamp light for additive ground discs. */
export function createLampPoolTexture(scene: Scene): Texture {
  const S = 128;
  const { c, g } = mk(S, S);
  g.clearRect(0, 0, S, S);
  const rg = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,236,196,0.95)');
  rg.addColorStop(0.22, 'rgba(255,214,150,0.62)');
  rg.addColorStop(0.55, 'rgba(255,178,104,0.24)');
  rg.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  return textureFromCanvas(scene, c, true, 2);
}

/** Small ring for rain splashes. */
export function createSplashTexture(scene: Scene): Texture {
  const S = 64;
  const { c, g } = mk(S, S);
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(220,232,248,0.95)';
  g.lineWidth = 4;
  g.shadowColor = 'rgba(200,220,255,0.8)';
  g.shadowBlur = 6;
  g.beginPath();
  g.ellipse(S / 2, S / 2, S * 0.3, S * 0.2, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(230,240,255,0.75)';
  g.beginPath();
  g.arc(S / 2, S / 2 - S * 0.06, S * 0.08, 0, Math.PI * 2);
  g.fill();
  return textureFromCanvas(scene, c, true, 2);
}

export interface SignTextures {
  stop: Texture;
  oneway: Texture;
  streets: Texture[];
}

/** Street signs: stop octagon, one-way arrow, and green street name plates. */
export function createSignTextures(scene: Scene): SignTextures {
  const stop = (() => {
    const S = 128;
    const { c, g } = mk(S, S);
    g.clearRect(0, 0, S, S);
    const oct = (r: number) => {
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        const x = S / 2 + Math.cos(a) * r;
        const y = S / 2 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    };
    oct(S * 0.49);
    g.fillStyle = '#f2f3f5';
    g.fill();
    oct(S * 0.45);
    g.fillStyle = '#c41d24';
    g.fill();
    g.fillStyle = '#f7f7f7';
    g.font = '900 40px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('STOP', S / 2, S / 2 + 2);
    return textureFromCanvas(scene, c, true, 4);
  })();
  const oneway = (() => {
    const W = 192;
    const H = 64;
    const { c, g } = mk(W, H);
    g.fillStyle = '#14161a';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f0f0f0';
    g.lineWidth = 4;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = '#f4f4f4';
    g.beginPath();
    g.moveTo(18, H / 2);
    g.lineTo(48, 16);
    g.lineTo(48, 26);
    g.lineTo(96, 26);
    g.lineTo(96, 38);
    g.lineTo(48, 38);
    g.lineTo(48, 48);
    g.closePath();
    g.fill();
    g.font = '900 26px "Arial Black", Impact, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('ONE WAY', 102, H / 2 + 2);
    return textureFromCanvas(scene, c, false, 4);
  })();
  const names = ['SUNSET AVE', 'NEON ST', 'PALM BLVD', 'HARBOR RD', 'CORAL DR', 'MARINA WAY'];
  const streets = names.map((name, i) => {
    const W = 256;
    const H = 64;
    const { c, g } = mk(W, H);
    g.fillStyle = '#0f5a3c';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#eef2ee';
    g.lineWidth = 4;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = '#f4f7f4';
    g.font = `800 ${name.length > 10 ? 26 : 30}px "Arial Black", Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, W / 2, H / 2 + 2);
    void i;
    return textureFromCanvas(scene, c, false, 4);
  });
  return { stop, oneway, streets };
}

/* Shopfront glazing texture: dark frames and mullions around glass panes.       */
/* Lit version shows warm interior glow with shelf silhouettes; dark is cool.    */
export function createShopfrontTexture(scene: Scene, lit: boolean): Texture {
  const mkTex = () => {
    const W = 512;
    const H = 128;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    // frame
    g.fillStyle = lit ? '#1d1a17' : '#14171c';
    g.fillRect(0, 0, W, H);
    const panes = 4;
    const pad = 9;
    const pw = (W - pad * (panes + 1)) / panes;
    for (let i = 0; i < panes; i++) {
      const x = pad + i * (pw + pad);
      const y = pad + 8;
      const ph = H - pad * 2 - 12;
      const gr = g.createLinearGradient(0, y, 0, y + ph);
      if (lit) {
        gr.addColorStop(0, '#ffe3ae');
        gr.addColorStop(0.35, '#f2c27c');
        gr.addColorStop(0.7, '#b87a3c');
        gr.addColorStop(1, '#5a3a1e');
      } else {
        gr.addColorStop(0, '#4a5c74');
        gr.addColorStop(0.4, '#26364c');
        gr.addColorStop(1, '#111a26');
      }
      g.fillStyle = gr;
      g.fillRect(x, y, pw, ph);
      // shelf / interior silhouettes
      g.fillStyle = lit ? 'rgba(70,40,18,0.55)' : 'rgba(5,10,18,0.5)';
      for (let s = 0; s < 3; s++) {
        const sy = y + ph * (0.35 + s * 0.2);
        g.fillRect(x + 4, sy, pw - 8, 4);
        for (let k = 0; k < 5; k++) {
          if ((i * 7 + s * 3 + k * 5) % 3 === 0) continue;
          const bw = 6 + ((i + k + s) % 4) * 3;
          g.fillRect(x + 6 + k * ((pw - 12) / 5), sy - 9 - ((k + s) % 2) * 4, bw, 9 + ((k + s) % 2) * 4);
        }
      }
      // sky/neon reflection streak across the glass
      g.save();
      g.beginPath();
      g.rect(x, y, pw, ph);
      g.clip();
      const rgr = g.createLinearGradient(x, y, x + pw, y + ph);
      rgr.addColorStop(0, 'rgba(255,255,255,0.22)');
      rgr.addColorStop(0.35, 'rgba(255,255,255,0.02)');
      rgr.addColorStop(0.7, 'rgba(255,255,255,0.10)');
      rgr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rgr;
      g.fillRect(x, y, pw, ph);
      g.restore();
      // door on the second pane: taller dark frame
      if (i === 1) {
        g.fillStyle = lit ? '#221c16' : '#161a20';
        g.fillRect(x + pw * 0.18, y + ph * 0.12, pw * 0.64, ph * 0.88);
        g.fillStyle = lit ? '#ffd89a' : '#33465e';
        g.fillRect(x + pw * 0.24, y + ph * 0.18, pw * 0.52, ph * 0.72);
      }
    }
    return textureFromCanvas(scene, c, false, 4);
  };
  const tex = mkTex();
  tex.wrapU = 0;
  tex.wrapV = 0;
  return tex;
}
