/* Pass 8 London surface textures: fine-grained tarmac with UK markings, detailed building
 * facades (brick, London stock, stucco, Portland stone, glass curtain wall, modern panels) with
 * deep reveals, painted frames, glazing bars, curtains and weathering, and shopfront bands with
 * fascia signs, lit display windows and doors. All drawn on canvases at load time. */
import type { Texture } from './needle';
import { textureFromCanvas } from './textures';
import { makeRng } from './rng';

export type FacadeStyle = 'brick' | 'stock' | 'stucco' | 'stone' | 'glass' | 'modern';

function canvasTex(scene: any, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  return textureFromCanvas(scene, c, false, 8);
}

export function roadTexture(scene: any, kind: 'street' | 'aroad' | 'motorway'): Texture {
  return canvasTex(scene, 256, 512, (g, w, h) => {
    const base = kind === 'motorway' ? '#3a3d43' : kind === 'aroad' ? '#3e4147' : '#42454b';
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = makeRng(kind === 'street' ? 71 : kind === 'aroad' ? 72 : 73);
    // faint long tar seams running with the traffic
    for (let i = 0; i < 5; i++) {
      const x = 20 + r.next() * (w - 40);
      g.fillStyle = 'rgba(24,26,30,0.16)';
      g.fillRect(x, 0, 1.3 + r.next() * 1.4, h);
    }
    // worn wheel tracks (slightly lighter, polished tarmac)
    const tracks = kind === 'street' ? [0.3, 0.7] : [0.22, 0.4, 0.6, 0.78];
    for (const u of tracks) {
      const grd = g.createLinearGradient(u * w - 18, 0, u * w + 18, 0);
      grd.addColorStop(0, 'rgba(150,156,166,0)');
      grd.addColorStop(0.5, 'rgba(150,156,166,0.085)');
      grd.addColorStop(1, 'rgba(150,156,166,0)');
      g.fillStyle = grd;
      g.fillRect(u * w - 18, 0, 36, h);
    }
    // fine aggregate grain
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r.chance(0.5) ? 'rgba(190,196,206,0.07)' : 'rgba(14,16,20,0.11)';
      g.fillRect(r.next() * w, r.next() * h, 1 + r.next() * 1.6, 1 + r.next() * 1.6);
    }
    // a few hairline cracks
    g.strokeStyle = 'rgba(18,20,24,0.28)';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      let x = r.next() * w, y = r.next() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r.next() - 0.5) * 26;
        y += 8 + r.next() * 22;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const yellow = 'rgba(206,170,62,0.68)';
    const white = 'rgba(236,236,230,0.84)';
    if (kind === 'motorway') {
      g.fillStyle = yellow;
      for (const x of [0.03, 1 - 0.03]) g.fillRect(x * w - 2, 0, 4, h);
      g.fillStyle = white;
      g.fillRect(0.115 * w - 2.2, 0, 4.4, h);
      g.fillRect(0.885 * w - 2.2, 0, 4.4, h);
      for (const u of [0.37, 0.63]) for (let y = 0; y < h; y += 128) g.fillRect(u * w - 2.6, y, 5.2, 62);
    } else if (kind === 'aroad') {
      // single yellow line at each kerb, white edge lines, dashed white centre line
      g.fillStyle = yellow;
      for (const x of [0.03, 1 - 0.03]) g.fillRect(x * w - 1.8, 0, 3.6, h);
      g.fillStyle = white;
      g.fillRect(0.14 * w - 1.8, 0, 3.6, h);
      g.fillRect(0.86 * w - 1.8, 0, 3.6, h);
      for (let y = 0; y < h; y += 170) g.fillRect(w / 2 - 2.8, y, 5.6, 82);
    } else {
      // residential street: ONE thin yellow line at each kerb (pass 11: calm markings, no junction
      // yellow-line thicket), a faint centre dash, and gutter shading at both kerbs
      g.fillStyle = 'rgba(196,162,60,0.62)';
      for (const x of [0.042, 1 - 0.042]) g.fillRect(x * w - 1.3, 0, 2.6, h);
      g.fillStyle = 'rgba(236,236,230,0.26)';
      for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 1.6, y + 84, 3.2, 40);
      // gutter shading at both kerbs
      const gut = g.createLinearGradient(0, 0, 14, 0);
      gut.addColorStop(0, 'rgba(12,14,16,0.4)');
      gut.addColorStop(1, 'rgba(12,14,16,0)');
      g.fillStyle = gut;
      g.fillRect(0, 0, 14, h);
      g.save();
      g.translate(w, 0);
      g.scale(-1, 1);
      g.fillRect(0, 0, 14, h);
      g.restore();
    }
  });
}

