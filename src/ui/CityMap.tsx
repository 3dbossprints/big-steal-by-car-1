import { useCallback, useEffect, useRef, useState } from 'react';
import { HALF, HIGHWAY_IN, HIGHWAY_OUT, NODES, P, nodePos } from '../game/constants';
import type { Game } from '../game/game';

interface Props {
  game: Game;
}

interface Snap {
  city: string;
  half: number;
  block: number;
  districts: { id: string; name: string; x0: number; z0: number; x1: number; z1: number; color: string }[];
  landmarks: { id: string; name: string; kind: string; x: number; z: number; note?: string }[];
  px: number;
  pz: number;
  yaw: number;
  inCar: boolean;
  cars: { x: number; z: number; yaw: number; role: string; isPlayer: boolean }[];
  markers: { x: number; z: number; color: string }[];
  liveLandmarks: { x: number; z: number; kind: string; label: string }[];
  route: { target: { x: number; z: number }; pts: { x: number; z: number }[]; dist: number } | null;
  properties: string[];
  clock: number;
  district: string;
  wanted: number;
}

const EXTENT = HALF + 64; // world half-extent shown on the city-wide map (ring road included)

const MARKER_COLOR: Record<string, string> = {
  yellow: '#ffcc38',
  green: '#45ff8e',
  blue: '#4db8ff',
  purple: '#c766ff',
  red: '#ff4d5a',
};

const KIND_COLOR: Record<string, string> = {
  store: '#2fe37a',
  dealer: '#ff9f43',
  property: '#f4e04d',
  propertyOwned: '#9dff6b',
  police: '#3b82ff',
  docks: '#28c7d8',
  park: '#5bd66f',
  job: '#ffcc38',
};

