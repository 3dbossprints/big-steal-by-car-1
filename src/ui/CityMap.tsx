import { useCallback, useEffect, useRef, useState } from 'react';
import type { Game } from '../game/game';
import { DISTRICTS, LANDMARKS, LONDON_BOUND, coveredArea, districtAt, drivableCells, drivableCoverage, project, roadWayCount, streetNameAt } from '../game/londonGeo';
import { drawLondonBase, LONDON_EXTENT } from '../game/londonMapDraw';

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

const EXTENT = LONDON_EXTENT;

/** Famous landmarks that always get a name label on the map. */
const LABELLED = [
  'Big Ben',
  'Tower Bridge',
  'Tower of London',
  'London Eye',
  'The Shard',
  'The Gherkin',
  "St Paul's Cathedral",
  'Buckingham Palace',
  "Trafalgar Square",
  'Piccadilly Circus',
  'British Museum',
  'Battersea Power Station',
  'Wembley Stadium',
  'The O2',
  'Canary Wharf',
  'Royal Albert Hall',
  'Tate Modern',
  'St Pancras',
  'HMS Belfast',
  'Greenwich Observatory',
  'Abbey Road',
  'Marble Arch',
  'Hyde Park',
  'Regent\u2019s Park',
  'Heathrow Airport',
];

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
 * Full-screen London map. Real OSM roads, the Thames, districts and landmarks inside the
 * M25. Click anywhere to plot a road-following GPS route.
 * Game space has +X = west, so the map mirrors X: screen right = true east, down = south.
 */
