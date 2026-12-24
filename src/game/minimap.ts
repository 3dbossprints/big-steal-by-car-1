import { HALF, HIGHWAY_IN, HIGHWAY_OUT, NODES, P, nodePos } from './constants';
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
 * Canvas minimap: north-up (world -Z is up), player-centred.
 * The game camera looks down the left-handed world axes, so the map mirrors X to match
 * what the player sees: world +X is on the RIGHT of the screen when looking along +Z.
 * Map axes: screen right = -X, screen down = +Z.
 */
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
    // dark rounded map tile (Bayday-style rounded square, not a circle)
    const radius = 40;
    g.beginPath();
    g.roundRect(2, 2, S - 4, S - 4, radius);
    g.clip();
    // background: water / far land with a soft top-light gradient
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#101728');
    bg.addColorStop(1, '#070a13');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const scale = (R - 4) / m.range;
    // mirrored X: screen right = world -X, screen down = world +Z
    const sx = (wx: number) => R - (wx - m.px) * scale;
    const sy = (wz: number) => R + (wz - m.pz) * scale;
    const rect = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const x0 = sx(maxX);
      const y0 = sy(minZ);
      g.fillRect(x0, y0, (maxX - minX) * scale, (maxZ - minZ) * scale);
    };

    // city land
    g.fillStyle = '#151b2b';
    rect(-(HALF + 8), HALF + 8, -(HALF + 8), HALF + 8);

    // park block (green) - block (2,4)
    g.fillStyle = '#183f2b';
    rect(-HALF + 2 * P + 12, -HALF + 3 * P - 12, -HALF + 4 * P + 12, -HALF + 5 * P - 12);

    // outer highway loop + the two axis connectors
    g.fillStyle = '#5a6288';
    const hi = HIGHWAY_IN;
    const ho = HIGHWAY_OUT;
    rect(-ho, ho, -ho, -hi);
    rect(-ho, ho, hi, ho);
    rect(-ho, -hi, -hi, hi);
    rect(hi, ho, -hi, hi);
    g.fillStyle = '#3c4364';
    rect(-8, 8, -(hi + 4), -HALF);
    rect(-8, 8, HALF, hi + 4);
    rect(-(hi + 4), -HALF, -8, 8);
    rect(HALF, hi + 4, -8, 8);
    // main grid streets
    g.strokeStyle = '#414969';
    g.lineWidth = Math.max(4, 18 * scale);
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
    g.strokeStyle = 'rgba(255,205,90,0.26)';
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
    for (let i = 0; i < m.buildings.length; i++) {
      const b = m.buildings[i];
      if (b.maxX < m.px - m.range - 20 || b.minX > m.px + m.range + 20 || b.maxZ < m.pz - m.range - 20 || b.minZ > m.pz + m.range + 20) continue;
      g.fillStyle = b.h > 60 ? '#3a4a78' : '#242b44';
      rect(b.minX, b.maxX, b.minZ, b.maxZ);
    }

    // peds (tiny dots)
    g.fillStyle = 'rgba(220,220,235,0.45)';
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
        g.fillStyle = c.wrecked ? '#3a3a44' : c.role === 'traffic' ? '#9aa3c4' : '#69739a';
        g.fillRect(x - 2, y - 2, 4, 4);
      }
    }

    // GPS route: pink line with a soft glow, then the destination pin
    if (m.route && m.route.length > 1) {
      g.save();
      g.strokeStyle = '#ff3d8b';
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.shadowColor = 'rgba(255,61,139,0.9)';
      g.shadowBlur = 8;
      g.lineWidth = 4.5;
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

    // player arrow: world forward = (sin yaw, cos yaw) -> map delta (-sin yaw, cos yaw)
    // arrow at rotation 0 points up (0,-1); rotating by (PI + yaw) gives (-sin yaw, cos yaw)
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