function fmtClock(h: number): string {
  const v = ((h % 24) + 24) % 24;
  const hh = Math.floor(v);
  const mm = Math.floor((v - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Full-screen city map. Click anywhere to plot a road-following GPS route.
 * Same axis convention as the minimap: screen right = world -X, screen down = world +Z.
 */
export default function CityMap({ game }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const [hover, setHover] = useState<{ x: number; z: number } | null>(null);
  const [info, setInfo] = useState<{ route: number | null; district: string; clock: string; owned: number }>({
    route: null,
    district: '',
    clock: '',
    owned: 0,
  });
  const snapRef = useRef<Snap | null>(null);
  const viewRef = useRef({ cx: 0, cz: 0, scale: 1, w: 600, h: 600 });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const snap = snapRef.current;
    if (!canvas || !wrap || !snap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const g = canvas.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const z = zoomRef.current;
    const span = (2 * EXTENT) / z;
    const scale = Math.min(w, h) / span;
    const centerX = z > 1.05 ? snap.px : 0;
    const centerZ = z > 1.05 ? snap.pz : 0;
    const cx = w / 2;
    const cy = h / 2;
    viewRef.current = { cx: centerX, cz: centerZ, scale, w, h };
    const sx = (wx: number) => cx - (wx - centerX) * scale;
    const sy = (wz: number) => cy + (wz - centerZ) * scale;
    const rectW = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      g.fillRect(sx(maxX), sy(minZ), (maxX - minX) * scale, (maxZ - minZ) * scale);
    };

    // water / far land
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f1b33');
    bg.addColorStop(1, '#070c18');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // faint water wave lines
    g.strokeStyle = 'rgba(90,160,220,0.07)';
    g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const yy = ((i * 97 + 30) % h) + 0.5;
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(w * 0.3, yy - 8, w * 0.6, yy + 8, w, yy - 2);
      g.stroke();
    }

    // city land
    g.fillStyle = '#182036';
    rectW(-(HALF + 10), HALF + 10, -(HALF + 10), HALF + 10);

    // district tints
    for (const d of snap.districts) {
      g.save();
      g.globalAlpha = 0.34;
      g.fillStyle = d.color || '#334466';
      rectW(d.x0, d.x1, d.z0, d.z1);
      g.restore();
    }

    // park
    g.fillStyle = '#1c4a32';
    rectW(-HALF + 2 * P + 12, -HALF + 3 * P - 12, -HALF + 4 * P + 12, -HALF + 5 * P - 12);

    // ring highway + connectors
    g.fillStyle = '#4d567d';
    const hi = HIGHWAY_IN;
    const ho = HIGHWAY_OUT;
    rectW(-ho, ho, -ho, -hi);
    rectW(-ho, ho, hi, ho);
    rectW(-ho, -hi, -hi, hi);
    rectW(hi, ho, -hi, hi);
    g.fillStyle = '#343c5e';
    rectW(-8, 8, -(hi + 4), -HALF);
    rectW(-8, 8, HALF, hi + 4);
    rectW(-(hi + 4), -HALF, -8, 8);
    rectW(HALF, hi + 4, -8, 8);

    // grid streets
    g.strokeStyle = '#3d466b';
    g.lineWidth = Math.max(4, 17 * scale);
    g.beginPath();
    for (let k = 0; k < NODES; k++) {
      const c = nodePos(k);
      g.moveTo(sx(c), sy(-HALF - 8));
      g.lineTo(sx(c), sy(HALF + 8));
      g.moveTo(sx(-HALF - 8), sy(c));
      g.lineTo(sx(HALF + 8), sy(c));
    }
    g.stroke();
    // dashed centre lines
    g.strokeStyle = 'rgba(255,205,90,0.28)';
    g.lineWidth = 1;
    g.setLineDash([6, 8]);
    g.beginPath();
    for (let k = 0; k < NODES; k++) {
      const c = nodePos(k);
      g.moveTo(sx(c), sy(-HALF));
      g.lineTo(sx(c), sy(HALF));
      g.moveTo(sx(-HALF), sy(c));
      g.lineTo(sx(HALF), sy(c));
    }
    g.stroke();
    g.setLineDash([]);

    // district names
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const d of snap.districts) {
      const mx = (d.x0 + d.x1) / 2;
      const mz = (d.z0 + d.z1) / 2;
      const px = sx(mx);
      const py = sy(mz) - 26 * Math.max(0.7, scale * 16);
      g.font = `800 ${Math.max(9, Math.min(15, 9 + scale * 6))}px 'Segoe UI', Arial, sans-serif`;
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.strokeStyle = 'rgba(6,8,16,0.8)';
      g.lineWidth = 3;
      g.strokeText(d.name.toUpperCase(), px, py);
      g.fillText(d.name.toUpperCase(), px, py);
    }

    // GPS route
    if (snap.route && snap.route.pts.length > 1) {
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.strokeStyle = '#ff3d8b';
      g.shadowColor = 'rgba(255,61,139,0.85)';
      g.shadowBlur = 12;
      g.lineWidth = Math.max(5, 7 * Math.max(0.7, scale * 14));
      g.beginPath();
      g.moveTo(sx(snap.px), sy(snap.pz));
      for (let i = 0; i < snap.route.pts.length; i++) g.lineTo(sx(snap.route.pts[i].x), sy(snap.route.pts[i].z));
      g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = '#ffb3d6';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
      // destination pin
      const tx = sx(snap.route.target.x);
      const ty = sy(snap.route.target.z);
      g.fillStyle = '#ff3d8b';
      g.strokeStyle = '#fff';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(tx, ty, 9, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(tx, ty, 3, 0, Math.PI * 2);
      g.fill();
    }

    // cars
    for (const c of snap.cars) {
      if (c.isPlayer) continue;
      const x = sx(c.x);
      const y = sy(c.z);
      if (c.role === 'police') {
        const flash = Math.floor(((snap.clock % 1) * 60 + performance.now() / 1000) * 4) % 2 === 0;
        g.fillStyle = flash ? '#ff3b4e' : '#3b7bff';
        g.beginPath();
        g.arc(x, y, 4.5, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = c.role === 'traffic' ? '#9aa3c4' : '#6b759c';
        g.fillRect(x - 2.5, y - 2.5, 5, 5);
      }
    }

    // landmarks: map-data landmarks first, then live ones (store, job, police...) that are not duplicates
    const drawn: { x: number; y: number }[] = [];
    const badge = (wx: number, wz: number, title: string, sub: string, color: string, letter: string) => {
      const x = sx(wx);
      const y = sy(wz);
      drawn.push({ x, y });
      g.fillStyle = color;
      g.strokeStyle = 'rgba(6,8,16,0.92)';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x - 11, y - 11, 22, 22, 7);
      g.fill();
      g.stroke();
      g.fillStyle = '#08101c';
      g.font = "900 12px 'Segoe UI', Arial, sans-serif";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(letter, x, y + 0.5);
      // label
      g.font = "700 11px 'Segoe UI', Arial, sans-serif";
      const tw = Math.max(g.measureText(title).width, sub ? g.measureText(sub).width * 0.85 : 0) + 14;
      const ly = y - 22;
      g.fillStyle = 'rgba(8,10,20,0.82)';
      g.beginPath();
      g.roundRect(x - tw / 2, ly - 12, tw, sub ? 27 : 17, 6);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(title, x, ly - 3);
      if (sub) {
        g.fillStyle = color;
        g.font = "700 9px 'Segoe UI', Arial, sans-serif";
        g.fillText(sub, x, ly + 8);
      }
    };

    // districts landmarks from the map data (dealer + properties + anything else)
    const owned = new Set(snap.properties);
    for (const lm of snap.landmarks) {
      if (lm.kind === 'store') {
        const live = snap.liveLandmarks.find((l) => l.kind === 'store');
        if (live) badge(live.x, live.z, lm.name, '', KIND_COLOR.store, '$');
      } else if (lm.kind === 'dealer') {
        badge(lm.x, lm.z, lm.name, 'Cars for sale', KIND_COLOR.dealer, 'M');
      } else if (lm.kind === 'property') {
        const isOwned = owned.has(lm.id);
        badge(lm.x, lm.z, lm.name, isOwned ? 'Owned · paying rent' : 'Property for sale', isOwned ? KIND_COLOR.propertyOwned : KIND_COLOR.property, isOwned ? '$' : 'H');
      }
    }
    // live landmarks (job, police, docks, park, store) when far from an existing badge
    for (const l of snap.liveLandmarks) {
      const x = sx(l.x);
      const y = sy(l.z);
      if (drawn.some((d) => Math.hypot(d.x - x, d.y - y) < 18)) continue;
      const color = KIND_COLOR[l.kind] ?? '#9aa3c4';
      const name = l.kind === 'job' ? 'Job marker' : l.kind === 'police' ? 'Police' : l.kind === 'docks' ? 'Harbor Docks' : l.kind === 'park' ? 'Central Park' : l.kind === 'store' ? 'GUNS kiosk' : '';
      if (l.kind === 'store') {
        badge(l.x, l.z, 'GUNS kiosk', 'Ammo · armour', color, '$');
      } else {
        g.fillStyle = color;
        g.strokeStyle = 'rgba(6,8,16,0.9)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#08101c';
        g.font = "900 9px 'Segoe UI', Arial, sans-serif";
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(l.label, x, y + 0.5);
        if (name && scale > 0.45) {
          g.font = "700 10px 'Segoe UI', Arial, sans-serif";
          g.fillStyle = 'rgba(255,255,255,0.82)';
          g.strokeStyle = 'rgba(6,8,16,0.85)';
          g.lineWidth = 3;
          g.strokeText(name, x, y + 18);
          g.fillText(name, x, y + 18);
        }
      }
    }

    // mission markers
    for (const mk of snap.markers) {
      const x = sx(mk.x);
      const y = sy(mk.z);
      const col = MARKER_COLOR[mk.color] ?? '#ffcc38';
      const pulse = 1 + Math.sin(performance.now() / 180) * 0.16;
      g.fillStyle = col;
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, 8 * pulse, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // hover crosshair
    if (hoverRef.current) {
      const hx = sx(hoverRef.current.x);
      const hy = sy(hoverRef.current.z);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(hx - 9, hy);
      g.lineTo(hx + 9, hy);
      g.moveTo(hx, hy - 9);
      g.lineTo(hx, hy + 9);
      g.stroke();
    }

    // player arrow
    g.save();
    g.translate(sx(snap.px), sy(snap.pz));
    g.rotate(Math.PI + snap.yaw);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#ff3d8b';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(9, 10);
    g.lineTo(0, 5);
    g.lineTo(-9, 10);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    // compass (north is up)
    const nx = w - 42;
    const ny = 42;
    g.fillStyle = 'rgba(9,7,20,0.92)';
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(nx, ny, 18, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff7ab8';
    g.font = "900 15px 'Segoe UI', Arial, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', nx, ny + 1);

    // scale bar
    const barM = 100;
    const barPx = barM * scale;
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(22, h - 24);
    g.lineTo(22 + barPx, h - 24);
    g.moveTo(22, h - 29);
    g.lineTo(22, h - 19);
    g.moveTo(22 + barPx, h - 29);
    g.lineTo(22 + barPx, h - 19);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.font = "700 10px 'Segoe UI', Arial, sans-serif";
    g.textAlign = 'left';
    g.fillText(`${barM} m`, 24 + barPx, h - 24);
  }, []);

  const hoverRef = useRef<{ x: number; z: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = () => {
      if (!alive) return;
      const s = game.mapSnapshot ? game.mapSnapshot() : null;
      if (s) {
        snapRef.current = s as Snap;
        setInfo({ route: s.route ? s.route.dist : null, district: s.district || '', clock: fmtClock(s.clock || 0), owned: (s.properties || []).length });
        draw();
      }
    };
    tick();
    const id = window.setInterval(tick, 180);
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener('resize', onResize);
    };
  }, [game, draw]);

  const toWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const v = viewRef.current;
    const wx = v.cx - (px - v.cx) / v.scale;
    const wz = v.cz + (py - v.h / 2) / v.scale;
    return { x: wx, z: wz };
  };

  const plot = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const w = toWorld(e.clientX, e.clientY);
    if (!w) return;
    game.plotRoute(w.x, w.z);
    const s = game.mapSnapshot ? game.mapSnapshot() : null;
    if (s) snapRef.current = s as Snap;
    draw();
  };

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const w = toWorld(e.clientX, e.clientY);
    hoverRef.current = w;
    setHover(w ? { x: Math.round(w.x), z: Math.round(w.z) } : null);
    draw();
  };

  const onLeave = () => {
    hoverRef.current = null;
    setHover(null);
    draw();
  };

  const toggleZoom = () => {
    const next = zoom > 1.05 ? 1 : 2.2;
    zoomRef.current = next;
    setZoom(next);
    draw();
  };

  const clear = () => {
    game.clearRoute();
    const s = game.mapSnapshot ? game.mapSnapshot() : null;
    if (s) snapRef.current = s as Snap;
    draw();
  };

  return (
    <div className="citymap-wrap">
      <div className="citymap-head">
        <div>
          <div className="panel-kicker">Sunset City · {info.clock} · {info.district || 'City wide'}</div>
          <h2 className="citymap-title">Sunset City Map</h2>
        </div>
        <div className="citymap-actions">
          <button type="button" className="btn ghost sm-btn" onClick={toggleZoom}>
            {zoom > 1.05 ? 'City view' : 'Centre on me'}
          </button>
          <button type="button" className="btn ghost sm-btn" onClick={clear} disabled={info.route == null}>
            Clear route
          </button>
          <button type="button" className="btn primary sm-btn" onClick={() => game.closeMap()}>
            Close · Esc
          </button>
        </div>
      </div>
      <div className="citymap-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="citymap-canvas"
          onMouseDown={(e) => {
            if (e.button === 0) plot(e);
          }}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
        />
        <div className="citymap-legend">
          <span><i style={{ background: '#ff3d8b' }} /> GPS route</span>
          <span><i style={{ background: '#ff9f43' }} /> Sunset Motors</span>
          <span><i style={{ background: '#f4e04d' }} /> Property</span>
          <span><i style={{ background: '#2fe37a' }} /> GUNS</span>
          <span><i style={{ background: '#3b82ff' }} /> Police</span>
        </div>
        {info.route != null && <div className="citymap-route-chip">Route · {info.route} m · click the map to move it</div>}
        {hover && (
          <div className="citymap-coord">
            X {hover.x} · Z {hover.z}
          </div>
        )}
      </div>
      <div className="citymap-foot">
        Click anywhere on the map to plot a road-following GPS route. The pink line also shows on the minimap and as chevrons on the road in the world.
        {info.owned > 0 ? ` You own ${info.owned} propert${info.owned === 1 ? 'y' : 'ies'} paying rent.` : ''}
      </div>
    </div>
  );
}
