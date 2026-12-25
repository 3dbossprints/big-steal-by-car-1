import { drawLondonBase, LONDON_EXTENT } from './londonMapDraw';
import { roadChains } from './londonGeo';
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

export type LandmarkKind = 'store' | 'job' | 'police' | 'docks' | 'park' | 'dealer' | 'property' | 'propertyOwned';

export interface MapLandmark {
  x: number;
  z: number;
  kind: LandmarkKind;
  label: string;
}

/** Minimap zoom factors cycled with Z (1 = default range). */
export const MAP_ZOOM_LEVELS = [1, 0.55, 1.6];

export interface MapInput {
  px: number;
  pz: number;
  yaw: number;
  inCar: boolean;
  cars: MapCar[];
  peds: { x: number; z: number }[];
  markers: MapMarker[];
  landmarks: MapLandmark[];
  buildings: BuildingInfo[];
  time: number;
  range: number;
  /** GPS route (world points from the player to the target). */
  route?: { x: number; z: number }[] | null;
  routeTarget?: { x: number; z: number } | null;
  district?: string;
  /** Pass 11: wanted level (0..5) and cooling heat (0..1); when both are up the rim flashes red/blue. */
  wanted?: number;
  heat?: number;
}

const LANDMARK_STYLE: Record<string, { color: string; text: string }> = {
  store: { color: '#2fe37a', text: '#' },
  job: { color: '#ffcc38', text: '!' },
  police: { color: '#3b82ff', text: 'P' },
  docks: { color: '#28c7d8', text: 'D' },
  park: { color: '#5bd66f', text: 'T' },
  dealer: { color: '#ff9f43', text: 'M' },
  property: { color: '#f4e04d', text: 'H' },
  propertyOwned: { color: '#9dff6b', text: '$' },
};

const COLORS: Record<string, string> = {
  yellow: '#ffcc38',
  green: '#45ff8e',
  blue: '#4db8ff',
  purple: '#c766ff',
  red: '#ff4d5a',
};

/**
 * Canvas minimap: north-up (world -Z is up), player-centred. Real London base map
 * (pre-rendered once from the OSM road data). Game space has +X = west, so the map
 * mirrors game X: screen right = true east, screen down = south (north is up).
 */