/** Pass 11: tiling urban ground (warm London paving / setts with joints and grit). 256 px tile. */
export function groundTexture(scene: any): Texture {
  return canvasTex(scene, 256, 256, (g, w, h) => {
    // seamless 32 px setts: tone is picked per tile from a seeded table
    const r = makeRng(4041);
    g.fillStyle = '#8a8172';
    g.fillRect(0, 0, w, h);
    const T = 32;
    for (let ty = 0; ty < h / T; ty++) {
      for (let tx = 0; tx < w / T; tx++) {
        const t = r.next();
        g.fillStyle = t < 0.5 ? `rgba(255,246,226,${0.03 + t * 0.07})` : `rgba(30,26,20,${0.04 + (t - 0.5) * 0.1})`;
        g.fillRect(tx * T + 1, ty * T + 1, T - 2, T - 2);
        // every few setts a warmer / cooler stone
        if (r.chance(0.18)) {
          g.fillStyle = r.chance(0.5) ? 'rgba(150,124,96,0.16)' : 'rgba(96,104,114,0.14)';
          g.fillRect(tx * T + 1, ty * T + 1, T - 2, T - 2);
        }
      }
    }
    // joints on the 32 px grid (tile is 256 px, so the pattern wraps seamlessly)
    g.fillStyle = 'rgba(34,30,25,0.30)';
    for (let y = 0; y < h; y += T) g.fillRect(0, y, w, 1.4);
    for (let x = 0; x < w; x += T) g.fillRect(x, 0, 1.3, h);
    // fine grain + a few darker worn patches
    for (let i = 0; i < 900; i++) {
      g.fillStyle = r.chance(0.5) ? 'rgba(255,248,232,0.06)' : 'rgba(22,20,16,0.08)';
      g.fillRect(r.next() * w, r.next() * h, 1 + r.next() * 2, 1 + r.next() * 2);
    }
    for (let i = 0; i < 8; i++) {
      const px = r.next() * w, py = r.next() * h, rad = 14 + r.next() * 26;
      const pg = g.createRadialGradient(px, py, 0, px, py, rad);
      pg.addColorStop(0, 'rgba(30,26,20,0.12)');
      pg.addColorStop(1, 'rgba(30,26,20,0)');
      g.fillStyle = pg;
      g.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
  });
}

export function facadeTexture(scene: any, kind: FacadeStyle, hi = false): Texture {
  // high quality draws the same 256-unit layout onto a 512 px canvas (sharper windows and brickwork)
  const k = hi ? 2 : 1;
  return canvasTex(scene, 256 * k, 256 * k, (g) => {
    g.scale(k, k);
    drawFacade(g, 256, 256, kind);
  });
}

function drawFacade(g: CanvasRenderingContext2D, w: number, h: number, kind: FacadeStyle): void {
  {
    let seed = (Math.abs(kind.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 9973) + 3;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const speck = (n: number, light: string, dark: string, a: number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = rnd() < 0.5 ? light.replace('A', String(a * (0.4 + rnd() * 0.6))) : dark.replace('A', String(a * (0.4 + rnd() * 0.6)));
        g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 1 + rnd() * 2.5);
      }
    };
    /** One detailed sash / casement window. x,y = opening top-left, ww,hh opening size. */
    const sash = (x: number, y: number, ww: number, hh: number, frame: string, surround: string, bars: 'sash' | 'casement' | 'grid' | 'none', litChance = 0.08) => {
      g.fillStyle = surround;
      g.fillRect(x - 6, y - 8, ww + 12, hh + 15);
      g.fillStyle = 'rgba(30,26,20,0.30)';
      g.fillRect(x - 2, y - 3, ww + 4, hh + 5);
      const lit = rnd() < litChance;
      const gr = g.createLinearGradient(0, y, 0, y + hh);
      if (lit) {
        gr.addColorStop(0, '#ffe3a6');
        gr.addColorStop(1, '#c9974f');
      } else {
        const t = rnd();
        gr.addColorStop(0, `rgb(${64 + t * 34},${92 + t * 38},${118 + t * 38})`);
        gr.addColorStop(0.55, `rgb(${34 + t * 26},${54 + t * 28},${74 + t * 30})`);
        gr.addColorStop(1, `rgb(${18 + t * 14},${28 + t * 16},${40 + t * 20})`);
      }
      g.fillStyle = gr;
      g.fillRect(x, y, ww, hh);
      g.save();
      g.beginPath();
      g.rect(x, y, ww, hh);
      g.clip();
      g.fillStyle = 'rgba(196,224,248,0.24)';
      g.beginPath();
      g.moveTo(x + 2, y + hh * 0.62);
      g.lineTo(x + ww * 0.58, y + 2);
      g.lineTo(x + ww * 0.82, y + 2);
      g.lineTo(x + 2, y + hh * 0.9);
      g.closePath();
      g.fill();
      // curtains / blinds peeking from the top and sides
      if (!lit && rnd() < 0.55) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '236,228,210' : '196,204,214'},0.55)`;
        const drop = hh * (0.18 + rnd() * 0.28);
        g.fillRect(x, y, ww, drop);
        g.fillStyle = 'rgba(20,24,30,0.22)';
        for (let yy = y + 4; yy < y + drop; yy += 5) g.fillRect(x, yy, ww, 1);
      } else if (!lit && rnd() < 0.35) {
        g.fillStyle = 'rgba(226,214,190,0.5)';
        g.fillRect(x, y, ww * 0.22, hh);
        g.fillRect(x + ww * 0.78, y, ww * 0.22, hh);
      }
      g.restore();
      // frame and glazing bars
      g.fillStyle = frame;
      const t = 3;
      g.fillRect(x, y, ww, t);
      g.fillRect(x, y + hh - t, ww, t);
      g.fillRect(x, y, t, hh);
      g.fillRect(x + ww - t, y, t, hh);
      if (bars === 'sash') {
        g.fillRect(x + ww / 2 - 1.5, y, 3, hh);
        g.fillRect(x, y + hh * 0.5 - 2, ww, 4);
        g.fillRect(x, y + hh * 0.24, ww, 1.6);
        g.fillRect(x, y + hh * 0.76, ww, 1.6);
      } else if (bars === 'casement') {
        g.fillRect(x + ww / 2 - 1.5, y, 3, hh);
        g.fillRect(x + ww * 0.25 - 0.8, y, 1.6, hh);
        g.fillRect(x + ww * 0.75 - 0.8, y, 1.6, hh);
      } else if (bars === 'grid') {
        for (let i = 1; i < 3; i++) g.fillRect(x + (ww * i) / 3 - 1, y, 2, hh);
        for (let j = 1; j < 4; j++) g.fillRect(x, y + (hh * j) / 4 - 1, ww, 2);
      }
      // sill and painted lintel
      g.fillStyle = 'rgba(255,250,238,0.35)';
      g.fillRect(x - 8, y + hh + 6, ww + 16, 3);
      g.fillStyle = 'rgba(26,22,18,0.38)';
      g.fillRect(x - 8, y + hh + 9, ww + 16, 2.5);
    };
    const storeyCornice = (y: number, c1: string, c2: string) => {
      g.fillStyle = c1;
      g.fillRect(0, y, w, 5);
      g.fillStyle = c2;
      g.fillRect(0, y + 5, w, 2.5);
    };
    const stain = (n: number) => {
      for (let i = 0; i < n; i++) {
        const x = rnd() * w, len = 30 + rnd() * 120;
        const gr = g.createLinearGradient(0, 0, 0, len);
        gr.addColorStop(0, 'rgba(26,22,16,0.20)');
        gr.addColorStop(1, 'rgba(26,22,16,0)');
        g.fillStyle = gr;
        g.fillRect(x, 0, 2 + rnd() * 9, len);
      }
    };

    if (kind === 'brick' || kind === 'stock') {
      const stockY = kind === 'stock';
      const grd = g.createLinearGradient(0, 0, 0, h);
      if (stockY) {
        grd.addColorStop(0, '#b39a70');
        grd.addColorStop(1, '#9a825d');
      } else {
        grd.addColorStop(0, '#8f5440');
        grd.addColorStop(1, '#7a4534');
      }
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      // brick courses: 8 px high, 20 px long, staggered
      for (let y = 0; y < h; y += 8) {
        g.fillStyle = stockY ? 'rgba(214,200,170,0.32)' : 'rgba(216,190,168,0.26)';
        g.fillRect(0, y, w, 1.2);
        const off = ((y / 8) % 2) * 10;
        for (let x = off; x < w; x += 20) {
          g.fillStyle = stockY ? 'rgba(90,74,48,0.24)' : 'rgba(46,24,16,0.28)';
          g.fillRect(x, y, 1.2, 8);
          if (rnd() < 0.22) {
            g.fillStyle = stockY ? (rnd() < 0.5 ? 'rgba(126,92,58,0.26)' : 'rgba(206,178,120,0.22)') : (rnd() < 0.5 ? 'rgba(52,26,20,0.26)' : 'rgba(196,116,88,0.2)');
            g.fillRect(x + 1.4, y + 1.2, 18, 6.4);
          }
        }
      }
      speck(70, 'rgba(255,236,208,A)', 'rgba(30,18,12,A)', 0.08);
      stain(stockY ? 3 : 5);
      const surround = stockY ? '#efe6d4' : '#e9dfcc';
      const frame = stockY ? '#f6f1e6' : '#f1ece0';
      for (const sy of [18, 146]) {
        for (const bx of [18, 146]) sash(bx, sy, 64, 86, frame, surround, 'sash', stockY ? 0.06 : 0.05);
        g.fillStyle = stockY ? 'rgba(232,222,202,0.75)' : 'rgba(226,214,192,0.7)';
        g.fillRect(0, sy - 12, w, 4);
        g.fillStyle = 'rgba(40,26,18,0.28)';
        g.fillRect(0, sy - 8, w, 2);
      }
      g.fillStyle = stockY ? 'rgba(226,216,196,0.6)' : 'rgba(218,204,182,0.55)';
      g.fillRect(0, 134, w, 5);
    } else if (kind === 'stucco') {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#eae3d3');
      grd.addColorStop(1, '#d2c8b2');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '90,84,70'},${0.05 * rnd()})`;
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      stain(4);
      // raised stucco rustication lines across the lower part
      g.fillStyle = 'rgba(120,110,92,0.28)';
      for (let y = 160; y < h; y += 16) g.fillRect(0, y, w, 1.6);
      for (const sy of [14, 142]) {
        for (const bx of [20, 148]) {
          g.fillStyle = '#faf6ec';
          g.fillRect(bx - 9, sy - 10, 78, 104);
          g.fillStyle = 'rgba(90,82,68,0.35)';
          g.fillRect(bx - 9, sy + 92, 78, 3);
          sash(bx, sy, 60, 88, '#2c3238', '#f8f3e8', 'sash', 0.07);
        }
      }
      storeyCornice(130, '#f3eee2', 'rgba(90,82,68,0.4)');
      // iron balcony rail across the first floor
      g.fillStyle = 'rgba(26,28,32,0.78)';
      g.fillRect(0, 122, w, 2.4);
      g.fillRect(0, 131, w, 1.6);
      for (let x = 3; x < w; x += 6) g.fillRect(x, 122, 1.2, 9);
    } else if (kind === 'stone') {
      // Portland stone office / civic block: ashlar joints, pilasters, tall bronze-framed windows
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#cfc8b6');
      grd.addColorStop(1, '#b5ad99');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(70,64,50,0.26)';
      g.lineWidth = 1.2;
      for (let y = 0; y < h; y += 32) {
        g.beginPath();
        g.moveTo(0, y + 0.5);
        g.lineTo(w, y + 0.5);
        g.stroke();
        const off = ((y / 32) % 2) * 42;
        for (let x = off; x < w; x += 84) {
          g.beginPath();
          g.moveTo(x + 0.5, y);
          g.lineTo(x + 0.5, y + 32);
          g.stroke();
        }
      }
      speck(110, 'rgba(255,250,236,A)', 'rgba(58,52,40,A)', 0.07);
      stain(4);
      for (const px of [0, 122]) {
        g.fillStyle = 'rgba(228,222,206,0.55)';
        g.fillRect(px, 0, 12, h);
        g.fillStyle = 'rgba(70,62,48,0.32)';
        g.fillRect(px + 12, 0, 3, h);
      }
      for (const sy of [16, 144]) {
        for (const bx of [22, 150]) {
          g.fillStyle = '#ddd6c4';
          g.fillRect(bx - 7, sy - 9, 68, 100);
          sash(bx, sy, 54, 82, '#3c3a34', '#d8d1bf', 'sash', 0.09);
          g.fillStyle = '#e6dfcd';
          g.fillRect(bx + 21, sy - 14, 12, 12);
        }
      }
      storeyCornice(130, '#ded7c5', 'rgba(66,58,44,0.44)');
    } else if (kind === 'glass') {
      // office curtain wall: 4 x 4 panes, cool blue-grey glazing, dark mullions, spandrel bands
      g.fillStyle = '#1f2c36';
      g.fillRect(0, 0, w, h);
      const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = i * cw + 3, y = j * ch + 3, pw = cw - 6, ph = ch - 14;
          const lit = rnd() < 0.06;
          const gr = g.createLinearGradient(x, y, x + pw, y + ph);
          if (lit) {
            gr.addColorStop(0, '#ffe6b2');
            gr.addColorStop(1, '#c99a55');
          } else {
            const t = rnd();
            const dk = rnd() < 0.25 ? 0.72 : 1;
            gr.addColorStop(0, `rgb(${(72 + t * 42) * dk},${(108 + t * 46) * dk},${(138 + t * 40) * dk})`);
            gr.addColorStop(1, `rgb(${(30 + t * 26) * dk},${(56 + t * 30) * dk},${(80 + t * 30) * dk})`);
          }
          g.fillStyle = gr;
          g.fillRect(x, y, pw, ph);
          g.save();
          g.beginPath();
          g.rect(x, y, pw, ph);
          g.clip();
          g.fillStyle = 'rgba(214,236,255,0.14)';
          g.beginPath();
          g.moveTo(x + 2, y + ph * 0.7);
          g.lineTo(x + pw * 0.62, y + 2);
          g.lineTo(x + pw * 0.9, y + 2);
          g.lineTo(x + 2, y + ph);
          g.closePath();
          g.fill();
          g.restore();
          g.fillStyle = '#17242d';
          g.fillRect(x - 3, y + ph + 2, pw + 6, 11);
          g.fillStyle = 'rgba(150,176,196,0.22)';
          g.fillRect(x - 3, y + ph + 2, pw + 6, 1.5);
        }
      }
      g.fillStyle = 'rgba(170,196,216,0.28)';
      for (let i = 1; i < cols; i++) g.fillRect(i * cw - 1, 0, 2, h);
    } else {
      // modern: pale concrete / stone panels with wide glazing bands and metal mullions
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#c4c2ba');
      grd.addColorStop(1, '#aeaca4');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(66,64,58,0.3)';
      g.lineWidth = 1;
      for (let y = 0; y < h; y += 64) {
        g.beginPath();
        g.moveTo(0, y + 0.5);
        g.lineTo(w, y + 0.5);
        g.stroke();
        for (let x = ((y / 64) % 2) * 52; x < w; x += 104) {
          g.beginPath();
          g.moveTo(x + 0.5, y);
          g.lineTo(x + 0.5, y + 64);
          g.stroke();
        }
      }
      speck(80, 'rgba(255,255,248,A)', 'rgba(50,50,46,A)', 0.06);
      for (const sy of [14, 142]) {
        g.fillStyle = '#2a2e33';
        g.fillRect(8, sy - 3, w - 16, 86);
        for (let i = 0; i < 4; i++) {
          const x = 11 + i * 60, pw = 56, ph = 78;
          const lit = rnd() < 0.1;
          const gr = g.createLinearGradient(x, sy, x + pw, sy + ph);
          if (lit) {
            gr.addColorStop(0, '#ffe4ae');
            gr.addColorStop(1, '#c09352');
          } else {
            const t = rnd();
            gr.addColorStop(0, `rgb(${60 + t * 40},${84 + t * 42},${104 + t * 40})`);
            gr.addColorStop(1, `rgb(${24 + t * 22},${40 + t * 24},${54 + t * 26})`);
          }
          g.fillStyle = gr;
          g.fillRect(x, sy + 2, pw, ph);
          g.fillStyle = 'rgba(206,230,250,0.16)';
          g.beginPath();
          g.moveTo(x + 2, sy + ph * 0.7);
          g.lineTo(x + pw * 0.55, sy + 4);
          g.lineTo(x + pw * 0.8, sy + 4);
          g.lineTo(x + 2, sy + ph);
          g.closePath();
          g.fill();
        }
        g.fillStyle = 'rgba(180,186,192,0.55)';
        for (let i = 0; i <= 4; i++) g.fillRect(8 + i * 60, sy - 3, 3, 86);
        g.fillStyle = 'rgba(40,40,38,0.35)';
        g.fillRect(0, sy + 88, w, 2.5);
      }
    }
  }
}

