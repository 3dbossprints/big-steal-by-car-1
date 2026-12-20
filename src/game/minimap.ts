import { HALF, NODES, P, nodePos } from './constants';
import type { BuildingInfo } from './world';

export interface MapCar {
  x: number;
  z: number;
  yaw: number;
  role: string;
  wrecked: boolean;
  isPlayer: boolean;
}

export interface MapMarker {
  x: number;
  z: number;
  color: string;
}

export interface MapInput {
  px: number;
  pz: number;
  yaw: number;
  inCar: boolean;
  cars: MapCar[];
  peds: { x: number; z: number }[];
  markers: MapMarker[];
  buildings: BuildingInfo[];
  time: number;
  range: number;
}

const COLORS: Record<string, string> = {
  yellow: '#ffcc38',
  green: '#45ff8e',
  blue: '#4db8ff',
  purple: '#c766ff',
  red: '#ff4d5a',
};

/** Hand-drawn canvas minimap (north-up, player-centred). */
export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private size: number;
  private dpr: number;

  constructor(private canvas: HTMLCanvasElement) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.size = 208;
    canvas.width = this.size * this.dpr;
    canvas.height = this.size * this.dpr;
    this.ctx = canvas.getContext('2d')!;
  }

  draw(m: MapInput) {
    const g = this.ctx;
    const S = this.size;
    const R = S / 2;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(R, R, R - 3, 0, Math.PI * 2);
    g.clip();
    // background: water / far land
    g.fillStyle = '#07101f';
    g.fillRect(0, 0, S, S);
    const scale = (R - 6) / m.range;
    const sx = (wx: number) => R + (wx - m.px) * scale;
    const sy = (wz: number) => R + (wz - m.pz) * scale;

    // city land
    const edge = (HALF + 8 - m.px) * scale + R;
    g.fillStyle = '#12131c';
    g.fillRect(sx(-(HALF + 8)), sy(-(HALF + 8)), (HALF + 8) * 2 * scale, (HALF + 8) * 2 * scale);

    // road grid
    g.strokeStyle = '#3a3f55';
    g.lineWidth = Math.max(3, 16 * scale);
    g.beginPath();
    for (let k = 0; k < NODES; k++) {
      const c = nodePos(k);
      const x = sx(c);
      if (x > -10 && x < S + 10) {
        g.moveTo(x, sy(-HALF - 8));
        g.lineTo(x, sy(HALF + 8));
      }
      const y = sy(c);
      if (y > -10 && y < S + 10) {
        g.moveTo(sx(-HALF - 8), y);
        g.lineTo(sx(HALF + 8), y);
      }
    }
    g.stroke();
    // centre line hint on main roads
    g.strokeStyle = 'rgba(255,205,90,0.22)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 0; k < NODES; k++) {
      const c = nodePos(k);
      g.moveTo(sx(c), 0);
      g.lineTo(sx(c), S);
      g.moveTo(0, sy(c));
      g.lineTo(S, sy(c));
    }
    g.stroke();

    // buildings
    g.fillStyle = '#262a3d';
    for (let i = 0; i < m.buildings.length; i++) {
      const b = m.buildings[i];
      if (b.maxX < m.px - m.range - 20 || b.minX > m.px + m.range + 20 || b.maxZ < m.pz - m.range - 20 || b.minZ > m.pz + m.range + 20) continue;
      g.fillRect(sx(b.minX), sy(b.minZ), (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    }
    void edge;

    // peds (tiny dots)
    g.fillStyle = 'rgba(220,220,235,0.55)';
    for (let i = 0; i < m.peds.length; i++) {
      const p = m.peds[i];
      const x = sx(p.x);
      const y = sy(p.z);
      if (x < 0 || y < 0 || x > S || y > S) continue;
      g.fillRect(x - 1, y - 1, 2, 2);
    }

    // cars
    for (let i = 0; i < m.cars.length; i++) {
      const c = m.cars[i];
      const x = sx(c.x);
      const y = sy(c.z);
      if (x < -8 || y < -8 || x > S + 8 || y > S + 8) continue;
      if (c.role === 'police' && !c.wrecked) {
        const flash = Math.floor(m.time * 6) % 2 === 0;
        g.fillStyle = flash ? '#ff3b4e' : '#3b7bff';
        g.beginPath();
        g.arc(x, y, 4.2, 0, Math.PI * 2);
        g.fill();
      } else if (!c.isPlayer) {
        g.fillStyle = c.wrecked ? '#3a3a44' : c.role === 'traffic' ? '#8f97b3' : '#5f6788';
        g.fillRect(x - 2, y - 2, 4, 4);
      }
    }

    // mission markers
    for (let i = 0; i < m.markers.length; i++) {
      const mk = m.markers[i];
      let x = sx(mk.x);
      let y = sy(mk.z);
      // clamp to the rim so the marker is always visible
      const dx = x - R;
      const dy = y - R;
      const d = Math.hypot(dx, dy);
      const maxD = R - 14;
      let onRim = false;
      if (d > maxD) {
        x = R + (dx / d) * maxD;
        y = R + (dy / d) * maxD;
        onRim = true;
      }
      const col = COLORS[mk.color] ?? '#ffcc38';
      const pulse = 1 + Math.sin(m.time * 5) * 0.18;
      g.fillStyle = col;
      g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, (onRim ? 4.5 : 6) * pulse, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // player arrow
    const rot = Math.PI - m.yaw;
    g.save();
    g.translate(R, R);
    g.rotate(rot);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#ff3d8b';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(6.5, 7);
    g.lineTo(0, 3.5);
    g.lineTo(-6.5, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.restore();

    // rim + north marker
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(R, R, R - 3, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#0b0618';
    g.beginPath();
    g.arc(R, 12, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff7ab8';
    g.font = 'bold 11px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', R, 12.5);
  }
}