export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private size: number;
  private dpr: number;
  private pre: HTMLCanvasElement | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.size = 208;
    canvas.width = this.size * this.dpr;
    canvas.height = this.size * this.dpr;
    this.ctx = canvas.getContext('2d')!;
  }

  private ensurePre() {
    if (this.pre) return;
    if (!roadChains().length) return;
    const PRE = 2048;
    const cv = document.createElement('canvas');
    cv.width = PRE;
    cv.height = PRE;
    const pg = cv.getContext('2d');
    if (!pg) return;
    // countryside background + subtle river glow
    const bg = pg.createLinearGradient(0, 0, PRE, PRE);
    bg.addColorStop(0, '#101a2f');
    bg.addColorStop(1, '#0b1222');
    pg.fillStyle = bg;
    pg.fillRect(0, 0, PRE, PRE);
    const k = PRE / (2 * LONDON_EXTENT);
    drawLondonBase(pg, { sx: (x) => (LONDON_EXTENT - x) * k, sy: (z) => (z + LONDON_EXTENT) * k }, k, {
      labels: 0,
      boost: 0.56,
      minPx: 0.9,
      landmarks: false,
      palette: {
        land: '#161e33',
        park: '#17382a',
        road: ['#98a1d6', '#7f89bf', '#6b75a9', '#5a6494', '#4c567f', '#3d466b'],
        thames: ['#1c4a78', '#3379b5'],
      },
    });
    this.pre = cv;
  }

  draw(m: MapInput) {
    this.ensurePre();
    const g = this.ctx;
    const S = this.size;
    const R = S / 2;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    // dark rounded map tile (rounded square, not a circle)
    const radius = 40;
    g.beginPath();
    g.roundRect(2, 2, S - 4, S - 4, radius);
    g.clip();
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#101728');
    bg.addColorStop(1, '#070a13');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const scale = (R - 4) / m.range;
    // real geography: game +X is west, so screen right = -X, screen down = +Z
    const sx = (wx: number) => R - (wx - m.px) * scale;
    const sy = (wz: number) => R + (wz - m.pz) * scale;

    // blit the pre-rendered London map
    if (this.pre) {
      const PRE = this.pre.width;
      const k = PRE / (2 * LONDON_EXTENT);
      const halfWorld = R / scale;
      const srcX = (LONDON_EXTENT - m.px) * k - halfWorld * k;
      const srcY = (m.pz + LONDON_EXTENT) * k - halfWorld * k;
      const srcW = halfWorld * 2 * k;
      // slight parallax-free crop; edges outside the pre-render simply stay on the background
      try {
        g.drawImage(this.pre, srcX, srcY, srcW, srcW, 0, 0, S, S);
      } catch {
        /* ignore out-of-range source rects */
      }
    } else {
      g.fillStyle = '#151d31';
      g.fillRect(0, 0, S, S);
    }

    // buildings near the player
    for (let i = 0; i < m.buildings.length; i++) {
      const b = m.buildings[i];
      if (b.maxX < m.px - m.range - 20 || b.minX > m.px + m.range + 20 || b.maxZ < m.pz - m.range - 20 || b.minZ > m.pz + m.range + 20) continue;
      g.fillStyle = b.h > 60 ? 'rgba(96,118,180,0.62)' : 'rgba(62,76,118,0.6)';
      const x0 = sx(b.minX);
      const y0 = sy(b.minZ);
      g.fillRect(x0, y0, Math.max(1.4, (b.maxX - b.minX) * scale), Math.max(1.4, (b.maxZ - b.minZ) * scale));
    }

    // peds (tiny dots)
    g.fillStyle = 'rgba(230,230,245,0.5)';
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
        g.fillStyle = c.wrecked ? '#3a3a44' : c.role === 'traffic' ? '#e0e6ff' : '#aab4dc';
        g.fillRect(x - 2, y - 2, 4, 4);
      }
    }

    // GPS route: dark under-stroke for contrast on pale roads, then a glowing pink line, then the destination pin
    if (m.route && m.route.length > 1) {
      g.save();
      g.strokeStyle = 'rgba(8, 6, 20, 0.72)';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = 7.5;
      g.beginPath();
      g.moveTo(sx(m.px), sy(m.pz));
      for (let i = 1; i < m.route.length; i++) g.lineTo(sx(m.route[i].x), sy(m.route[i].z));
      g.stroke();
      g.strokeStyle = '#ff3d8b';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.shadowColor = 'rgba(255,61,139,0.9)';
      g.shadowBlur = 8;
      g.lineWidth = 5.2;
      g.beginPath();
      g.moveTo(sx(m.px), sy(m.pz));
      for (let i = 1; i < m.route.length; i++) g.lineTo(sx(m.route[i].x), sy(m.route[i].z));
      g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = '#ffb3d6';
      g.lineWidth = 1.6;
      g.stroke();
      g.restore();
    }
    if (m.routeTarget) {
      let x = sx(m.routeTarget.x);
      let y = sy(m.routeTarget.z);
      const dx = x - R;
      const dy = y - R;
      const d = Math.hypot(dx, dy);
      const maxD = R - 16;
      if (d > maxD && d > 0.001) {
        x = R + (dx / d) * maxD;
        y = R + (dy / d) * maxD;
      }
      const pulse = 1 + Math.sin(m.time * 5) * 0.14;
      g.fillStyle = '#ff3d8b';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 5.5 * pulse, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, 1.8, 0, Math.PI * 2);
      g.fill();
    }

    // landmark layer (store, job, police, docks, park, dealer, properties) clamped to the rim
    for (let i = 0; i < m.landmarks.length; i++) {
      const lm = m.landmarks[i];
      const style = LANDMARK_STYLE[lm.kind] ?? LANDMARK_STYLE.store;
      let x = sx(lm.x);
      let y = sy(lm.z);
      const dx = x - R;
      const dy = y - R;
      const d = Math.hypot(dx, dy);
      const maxD = R - 18;
      if (d > maxD && d > 0.001) {
        x = R + (dx / d) * maxD;
        y = R + (dy / d) * maxD;
      }
      g.fillStyle = style.color;
      g.strokeStyle = 'rgba(6,8,16,0.9)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(x - 6.5, y - 6.5, 13, 13, 4);
      g.fill();
      g.stroke();
      g.fillStyle = '#08101c';
      g.font = 'bold 9px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(lm.label || style.text, x, y + 0.5);
    }

    // mission markers
    for (let i = 0; i < m.markers.length; i++) {
      const mk = m.markers[i];
      let x = sx(mk.x);
      let y = sy(mk.z);
      const dx = x - R;
      const dy = y - R;
      const d = Math.hypot(dx, dy);
      const maxD = R - 16;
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

    // player arrow: game forward (sin yaw, cos yaw) -> map delta (-sin yaw, cos yaw)
    const rot = Math.PI + m.yaw;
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
    // police flash on the map tile while wanted and still hot (red/blue rim pulse)
    if ((m.wanted ?? 0) > 0 && (m.heat ?? 0) > 0.02) {
      const t = Math.floor(m.time * 3.2) % 2;
      g.strokeStyle = t === 0 ? 'rgba(255, 59, 78, 0.85)' : 'rgba(59, 123, 255, 0.85)';
      g.lineWidth = 7;
      g.beginPath();
      g.roundRect(6, 6, S - 12, S - 12, radius - 5);
      g.stroke();
    }
    g.restore();
    g.restore();

    // rounded rim
    g.strokeStyle = 'rgba(255,255,255,0.2)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(2, 2, S - 4, S - 4, radius);
    g.stroke();
    // north marker, top-right corner
    const nx = S - 27;
    const ny = 27;
    g.fillStyle = 'rgba(9,7,20,0.92)';
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(nx, ny, 11, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff7ab8';
    g.font = 'bold 12px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', nx, ny + 0.5);
  }
}