/** Pass 11: emissive night mask for a facade: black canvas with only the lit windows drawn warm.
 *  Uses the same window grid as drawFacade so the glow lands exactly inside each opening. */
export function facadeLitTexture(scene: any, kind: FacadeStyle, hi = false): Texture {
  const k = hi ? 2 : 1;
  return canvasTex(scene, 256 * k, 256 * k, (g) => {
    g.scale(k, k);
    drawFacadeLit(g, 256, 256, kind);
  });
}

function drawFacadeLit(g: CanvasRenderingContext2D, w: number, h: number, kind: FacadeStyle): void {
  g.fillStyle = '#000000';
  g.fillRect(0, 0, w, h);
  let seed = (Math.abs(kind.split('').reduce((a, c) => a * 37 + c.charCodeAt(0), 11)) % 9973) + 17;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const WARM = ['255,218,148', '255,203,120', '255,230,180', '246,190,108', '255,212,138'];
  const COOL = ['226,236,255', '255,240,210', '208,224,255', '244,247,255', '235,226,255'];
  /** One glowing pane (or nothing: a dark window adds no light). */
  const pane = (x: number, y: number, ww: number, hh: number, chance: number, pal: string[], blind: boolean) => {
    const roll = rnd();
    if (roll > chance) return;
    const col = pal[Math.floor(rnd() * pal.length)];
    const bright = 0.78 + rnd() * 0.22;
    const gr = g.createLinearGradient(0, y, 0, y + hh);
    gr.addColorStop(0, `rgba(${col},${bright})`);
    gr.addColorStop(0.55, `rgba(${col},${(bright * 0.8).toFixed(2)})`);
    gr.addColorStop(1, `rgba(${col},${(bright * 0.6).toFixed(2)})`);
    g.fillStyle = gr;
    g.fillRect(x, y, ww, hh);
    if (blind && rnd() < 0.4) {
      // half-drawn blind darkens the top of the window
      const drop = hh * (0.2 + rnd() * 0.35);
      g.fillStyle = 'rgba(0,0,0,0.42)';
      g.fillRect(x, y, ww, drop);
    } else if (blind && rnd() < 0.35) {
      // curtains at the sides
      g.fillStyle = 'rgba(0,0,0,0.4)';
      const cw = ww * (0.14 + rnd() * 0.1);
      g.fillRect(x, y, cw, hh);
      g.fillRect(x + ww - cw, y, cw, hh);
    }
    // dark sill / furniture silhouette at the bottom
    if (blind && rnd() < 0.4) {
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(x, y + hh * 0.74, ww, hh * 0.26);
    }
  };
  const bars = (x: number, y: number, ww: number, hh: number, cross: boolean) => {
    g.fillStyle = 'rgba(4,4,4,0.92)';
    g.fillRect(x, y, 3, hh);
    g.fillRect(x + ww - 3, y, 3, hh);
    g.fillRect(x, y + hh * 0.5 - 2, ww, 4);
    if (cross) g.fillRect(x + ww / 2 - 1.5, y, 3, hh);
  };
  if (kind === 'brick' || kind === 'stock') {
    for (const sy of [18, 146]) for (const bx of [18, 146]) { pane(bx, sy, 64, 86, 0.42, WARM, true); bars(bx, sy, 64, 86, true); }
  } else if (kind === 'stucco') {
    for (const sy of [14, 142]) for (const bx of [20, 148]) { pane(bx, sy, 60, 88, 0.46, WARM, true); bars(bx, sy, 60, 88, true); }
  } else if (kind === 'stone') {
    for (const sy of [16, 144]) for (const bx of [22, 150]) { pane(bx, sy, 54, 82, 0.4, WARM, false); bars(bx, sy, 54, 82, true); }
  } else if (kind === 'glass') {
    const cw = w / 4, ch = h / 4;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = i * cw + 3, y = j * ch + 3, pw = cw - 6, ph = ch - 14;
        pane(x, y, pw, ph, 0.3, rnd() < 0.7 ? COOL : WARM, false);
        // floor slab and mullion read as dark bars between the lit panes
        g.fillStyle = 'rgba(0,0,0,0.95)';
        g.fillRect(x - 3, y + ph, pw + 6, 14);
        g.fillRect(i * cw - 1, 0, 2, h);
      }
    }
  } else {
    for (const sy of [14, 142]) {
      for (let i = 0; i < 4; i++) {
        const x = 11 + i * 60, pw = 56, ph = 78;
        pane(x, sy + 3, pw, ph, 0.36, rnd() < 0.55 ? COOL : WARM, false);
        g.fillStyle = 'rgba(0,0,0,0.9)';
        g.fillRect(8 + i * 60, sy - 3, 3, 86);
      }
      g.fillRect(0, sy - 4, w, 4);
      g.fillRect(0, sy + 84, w, 4);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Pass 11 shopfront parades: eight original London-style fascias     */
/* ------------------------------------------------------------------ */

export const SHOP_COUNT = 8;

interface ShopDef {
  name: string;
  fascia: string;
  trim: string;
  wall: string;
  awning: string;
  inner: [string, string];
  kind: 'cafe' | 'pub' | 'chippy' | 'offy' | 'barber' | 'greens' | 'books' | 'tea';
}

/** Invented / generic shop names and colours. No real brands, no copied art. */
const SHOPS: ShopDef[] = [
  { name: 'CORNER CAFE', fascia: '#7c1d24', trim: '#e7c66a', wall: '#3a2c26', awning: '#a3302f', inner: ['#e7b571', '#8a5326'], kind: 'cafe' },
  { name: 'THE RED LION', fascia: '#15342a', trim: '#e2c370', wall: '#2b211c', awning: '#1b3d2e', inner: ['#b07a3c', '#4a2e14'], kind: 'pub' },
  { name: 'CHIPPY', fascia: '#14406b', trim: '#f1e9d6', wall: '#27303a', awning: '#1e5c8f', inner: ['#f0ead8', '#a3906a'], kind: 'chippy' },
  { name: 'OFF LICENCE', fascia: '#8a1f22', trim: '#f5e6b8', wall: '#332a24', awning: '#b02c2c', inner: ['#d9c592', '#7a6136'], kind: 'offy' },
  { name: 'BARBER', fascia: '#1c1c1f', trim: '#f2f2ee', wall: '#2a2a2e', awning: '#b3222b', inner: ['#e6e9ee', '#8f99a6'], kind: 'barber' },
  { name: 'GREENGROCER', fascia: '#1e5a32', trim: '#f4e3a1', wall: '#28332a', awning: '#2a7a44', inner: ['#dfe6c4', '#6f8a4a'], kind: 'greens' },
  { name: 'BOOKS & PRINTS', fascia: '#1d2a4a', trim: '#e4cf96', wall: '#262b38', awning: '#2a3d6b', inner: ['#caa56b', '#5c3d1c'], kind: 'books' },
  { name: 'TEA ROOM', fascia: '#5a2e4d', trim: '#f0dcc0', wall: '#33292e', awning: '#7a4268', inner: ['#eccb9f', '#8f6238'], kind: 'tea' },
];

/** Ground-floor shopfront band (8 m x 3.55 m): coloured fascia with a readable name, lit display
 *  windows, a door and variant-specific goods. One shop per variant; eight variants in all. */
export function shopTexture(scene: any, variant: number, hi = false): Texture {
  const k = hi ? 2 : 1;
  return canvasTex(scene, 512 * k, 128 * k, (g) => {
    g.scale(k, k);
    drawShop(g, 512, 128, ((variant % SHOP_COUNT) + SHOP_COUNT) % SHOP_COUNT);
  });
}

function drawShop(g: CanvasRenderingContext2D, w: number, h: number, variant: number): void {
  const shop = SHOPS[variant];
  const r = makeRng(variant * 131 + 17);
  g.fillStyle = shop.wall;
  g.fillRect(0, 0, w, h);
  // wall stone band under the fascia
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(0, 36, w, 2);
  // fascia
  const gr = g.createLinearGradient(0, 0, 0, 36);
  gr.addColorStop(0, shop.fascia);
  gr.addColorStop(1, '#0f0d0c');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, 36);
  g.fillStyle = shop.trim;
  g.fillRect(0, 33, w, 2.5);
  g.fillRect(0, 1.5, w, 2);
  // corner pilasters
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(0, 0, 10, 36);
  g.fillRect(w - 10, 0, 10, 36);
  g.fillStyle = shop.trim;
  g.fillRect(10, 3, 2, 30);
  g.fillRect(w - 12, 3, 2, 30);
  // name: one centred sign, auto-fitted so it stays readable on every fascia
  let fs = 24;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  do {
    g.font = `bold ${fs}px Georgia, "Times New Roman", serif`;
    if (g.measureText(shop.name).width <= 420) break;
    fs -= 1;
  } while (fs > 12);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillText(shop.name, 257, 19.5);
  g.fillStyle = shop.trim;
  g.fillText(shop.name, 256, 18);
  // small diamond ornaments either side of the name
  const tw = g.measureText(shop.name).width;
  g.fillStyle = shop.trim;
  for (const sx of [256 - tw / 2 - 18, 256 + tw / 2 + 18]) {
    g.beginPath();
    g.moveTo(sx, 12);
    g.lineTo(sx + 5, 18);
    g.lineTo(sx, 24);
    g.lineTo(sx - 5, 18);
    g.closePath();
    g.fill();
  }

  const glass = (x0: number, ww: number, k: number) => {
    // outer frame + glass pane
    g.fillStyle = '#14161a';
    g.fillRect(x0 - 5, 40, ww + 10, 84);
    g.fillStyle = 'rgba(210,200,180,0.2)';
    g.fillRect(x0 - 5, 40, 2, 84);
    const gx = x0 + 3, gy = 45, gw = ww - 6, gh = 70;
    const ig = g.createLinearGradient(0, gy, 0, gy + gh);
    ig.addColorStop(0, shop.inner[0]);
    ig.addColorStop(1, shop.inner[1]);
    g.fillStyle = ig;
    g.fillRect(gx, gy, gw, gh);
    g.save();
    g.beginPath();
    g.rect(gx, gy, gw, gh);
    g.clip();
    const cx = gx + gw / 2, base = gy + gh;
    if (shop.kind === 'cafe') {
      // pendant lamps, counter and cake stand
      for (let i = 0; i < 4; i++) {
        const lx = gx + 14 + i * (gw - 28) / 3;
        g.fillStyle = 'rgba(40,26,14,0.8)';
        g.fillRect(lx - 0.7, gy, 1.4, 9);
        g.fillStyle = '#fff2c9';
        g.beginPath();
        g.arc(lx, gy + 13, 4.6, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(64,34,16,0.82)';
      g.fillRect(gx, base - 18, gw, 18);
      g.fillStyle = 'rgba(255,236,200,0.5)';
      g.fillRect(gx, base - 18, gw, 2);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = ['#f7e7c6', '#d98e5a', '#f2c66d'][i];
        g.fillRect(gx + 12 + i * 24, base - 29, 12, 11);
      }
    } else if (shop.kind === 'pub') {
      // bottle shelves, frosted lower panes, warm lamps
      for (let row = 0; row < 2; row++) {
        const sy = gy + 12 + row * 20;
        g.fillStyle = 'rgba(30,16,8,0.75)';
        g.fillRect(gx + 6, sy + 12, gw - 12, 2.5);
        for (let bx = gx + 10; bx < gx + gw - 12; bx += 9) {
          g.fillStyle = ['#3f2a12', '#5a3a16', '#2a3a1c', '#6b1f1c'][Math.floor(r.next() * 4)];
          g.fillRect(bx, sy, 4.5, 12 + r.next() * 3);
        }
      }
      g.fillStyle = 'rgba(214,196,160,0.34)';
      g.fillRect(gx, base - 22, gw, 22);
      g.fillStyle = 'rgba(30,18,8,0.6)';
      for (let bx = gx + 8; bx < gx + gw; bx += 26) g.fillRect(bx, gy, 3, gh);
    } else if (shop.kind === 'chippy') {
      // white tile band, menu board, warm fryer counter
      g.fillStyle = 'rgba(250,247,238,0.85)';
      g.fillRect(gx, gy, gw, 12);
      g.fillStyle = 'rgba(30,50,80,0.7)';
      for (let bx = gx + 4; bx < gx + gw; bx += 14) g.fillRect(bx, gy + 2, 9, 2.2), g.fillRect(bx, gy + 6, 9, 2.2);
      g.fillStyle = 'rgba(40,30,20,0.8)';
      g.fillRect(gx, base - 20, gw, 20);
      g.fillStyle = 'rgba(255,236,200,0.55)';
      g.fillRect(gx, base - 20, gw, 2);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = '#e8b45a';
        g.fillRect(gx + 10 + i * 16, base - 32, 10, 12);
      }
    } else if (shop.kind === 'offy') {
      // shelves of colourful cans and bottles + promo poster
      for (let row = 0; row < 3; row++) {
        const sy = gy + 6 + row * 20;
        g.fillStyle = 'rgba(30,20,12,0.75)';
        g.fillRect(gx + 4, sy + 15, gw - 8, 2.2);
        for (let bx = gx + 8; bx < gx + gw - 12; bx += 7) {
          g.fillStyle = ['#c9312c', '#2a6db0', '#e2b33c', '#3d8a4a', '#d8d4c8', '#7a3f9c'][Math.floor(r.next() * 6)];
          g.fillRect(bx, sy + 3, 4.6, 12);
        }
      }
      g.fillStyle = 'rgba(245,230,184,0.9)';
      g.fillRect(gx + gw - 34, gy + 5, 24, 28);
      g.fillStyle = '#b3222b';
      g.fillRect(gx + gw - 31, gy + 9, 18, 5);
      g.fillStyle = 'rgba(40,30,20,0.7)';
      g.fillRect(gx + gw - 31, gy + 17, 18, 2);
      g.fillRect(gx + gw - 31, gy + 22, 14, 2);
    } else if (shop.kind === 'barber') {
      // mirror with bulbs, chair silhouette, striped pole
      g.fillStyle = '#cfd8e2';
      g.fillRect(gx + 12, gy + 8, gw * 0.42, 44);
      g.strokeStyle = '#3a3f46';
      g.lineWidth = 2;
      g.strokeRect(gx + 12, gy + 8, gw * 0.42, 44);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#fff6d2';
        g.beginPath();
        g.arc(gx + 16 + i * (gw * 0.42 - 8) / 3, gy + 5, 2.2, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(26,28,32,0.88)';
      g.fillRect(gx + gw * 0.62, base - 34, gw * 0.24, 12);
      g.fillRect(gx + gw * 0.7, base - 22, gw * 0.08, 16);
      g.fillRect(gx + gw * 0.64, base - 8, gw * 0.2, 5);
    } else if (shop.kind === 'greens') {
      // awning edge + crates of produce
      for (let i = 0; i < 10; i++) {
        g.fillStyle = i % 2 ? '#f4efe2' : shop.awning;
        g.fillRect(gx + (i * gw) / 10, gy, gw / 10 + 1, 13);
      }
      g.fillStyle = 'rgba(30,22,12,0.35)';
      g.fillRect(gx, gy + 13, gw, 3);
      for (let c = 0; c < 3; c++) {
        const cx0 = gx + 8 + c * (gw - 16) / 3;
        const cw = (gw - 16) / 3 - 6;
        g.fillStyle = '#6e4c26';
        g.fillRect(cx0, base - 20, cw, 20);
        for (let i = 0; i < 10; i++) {
          g.fillStyle = ['#4f8a2e', '#c9312c', '#e8a12c', '#6aa63c', '#d9532a'][(c * 2 + Math.floor(r.next() * 3)) % 5];
          g.beginPath();
          g.arc(cx0 + 4 + r.next() * (cw - 8), base - 22 - r.next() * 7, 3.4, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (shop.kind === 'books') {
      // shelves of book spines + a table stack
      for (let row = 0; row < 3; row++) {
        const sy = gy + 4 + row * 21;
        g.fillStyle = 'rgba(40,24,10,0.75)';
        g.fillRect(gx + 4, sy + 16, gw - 8, 2.4);
        let bx = gx + 7;
        while (bx < gx + gw - 10) {
          const bw = 3 + r.next() * 4;
          const bh = 11 + r.next() * 4;
          g.fillStyle = ['#b33a2c', '#2a5a8a', '#d8b24a', '#3f7a4a', '#7a3f6a', '#e0d6bc', '#22303f'][Math.floor(r.next() * 7)];
          g.fillRect(bx, sy + 16 - bh, bw, bh);
          bx += bw + 0.8;
        }
      }
    } else {
      // tea room: bunting, cake stands, small round tables
      for (let i = 0; i < 9; i++) {
        const bx = gx + 8 + i * (gw - 16) / 8;
        g.fillStyle = ['#c9536a', '#f0dcc0', '#6b8fb3'][i % 3];
        g.beginPath();
        g.moveTo(bx - 5, gy);
        g.lineTo(bx + 5, gy);
        g.lineTo(bx, gy + 9);
        g.closePath();
        g.fill();
      }
      for (let t = 0; t < 2; t++) {
        const tx = gx + gw * (0.3 + t * 0.4), ty = base - 30;
        g.fillStyle = 'rgba(60,36,18,0.82)';
        g.fillRect(tx - 1.2, ty, 2.4, 22);
        g.fillRect(tx - 9, ty + 22, 18, 2.4);
        g.beginPath();
        g.ellipse(tx, ty, 11, 3.4, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = ['#fff4e0', '#e9a0a8', '#f3d27a'][t];
        g.beginPath();
        g.arc(tx, ty - 5, 5, 0, Math.PI * 2);
        g.fill();
      }
    }
    // glass reflection sweep
    g.fillStyle = 'rgba(205,230,250,0.2)';
    g.beginPath();
    g.moveTo(gx + 6, gy + gh * 0.82);
    g.lineTo(gx + gw * 0.42, gy + 2);
    g.lineTo(gx + gw * 0.58, gy + 2);
    g.lineTo(gx + 6, gy + gh * 0.94);
    g.closePath();
    g.fill();
    g.restore();
    // frame, centre mullion, stall riser
    g.fillStyle = '#14161a';
    g.fillRect(gx, gy, gw, 3);
    g.fillRect(gx + gw / 2 - 2.2, gy, 4.4, gh);
    g.fillRect(x0 - 5, 45, 3, 70);
    g.fillRect(x0 + ww + 2, 45, 3, 70);
    g.fillStyle = '#1b1d21';
    g.fillRect(x0, 116, ww, 8);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.fillRect(x0, 116, ww, 1.6);
    void k;
  };

  const door = (x0: number) => {
    const dw = 78;
    g.fillStyle = '#0e1013';
    g.fillRect(x0, 39, dw, 88);
    g.fillStyle = shop.fascia;
    g.fillRect(x0 + 5, 44, dw - 10, 80);
    // glazed upper door panel with warm interior glow
    g.fillStyle = shop.inner[0];
    g.fillRect(x0 + 13, 50, dw - 26, 42);
    g.fillStyle = 'rgba(30,22,14,0.4)';
    g.fillRect(x0 + 13, 50, dw - 26, 10);
    g.fillStyle = 'rgba(215,235,250,0.18)';
    g.beginPath();
    g.moveTo(x0 + 15, 90);
    g.lineTo(x0 + 42, 52);
    g.lineTo(x0 + 54, 52);
    g.lineTo(x0 + 15, 95);
    g.closePath();
    g.fill();
    g.fillStyle = '#14161a';
    g.fillRect(x0 + dw / 2 - 1.5, 50, 3, 42);
    // lower panel + kick plate
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.fillRect(x0 + 13, 98, dw - 26, 20);
    g.fillStyle = '#c9b273';
    g.fillRect(x0 + dw - 20, 74, 3.2, 15);
    // step
    g.fillStyle = '#8b877e';
    g.fillRect(x0 + 2, 120, dw - 4, 8);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(x0 + 2, 120, dw - 4, 1.4);
  };

  // layout: display window, door, display window
  glass(14, 166, 0);
  door(194);
  glass(294, 204, 1);

  // barber pole beside the door
  if (shop.kind === 'barber') {
    g.fillStyle = '#f2f2ee';
    g.fillRect(186, 52, 8, 46);
    g.save();
    g.beginPath();
    g.rect(186, 52, 8, 46);
    g.clip();
    g.fillStyle = '#c22a2f';
    for (let y = 46; y < 104; y += 12) {
      g.beginPath();
      g.moveTo(186, y);
      g.lineTo(194, y + 6);
      g.lineTo(194, y + 11);
      g.lineTo(186, y + 5);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#22509c';
    for (let y = 52; y < 104; y += 12) {
      g.beginPath();
      g.moveTo(186, y);
      g.lineTo(194, y + 6);
      g.lineTo(194, y + 8);
      g.lineTo(186, y + 2);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  void h;
  void w;
}
