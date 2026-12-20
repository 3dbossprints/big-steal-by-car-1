/** 2D overlay canvas: crosshair, hit markers, wounds / health bars, damage flash. */
export interface Hud2dBar {
  x: number;
  y: number;
  frac: number;
  label?: string;
  hostile?: boolean;
  target?: boolean;
}

export interface Hud2dState {
  crosshair: boolean;
  aiming: boolean;
  inCar: boolean;
  armed: boolean;
  spread: number; // pixels
  hitT: number; // seconds left on hit marker
  hitKill: boolean;
  reload: number; // 0..1 (0 = not reloading)
  bars: Hud2dBar[];
  hurt: number; // 0..1 red flash
  hurtDir: number | null; // radians relative to camera, for a direction arc
  promptX?: number;
}

export class Hud2d {
  private g: CanvasRenderingContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    if (canvas(this).width !== Math.round(w * this.dpr) || canvas(this).height !== Math.round(h * this.dpr)) {
      canvas(this).width = Math.round(w * this.dpr);
      canvas(this).height = Math.round(h * this.dpr);
    }
  }

  draw(s: Hud2dState) {
    const g = this.g;
    if (!this.w || !this.h) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const cx = this.w / 2;
    const cy = this.h / 2;

    // damage flash at the screen edges
    if (s.hurt > 0.01) {
      const gr = g.createRadialGradient(cx, cy, Math.min(this.w, this.h) * 0.3, cx, cy, Math.max(this.w, this.h) * 0.72);
      gr.addColorStop(0, 'rgba(190,0,0,0)');
      gr.addColorStop(1, `rgba(190,0,10,${0.55 * Math.min(1, s.hurt)})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, this.w, this.h);
      if (s.hurtDir != null) {
        // red arc on the side the damage came from
        g.save();
        g.translate(cx, cy);
        g.strokeStyle = `rgba(255,60,70,${0.75 * Math.min(1, s.hurt)})`;
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, 0, 110, s.hurtDir - Math.PI / 2 - 0.35, s.hurtDir - Math.PI / 2 + 0.35);
        g.stroke();
        g.restore();
      }
    }

    // health bars over people
    for (const b of s.bars) {
      if (b.x < -40 || b.x > this.w + 40 || b.y < -20 || b.y > this.h + 20) continue;
      const w = b.target ? 76 : 44;
      const h = b.target ? 7 : 5;
      const x = b.x - w / 2;
      const y = b.y - 26;
      g.fillStyle = 'rgba(5,6,12,0.72)';
      g.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
      g.fillStyle = b.hostile ? '#ff4d5a' : '#ff9a3c';
      if (b.target) g.fillStyle = '#ff2d55';
      g.fillRect(x, y, w * Math.max(0, Math.min(1, b.frac)), h);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x, y, w * Math.max(0, Math.min(1, b.frac)), h * 0.35);
      if (b.label) {
        g.font = '700 10px Arial, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#ffffff';
        g.strokeStyle = 'rgba(0,0,0,0.8)';
        g.lineWidth = 3;
        g.strokeText(b.label, b.x, y - 5);
        g.fillText(b.label, b.x, y - 5);
      }
    }

    // crosshair
    if (s.crosshair) {
      const gap = 4 + s.spread;
      const len = s.inCar ? 7 : 9;
      g.lineCap = 'round';
      const draw = (color: string, lw: number) => {
        g.strokeStyle = color;
        g.lineWidth = lw;
        g.beginPath();
        if (!s.inCar) {
          g.moveTo(cx, cy - gap - len);
          g.lineTo(cx, cy - gap);
          g.moveTo(cx, cy + gap);
          g.lineTo(cx, cy + gap + len);
          g.moveTo(cx - gap, cy);
          g.lineTo(cx - gap - len, cy);
          g.moveTo(cx + gap, cy);
          g.lineTo(cx + gap + len, cy);
        } else {
          // drive-by reticle: partial ring
          g.arc(cx, cy, gap + 8, -0.6, 0.6);
          g.moveTo(cx + gap + 8 + 8, cy);
          g.arc(cx, cy, gap + 8, Math.PI - 0.6, Math.PI + 0.6);
        }
        g.stroke();
      };
      draw('rgba(0,0,0,0.65)', s.inCar ? 4.5 : 4);
      draw(s.armed ? (s.aiming ? '#ffffff' : 'rgba(255,255,255,0.9)') : 'rgba(255,255,255,0.45)', 1.8);
      g.fillStyle = s.aiming ? '#ff4f7a' : 'rgba(255,255,255,0.92)';
      g.beginPath();
      g.arc(cx, cy, 1.7, 0, Math.PI * 2);
      g.fill();
      // aim: thin outer ring
      if (s.aiming && s.armed) {
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, gap + len + 9, 0, Math.PI * 2);
        g.stroke();
      }
    }

    // reload ring
    if (s.reload > 0) {
      const r = 22;
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(cx, cy + 44, r, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#ffd166';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy + 44, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.reload);
      g.stroke();
      g.font = '700 10px Arial, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.fillText('RELOAD', cx, cy + 47);
    }

    // hit marker
    if (s.hitT > 0) {
      const a = Math.min(1, s.hitT / 0.12);
      const r1 = 7;
      const r2 = s.hitKill ? 16 : 13;
      g.strokeStyle = s.hitKill ? `rgba(255,60,70,${a})` : `rgba(255,255,255,${a})`;
      g.lineWidth = s.hitKill ? 3 : 2;
      g.lineCap = 'round';
      g.beginPath();
      for (const [sx, sy] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        g.moveTo(cx + sx * r1, cy + sy * r1);
        g.lineTo(cx + sx * r2, cy + sy * r2);
      }
      g.stroke();
    }
  }
}

function canvas(self: Hud2d): HTMLCanvasElement {
  return (self as unknown as { canvas: HTMLCanvasElement }).canvas;
}