export default function CityMap({ game }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  // Pass 11: subtle drivable road-cell overlay (40 m cells, drawn under the roads).
  const [showRoads, setShowRoads] = useState(true);
  const showRoadsRef = useRef(true);
  const cov = drivableCoverage();
  const [hover, setHover] = useState<{ x: number; z: number; where: string } | null>(null);
  const [info, setInfo] = useState<{ route: number | null; district: string; clock: string; owned: number }>({
    route: null,
    district: '',
    clock: '',
    owned: 0,
  });
  const snapRef = useRef<Snap | null>(null);
  const hoverRef = useRef<{ x: number; z: number } | null>(null);
  const viewRef = useRef({ cx: 0, cz: 0, scale: 1, w: 600, h: 600 });
  // cached base map (land, Thames, 160k road chains, names, roundels): rebuilt only when the view changes.
  // With the pass 9 street network a full base redraw is far too heavy for the 5 Hz map tick.
  const baseRef = useRef<{ key: string; cv: HTMLCanvasElement | null }>({ key: '', cv: null });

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
    // real geography: game +X is west, so screen right = -X, south (+Z) down, north (-Z) up
    const sx = (wx: number) => cx - (wx - centerX) * scale;
    const sy = (wz: number) => cy + (wz - centerZ) * scale;
    const cullHalf = Math.max(w, h) / 2 / scale + 30;
    const cull = { minX: centerX - cullHalf, maxX: centerX + cullHalf, minZ: centerZ - cullHalf, maxZ: centerZ + cullHalf };

    const baseKey = `${w}x${h}@${dpr}|${z.toFixed(3)}|${centerX.toFixed(1)}|${centerZ.toFixed(1)}|r${showRoadsRef.current ? 1 : 0}`;
    const cache = baseRef.current;
    if (cache.key === baseKey && cache.cv) {
      g.drawImage(cache.cv, 0, 0, w, h);
    } else {
      if (!cache.cv) cache.cv = document.createElement('canvas');
      const cc = cache.cv;
      if (cc.width !== Math.floor(w * dpr) || cc.height !== Math.floor(h * dpr)) {
        cc.width = Math.floor(w * dpr);
        cc.height = Math.floor(h * dpr);
      }
      const gb = cc.getContext('2d');
      if (gb) {
        gb.setTransform(dpr, 0, 0, dpr, 0, 0);
        gb.clearRect(0, 0, w, h);
        // outer countryside
        const bg = gb.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0e1a2c');
        bg.addColorStop(1, '#080e1a');
        gb.fillStyle = bg;
        gb.fillRect(0, 0, w, h);

        // Driveable-London cells: faint blue where a road is within about 60 m, warm amber on road cells.
        if (showRoadsRef.current) {
          const dc = drivableCells();
          if (dc) {
            const cs = dc.cell;
            const B = dc.bound;
            const ix0 = Math.max(0, Math.floor((cull.minX + B) / cs));
            const ix1 = Math.min(dc.n - 1, Math.floor((cull.maxX + B) / cs));
            const iz0 = Math.max(0, Math.floor((cull.minZ + B) / cs));
            const iz1 = Math.min(dc.n - 1, Math.floor((cull.maxZ + B) / cs));
            for (let pass = 0; pass < 2; pass++) {
              gb.fillStyle = pass === 0 ? 'rgba(96, 170, 255, 0.075)' : 'rgba(255, 190, 70, 0.15)';
              for (let iz = iz0; iz <= iz1; iz++) {
                for (let ix = ix0; ix <= ix1; ix++) {
                  const i = iz * dc.n + ix;
                  const has = dc.mark[i] === 1;
                  if (pass === 0 ? !dc.near[i] || has : !has) continue;
                  const wx0 = ix * cs - B;
                  const wx1 = wx0 + cs;
                  const wz0 = iz * cs - B;
                  const wz1 = wz0 + cs;
                  const xa = Math.min(sx(wx0), sx(wx1));
                  const ya = Math.min(sy(wz0), sy(wz1));
                  gb.fillRect(xa, ya, Math.abs(sx(wx1) - sx(wx0)) + 0.5, Math.abs(sy(wz1) - sy(wz0)) + 0.5);
                }
              }
            }
          }
        }

        // soft outer glow outside the M25 ring
        gb.strokeStyle = 'rgba(90,120,200,0.10)';
        gb.lineWidth = 26;
        gb.strokeRect(sx(-LONDON_BOUND - 26), sy(-LONDON_BOUND - 26), (LONDON_BOUND + 26) * 2 * scale, (LONDON_BOUND + 26) * 2 * scale);

        // London base map: land, parks, Thames, roads, district names, landmarks, station roundels
        drawLondonBase(gb, { sx, sy }, scale, {
          labels: z > 1.05 ? 16 : 10.5,
          boost: 1.85,
          minPx: 1.05,
          cull,
          districtNames: true,
          landmarks: true,
          stations: true,
          frame: false,
          coverage: true,
        });
      }
      cache.key = baseKey;
      g.drawImage(cc, 0, 0, w, h);
    }

    // M25 ring label
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = "800 10px 'Segoe UI', Arial, sans-serif";
    g.fillStyle = 'rgba(170,186,232,0.6)';
    g.fillText('M25 · LONDON ORBITAL', sx(0), sy(-LONDON_BOUND + 16 > centerZ - cullHalf ? -LONDON_BOUND + 16 : -LONDON_BOUND + 16));
    g.fillText('THAMES', sx(project(51.501, -0.118).x), sy(project(51.501, -0.118).z) + 16);

    // faint district tint blobs from the snapshot (data comes from the London district list)
    if (snap.districts && snap.districts.length && z <= 1.05) {
      // nothing extra: the base map already shows district names; keep subtle centroids
    }

    // famous landmark labels
    if (scale > 0.13) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 ${z > 1.05 ? 10 : 8.5}px 'Segoe UI', Arial, sans-serif`;
      g.lineJoin = 'round';
      for (const lm of LANDMARKS) {
        if (!LABELLED.includes(lm.name)) continue;
        const c = project(lm.lat, lm.lon);
        if (c.x < cull.minX || c.x > cull.maxX || c.z < cull.minZ || c.z > cull.maxZ || !isFinite(c.x)) continue;
        const x = sx(c.x), y = sy(c.z) - 7;
        g.strokeStyle = 'rgba(6,8,16,0.9)';
        g.lineWidth = 2.5;
        g.strokeText(lm.name, x, y);
        g.fillStyle = 'rgba(255,224,150,0.92)';
        g.fillText(lm.name, x, y);
      }
    }

    // GPS route
    if (snap.route && snap.route.pts.length > 1) {
      g.save();
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.strokeStyle = '#ff3d8b';
      g.shadowColor = 'rgba(255,61,139,0.85)';
      g.shadowBlur = 12;
      g.lineWidth = Math.max(4.5, 6 * Math.max(0.7, scale * 14));
      g.beginPath();
      g.moveTo(sx(snap.px), sy(snap.pz));
      for (let i = 0; i < snap.route.pts.length; i++) g.lineTo(sx(snap.route.pts[i].x), sy(snap.route.pts[i].z));
      g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = '#ffb3d6';
      g.lineWidth = 1.8;
      g.stroke();
      g.restore();
      const tx = sx(snap.route.target.x);
      const ty = sy(snap.route.target.z);
      g.fillStyle = '#ff3d8b';
      g.strokeStyle = '#fff';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(tx, ty, 8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(tx, ty, 2.6, 0, Math.PI * 2);
      g.fill();
    }

    // cars
    for (const c of snap.cars) {
      if (c.isPlayer) continue;
      const x = sx(c.x);
      const y = sy(c.z);
      if (x < -10 || y < -10 || x > w + 10 || y > h + 10) continue;
      if (c.role === 'police') {
        const flash = Math.floor(((snap.clock % 1) * 60 + performance.now() / 1000) * 4) % 2 === 0;
        g.fillStyle = flash ? '#ff3b4e' : '#3b7bff';
        g.beginPath();
        g.arc(x, y, 4.5, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = c.role === 'traffic' ? '#e0e6ff' : '#8f9bc8';
        g.fillRect(x - 2, y - 2, 4, 4);
      }
    }

    // live / catalogue badges
    const drawn: { x: number; y: number }[] = [];
    const badge = (wx: number, wz: number, title: string, sub: string, color: string, letter: string) => {
      const x = sx(wx);
      const y = sy(wz);
      drawn.push({ x, y });
      g.fillStyle = color;
      g.strokeStyle = 'rgba(6,8,16,0.92)';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(x - 10, y - 10, 20, 20, 6);
      g.fill();
      g.stroke();
      g.fillStyle = '#08101c';
      g.font = "900 11px 'Segoe UI', Arial, sans-serif";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(letter, x, y + 0.5);
      g.font = "700 11px 'Segoe UI', Arial, sans-serif";
      const tw = Math.max(g.measureText(title).width, sub ? g.measureText(sub).width * 0.85 : 0) + 14;
      const ly = y - 22;
      g.fillStyle = 'rgba(8,10,20,0.84)';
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

    const owned = new Set(snap.properties);
    for (const lm of snap.landmarks) {
      if (lm.kind === 'store') {
        const live = snap.liveLandmarks.find((l) => l.kind === 'store');
        if (live && scale > 0.12) badge(live.x, live.z, 'GUNS kiosk', 'Ammo · armour', KIND_COLOR.store, '$');
      } else if (lm.kind === 'dealer') {
        badge(lm.x, lm.z, lm.name, 'Cars for sale', KIND_COLOR.dealer, 'M');
      } else if (lm.kind === 'property') {
        const isOwned = owned.has(lm.id);
        badge(lm.x, lm.z, lm.name, isOwned ? 'Owned · paying rent' : 'Property for sale', isOwned ? KIND_COLOR.propertyOwned : KIND_COLOR.property, isOwned ? '$' : 'H');
      }
    }
    for (const l of snap.liveLandmarks) {
      const x = sx(l.x);
      const y = sy(l.z);
      if (drawn.some((d) => Math.hypot(d.x - x, d.y - y) < 18)) continue;
      if (l.kind === 'police') {
        g.fillStyle = KIND_COLOR.police;
        g.strokeStyle = 'rgba(6,8,16,0.9)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.roundRect(x - 7, y - 7, 14, 14, 4);
        g.fill();
        g.stroke();
        g.fillStyle = '#08101c';
        g.font = "900 9px 'Segoe UI', Arial, sans-serif";
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('P', x, y + 0.5);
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
      g.arc(x, y, 7.5 * pulse, 0, Math.PI * 2);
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

    // player arrow: world forward = (sin yaw, cos yaw) -> screen (sin yaw, cos yaw)
    g.save();
    g.translate(sx(snap.px), sy(snap.pz));
    g.rotate(Math.PI + snap.yaw);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#ff3d8b';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(8.5, 9);
    g.lineTo(0, 4.5);
    g.lineTo(-8.5, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    // compass (north is up)
    const ndx = w - 42;
    const ndy = 42;
    g.fillStyle = 'rgba(9,7,20,0.92)';
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ndx, ndy, 18, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ff7ab8';
    g.font = "900 15px 'Segoe UI', Arial, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', ndx, ndy + 1);

    // scale bar
    const barM = 250;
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
    g.textBaseline = 'alphabetic';
    g.fillText(`${barM} m`, 24 + barPx, h - 24);

    // M25 border tick label, bottom-left corner
    g.font = "800 9px 'Segoe UI', Arial, sans-serif";
    g.fillStyle = 'rgba(170,186,232,0.5)';
    g.textAlign = 'left';
    g.fillText('LONDON INSIDE THE M25', 22, h - 40);
    void DISTRICTS;
  }, []);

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
    const id = window.setInterval(tick, 200);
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
    const wx = v.cx - (px - v.w / 2) / v.scale;
    const wz = v.cz + (py - v.h / 2) / v.scale;
    return { x: wx, z: wz };
  };

  const plot = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wplot = toWorld(e.clientX, e.clientY);
    if (!wplot) return;
    game.plotRoute(wplot.x, wplot.z);
    const s = game.mapSnapshot ? game.mapSnapshot() : null;
    if (s) snapRef.current = s as Snap;
    draw();
  };

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wm = toWorld(e.clientX, e.clientY);
    hoverRef.current = wm;
    if (wm) {
      const d = districtAt(wm.x, wm.z);
      const st = streetNameAt(wm.x, wm.z, 55) || 'Unnamed street';
      setHover({ x: Math.round(wm.x), z: Math.round(wm.z), where: `${d.name} · ${st}` });
    } else setHover(null);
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

  const toggleRoads = () => {
    const next = !showRoads;
    showRoadsRef.current = next;
    setShowRoads(next);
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
          <div className="panel-kicker">London · {info.clock} · {info.district || 'Inside the M25'}</div>
          <h2 className="citymap-title">London Map</h2>
        </div>
        <div className="citymap-actions">
          <button type="button" className="btn ghost sm-btn" onClick={toggleZoom}>
            {zoom > 1.05 ? 'Whole of London' : 'Centre on me'}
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
          <span><i style={{ background: '#ffd166' }} /> Landmark</span>
          <span><i style={{ background: '#ff9f43' }} /> Westminster Motors</span>
          <span><i style={{ background: '#f4e04d' }} /> Property</span>
          <span><i style={{ background: '#2fe37a' }} /> GUNS</span>
          <span><i style={{ background: '#3b82ff' }} /> Police</span>
          <span><i style={{ background: 'rgba(255,190,70,0.55)' }} /> Drivable cells</span>
          <span><i style={{ background: 'transparent', outline: '2px dashed #ffd166', outlineOffset: -1 }} /> Full street zone</span>
        </div>
        <div className="citymap-coverage">
          <div className="cov-head">
            <span className="cov-title">Driveable London</span>
            <button type="button" className={`cov-toggle ${showRoads ? 'on' : ''}`} onClick={toggleRoads} aria-pressed={showRoads}>
              {showRoads ? 'Road cells on' : 'Road cells off'}
            </button>
          </div>
          <div className="cov-grid">
            <div>
              <b>{cov.roadKm.toLocaleString('en-GB')} km</b>
              <span>Roads you can drive</span>
            </div>
            <div>
              <b>{cov.streets.toLocaleString('en-GB')}</b>
              <span>Named streets</span>
            </div>
            <div>
              <b>{Math.round(cov.pctNear * 100)}%</b>
              <span>Inner London within 60 m of a road</span>
            </div>
            <div>
              <b>{Math.round(cov.pctRoad * 100)}%</b>
              <span>Cells with a road in them</span>
            </div>
          </div>
        </div>
        {info.route != null && <div className="citymap-route-chip">Route · {info.route} m · click the map to move it</div>}
        {hover && (
          <div className="citymap-coord">
            <strong>{hover.where}</strong>
            <span>X {hover.x} · Z {hover.z}</span>
          </div>
        )}
      </div>
      <div className="citymap-foot">
        Click anywhere on the map to plot a road-following GPS route over real London streets. The pink line also shows on the minimap and as chevrons on the road in the world. The amber and blue blocks show the driveable street grid: {cov.roadKm.toLocaleString('en-GB')} km of road across {cov.streets.toLocaleString('en-GB')} named streets, with {Math.round(cov.pctNear * 100)}% of inner London within 60 m of a road.
        {info.owned > 0 ? ` You own ${info.owned} propert${info.owned === 1 ? 'y' : 'ies'} paying rent.` : ''} Full street network: {coveredArea().km2} km² of inner London with {roadWayCount().toLocaleString('en-GB')} OSM road ways; A roads, motorways and the M25 run out to the ring. Map data © OpenStreetMap contributors (ODbL).
      </div>
    </div>
  );
}
