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
    const yellow = 'rgba(214,176,54,0.86)';
    const white = 'rgba(238,238,232,0.9)';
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
      for (const x of [0.028, 1 - 0.028]) g.fillRect(x * w - 1.8, 0, 3.6, h);
      g.fillStyle = white;
      g.fillRect(0.14 * w - 1.8, 0, 3.6, h);
      g.fillRect(0.86 * w - 1.8, 0, 3.6, h);
      for (let y = 0; y < h; y += 170) g.fillRect(w / 2 - 2.8, y, 5.6, 82);
    } else {
      // residential street: thin double yellow lines at the kerb, worn centre dashes
      g.fillStyle = yellow;
      for (const x of [0.03, 0.058, 1 - 0.058, 1 - 0.03]) g.fillRect(x * w - 1.5, 0, 3, h);
      g.fillStyle = 'rgba(238,238,232,0.34)';
      for (let y = 0; y < h; y += 256) g.fillRect(w / 2 - 1.8, y + 70, 3.6, 46);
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

/** Ground-floor shopfront band (8 m x 3.4 m): coloured fascia with a sign, display window with
 *  lit interior, door with glass panel and step. Three variants for street variety. */
export function shopTexture(scene: any, variant: number, hi = false): Texture {
  const k = hi ? 2 : 1;
  return canvasTex(scene, 512 * k, 128 * k, (g) => {
    g.scale(k, k);
    drawShop(g, 512, 128, variant);
  });
}

function drawShop(g: CanvasRenderingContext2D, w: number, h: number, variant: number): void {
  {
    const names = [['CAFE', 'BAKERY', 'BOOKS', 'CHIPPY'], ['TEA ROOM', 'FLORIST', 'NEWS', 'BARBER'], ['RECORDS', 'PHARMACY', 'TAILOR', 'PUB']];
    const fasciaCol = ['#7c1d24', '#1d3b31', '#1b2a4a'][variant];
    const fasciaTrim = ['#e7c66a', '#d9c79a', '#d6c27c'][variant];
    const wall = ['#3a2c26', '#2a2a2c', '#23262b'][variant];
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);
    // fascia
    const gr = g.createLinearGradient(0, 0, 0, 36);
    gr.addColorStop(0, fasciaCol);
    gr.addColorStop(1, '#12100f');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, 36);
    g.fillStyle = fasciaTrim;
    g.fillRect(0, 33, w, 2.5);
    g.fillRect(0, 1.5, w, 2);
    // sign text (two bays)
    g.font = 'bold 21px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const seed = variant * 7 + 3;
    for (let i = 0; i < 2; i++) {
      const idx = (seed + i * 5) % names[variant].length;
      const bx = 128 + i * 256;
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillText(names[variant][idx], bx + 1.5, 20.5);
      g.fillStyle = fasciaTrim;
      g.fillText(names[variant][idx], bx, 19);
    }
    // bays: display window, door, display window, door
    const bay = (x0: number, isDoor: boolean, k: number) => {
      const bw = 118;
      g.fillStyle = '#17181b';
      g.fillRect(x0 - 7, 36, 12, 92);
      g.fillStyle = 'rgba(210,200,180,0.22)';
      g.fillRect(x0 - 7, 36, 2, 92);
      if (!isDoor) {
        g.fillStyle = '#14161a';
        g.fillRect(x0, 42, bw, 74);
        const gw = bw - 8, gh = 66;
        const wg = g.createLinearGradient(x0 + 4, 46, x0 + 4 + gw, 46 + gh);
        wg.addColorStop(0, '#3c566c');
        wg.addColorStop(0.5, '#253847');
        wg.addColorStop(1, '#17242e');
        g.fillStyle = wg;
        g.fillRect(x0 + 4, 46, gw, gh);
        // warm shop interior glow + displayed goods
        g.fillStyle = `rgba(255,205,130,${0.2 + (k % 3) * 0.06})`;
        g.fillRect(x0 + 10, 52, gw - 12, gh - 12);
        for (let s2 = 0; s2 < 5; s2++) {
          g.fillStyle = ['#f2e9d6', '#d9b26a', '#b9492f', '#79a6c4', '#e6d48a'][(s2 + k) % 5];
          const sx = x0 + 14 + ((s2 * 29 + k * 11) % (gw - 28));
          const sy = 82 + (s2 % 3) * 9;
          g.fillRect(sx, sy, 12 + (s2 % 3) * 4, 14);
        }
        // reflection sweep on glass
        g.fillStyle = 'rgba(205,230,250,0.22)';
        g.beginPath();
        g.moveTo(x0 + 8, 100);
        g.lineTo(x0 + 52, 48);
        g.lineTo(x0 + 70, 48);
        g.lineTo(x0 + 8, 110);
        g.closePath();
        g.fill();
        // mullion
        g.fillStyle = '#14161a';
        g.fillRect(x0 + bw / 2 - 2, 46, 4, gh);
      } else {
        // recessed doorway
        g.fillStyle = '#0e1013';
        g.fillRect(x0 + 8, 40, bw - 16, 88);
        g.fillStyle = fasciaCol;
        g.fillRect(x0 + 13, 45, bw - 26, 78);
        // door glass
        g.fillStyle = '#2a3d4e';
        g.fillRect(x0 + 21, 51, bw - 42, 46);
        g.fillStyle = 'rgba(220,238,250,0.2)';
        g.beginPath();
        g.moveTo(x0 + 23, 92);
        g.lineTo(x0 + 56, 53);
        g.lineTo(x0 + 68, 53);
        g.lineTo(x0 + 23, 97);
        g.closePath();
        g.fill();
        // door panels + handle
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x0 + 21, 102, bw - 42, 16);
        g.fillStyle = '#d8c07a';
        g.fillRect(x0 + bw - 34, 72, 3, 16);
        // step
        g.fillStyle = '#8b877e';
        g.fillRect(x0 + 6, 120, bw - 12, 8);
      }
    };
    bay(18, false, 0);
    bay(148, true, 1);
    bay(278, false, 2);
    bay(408, true, 3);
    // fascia corner blocks
    g.fillStyle = fasciaTrim;
    for (const x of [0, w - 8]) g.fillRect(x, 0, 8, 36);
  }
}
