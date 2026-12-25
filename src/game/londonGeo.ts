/* London geography: projection, real districts, landmarks, parks, tube stations and the
 * OpenStreetMap road graph (data (c) OpenStreetMap contributors, ODbL 1.0).
 * World coordinates are in GAME space: +X = WEST, +Z = south (the renderer mirrors X, so on
 * screen east is right when facing north). 1 unit ~ 1 m visually; positions are condensed
 * from real latitude/longitude so the M25 ring fits the playable world. */
import type { Rng } from './rng';

export const LAT0 = 51.5074;
export const LON0 = -0.1278;
export const K = 4200;
const COS = Math.cos((LAT0 * Math.PI) / 180);
/** Half extent of the London ground plane. */
export const LONDON_HALF = 1500;
/** Hard play boundary (just outside the M25 ring road). */
export const LONDON_BOUND = 1125;

export function project(lat: number, lon: number): { x: number; z: number } {
  // negated X: game +X is west, so the engine's X-mirrored render shows real east on the right
  return { x: -(lon - LON0) * COS * K, z: -(lat - LAT0) * K };
}

export interface LondonMapData {
  v: number;
  lat0: number;
  lon0: number;
  k: number;
  ways?: number;
  /** bbox of the full street network in file space [minX, minZ, maxX, maxZ] */
  cover?: [number, number, number, number];
  coverKm2?: number;
  node: number[];
  road: { p: number[]; w: number; c: number; n: number }[];
  names: string[];
  thames: number[][];
  stations: [number, number, string, number][];
  bld: { p: number[]; h: number }[];
}

/* ------------------------------ districts ------------------------------ */

export interface DistrictDef {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** 0 = Central London core, 1 = inner London, 2 = outer town */
  tier: number;
  blurb: string;
}

const D = (id: string, name: string, lat: number, lon: number, tier: number, blurb = ''): DistrictDef => ({ id, name, lat, lon, tier, blurb });

export const DISTRICTS: DistrictDef[] = [
  D('westminster', 'Westminster', 51.4995, -0.135, 0, 'Government, Big Ben and the Abbey'),
  D('soho', 'Soho', 51.5136, -0.1362, 0, 'Neon, record shops and late bars'),
  D('city', 'City of London', 51.5155, -0.0922, 0, 'The Square Mile: banks and towers'),
  D('coventgarden', 'Covent Garden', 51.5117, -0.124, 0, 'Street performers and the market hall'),
  D('trafalgar', 'Trafalgar Square', 51.508, -0.1281, 0, 'Nelson\u2019s Column and the National Gallery'),
  D('piccadilly', 'Piccadilly Circus', 51.51, -0.134, 0, 'Screens, crowds and the Eros statue'),
  D('mayfair', 'Mayfair', 51.5095, -0.1476, 0, 'Tailors, hotels and hedge funds'),
  D('marylebone', 'Marylebone', 51.5225, -0.154, 0, 'Baker Street and quiet Georgian squares'),
  D('kingscross', "King's Cross", 51.5308, -0.1238, 0, 'St Pancras, the canal and the redeveloped yards'),
  D('waterloo', 'Waterloo', 51.5045, -0.114, 0, 'South Bank and the London Eye'),
  D('southwark', 'Southwark', 51.5035, -0.09, 0, 'Borough Market and Tate Modern'),
  D('towerhill', 'Tower Hill', 51.51, -0.0767, 0, 'Tower of London and Tower Bridge'),
  D('paddington', 'Paddington', 51.5154, -0.1755, 0, 'Station, canal and hospital'),
  D('kensington', 'Kensington', 51.4991, -0.194, 0, 'Museums, gardens and embassies'),
  D('chelsea', 'Chelsea', 51.4875, -0.168, 0, 'King\u2019s Road and the river walk'),
  D('hammersmith', 'Hammersmith', 51.4925, -0.224, 1, 'Busy west London transport hub'),
  D('nottinghill', 'Notting Hill', 51.5152, -0.205, 1, 'Portobello Road and painted terraces'),
  D('camden', 'Camden Town', 51.539, -0.1426, 0, 'Markets, locks and live music'),
  D('islington', 'Islington', 51.5416, -0.1022, 0, 'Upper Street and the Angel'),
  D('shoreditch', 'Shoreditch', 51.5265, -0.0785, 0, 'Street art, tech offices and bars'),
  D('hackney', 'Hackney', 51.545, -0.0553, 1, 'Warehouses, parks and canals'),
  D('dalston', 'Dalston', 51.546, -0.075, 1, 'Nightlife and the Rio cinema'),
  D('canarywharf', 'Canary Wharf', 51.5049, -0.0205, 0, 'Docklands banking towers'),
  D('greenwich', 'Greenwich', 51.4826, -0.0077, 1, 'The Cutty Sark, park and Meridian'),
  D('stratford', 'Stratford', 51.5416, -0.0042, 1, 'Olympic Park and Westfield'),
  D('brixton', 'Brixton', 51.4613, -0.1156, 1, 'Brixton Village and Electric Avenue'),
  D('peckham', 'Peckham', 51.474, -0.069, 1, 'Rye Lane and the car wash'),
  D('clapham', 'Clapham', 51.464, -0.138, 1, 'The Common and the High Street'),
  D('battersea', 'Battersea', 51.4778, -0.1475, 1, 'Power Station and the park'),
  D('fulham', 'Fulham', 51.48, -0.199, 1, 'Craven Cottage and the river'),
  D('richmond', 'Richmond', 51.4613, -0.3037, 2, 'Hill, park and riverside pubs'),
  D('wimbledon', 'Wimbledon', 51.4215, -0.2065, 2, 'Tennis and the common'),
  D('kingston', 'Kingston upon Thames', 51.4123, -0.3007, 2, 'Market town on the river'),
  D('croydon', 'Croydon', 51.3762, -0.0982, 2, 'South London\u2019s biggest town centre'),
  D('bromley', 'Bromley', 51.406, 0.0135, 2, 'Bromley South and the Glades'),
  D('lewisham', 'Lewisham', 51.445, -0.02, 2, 'Market and DLR interchange'),
  D('wembley', 'Wembley', 51.5528, -0.2955, 2, 'Stadium and the arch'),
  D('ealing', 'Ealing', 51.513, -0.308, 2, 'West London borough and film studios'),
  D('hounslow', 'Hounslow', 51.4673, -0.361, 2, 'West London high street'),
  D('uxbridge', 'Uxbridge', 51.546, -0.478, 2, 'End of the Metropolitan line'),
  D('watford', 'Watford', 51.6565, -0.3903, 2, 'Hertfordshire town inside the M25'),
  D('enfield', 'Enfield', 51.6523, -0.08, 2, 'North London town centre'),
  D('barnet', 'Barnet', 51.6529, -0.2, 2, 'Barnet Hill and High Street'),
  D('woodgreen', 'Wood Green', 51.5975, -0.109, 2, 'Shopping street and Alexandra Palace'),
  D('romford', 'Romford', 51.5768, 0.18, 2, 'East London market town'),
  D('ilford', 'Ilford', 51.559, 0.085, 2, 'Redbridge high street'),
  D('dartford', 'Dartford', 51.4463, 0.216, 2, 'Kent town by the QEII bridge'),
  D('sutton', 'Sutton', 51.361, -0.194, 2, 'South London suburb'),
  D('walthamstow', 'Walthamstow', 51.586, -0.02, 2, 'Market and the William Morris gallery'),
  D('hayes', 'Hayes', 51.51, -0.42, 2, 'West London industrial town'),
  D('harrow', 'Harrow', 51.58, -0.335, 2, 'Hill and the famous school'),
  D('beckenham', 'Beckenham', 51.408, -0.03, 2, 'Bromley borough town'),
  D('edmonton', 'Edmonton', 51.615, -0.07, 2, 'North London high street'),
  D('chiswick', 'Chiswick', 51.4925, -0.268, 2, 'Riverside and the Hogarth roundabout'),
  D('woolwich', 'Woolwich', 51.491, 0.065, 2, 'Arsenal and the ferry'),
];

export function districtAt(x: number, z: number): DistrictDef {
  let best = DISTRICTS[0];
  let bestS = 1e9;
  for (const d of DISTRICTS) {
    const p = project(d.lat, d.lon);
    const dist = Math.hypot(p.x - x, p.z - z);
    // small districts in the centre have tighter catch areas
    const s = dist / (d.tier === 0 ? 1.25 : d.tier === 1 ? 1 : 1.6);
    if (s < bestS) {
      bestS = s;
      best = d;
    }
  }
  return best;
}

/* ------------------------------ landmarks ------------------------------ */

export interface LandmarkDef {
  id: string;
  name: string;
  lat: number;
  lon: number;
  kind: 'landmark' | 'stadium' | 'airport' | 'bridge' | 'station';
}

const L = (id: string, name: string, lat: number, lon: number, kind: LandmarkDef['kind'] = 'landmark'): LandmarkDef => ({ id, name, lat, lon, kind });

export const LANDMARKS: LandmarkDef[] = [
  L('bigben', 'Big Ben & Parliament', 51.5007, -0.1246),
  L('towerbridge', 'Tower Bridge', 51.5055, -0.0754, 'bridge'),
  L('tower', 'Tower of London', 51.5081, -0.0759),
  L('eye', 'London Eye', 51.5033, -0.1195),
  L('shard', 'The Shard', 51.5045, -0.0865),
  L('gherkin', 'The Gherkin', 51.5145, -0.0803),
  L('stpauls', "St Paul's Cathedral", 51.5138, -0.0984),
  L('buckingham', 'Buckingham Palace', 51.5014, -0.1419),
  L('trafalgar', "Trafalgar Square & Nelson's Column", 51.508, -0.1281),
  L('piccadilly', 'Piccadilly Circus', 51.51, -0.134),
  L('museum', 'British Museum', 51.5194, -0.127),
  L('battersea', 'Battersea Power Station', 51.4817, -0.1442),
  L('wembley', 'Wembley Stadium', 51.556, -0.2796, 'stadium'),
  L('o2', 'The O2', 51.503, 0.0032, 'stadium'),
  L('canarywharf', 'Canary Wharf', 51.5049, -0.0205),
  L('bishopsgate', '22 Bishopsgate & City Towers', 51.514, -0.0831),
  L('albert', 'Royal Albert Hall', 51.5009, -0.1774),
  L('tate', 'Tate Modern', 51.5076, -0.0994),
  L('stpancras', 'St Pancras Renaissance Hotel', 51.5313, -0.126, 'station'),
  L('belfast', 'HMS Belfast', 51.5066, -0.0815),
  L('observatory', 'Royal Observatory Greenwich', 51.4769, -0.0005),
  L('abbeyroad', 'Abbey Road Studios', 51.532, -0.177),
  L('stamford', 'Stamford Bridge', 51.4817, -0.191, 'stadium'),
  L('emirates', 'Emirates Stadium', 51.5549, -0.1084, 'stadium'),
  L('spurs', 'Tottenham Hotspur Stadium', 51.6043, -0.0665, 'stadium'),
  L('lords', "Lord's Cricket Ground", 51.5294, -0.1727, 'stadium'),
  L('heathrow', 'Heathrow Airport', 51.47, -0.4543, 'airport'),
  L('londoncity', 'London City Airport', 51.5053, 0.0553, 'airport'),
  L('crystalpalace', 'Crystal Palace Transmitter', 51.424, -0.0755),
  L('marblearch', 'Marble Arch', 51.513, -0.1589),
  L('admiralty', 'Admiralty Arch', 51.5067, -0.1286),
  L('nationalgallery', 'National Gallery', 51.5089, -0.1283),
  L('sciencemuseum', 'Science Museum', 51.4978, -0.1745),
  L('cutty', 'Cutty Sark', 51.4826, -0.0096),
  L('royaldocks', 'Royal Docks', 51.5075, 0.047),
  L('palace', 'Crystal Palace Park', 51.421, -0.07),
  L('alexandra', 'Alexandra Palace', 51.594, -0.13),
];

/* ------------------------------ parks ------------------------------ */

export interface ParkDef {
  name: string;
  lat: number;
  lon: number;
  /** half-size in world units along X (east-west) and Z (north-south) */
  rx: number;
  rz: number;
}

const PK = (name: string, lat: number, lon: number, rx: number, rz: number): ParkDef => ({ name, lat, lon, rx, rz });

export const PARKS: ParkDef[] = [
  PK('Hyde Park', 51.5073, -0.1657, 15, 8.5),
  PK('Kensington Gardens', 51.5075, -0.179, 6.5, 7),
  PK('Regent\u2019s Park', 51.5313, -0.1567, 10, 8),
  PK('Primrose Hill', 51.541, -0.16, 5, 4),
  PK('Hampstead Heath', 51.561, -0.162, 16, 11),
  PK('Victoria Park', 51.5365, -0.04, 9, 5.5),
  PK('London Fields', 51.541, -0.06, 5.5, 4),
  PK('Greenwich Park', 51.4769, -0.0015, 9, 8),
  PK('Blackheath', 51.47, 0.002, 11, 4.5),
  PK('Richmond Park', 51.442, -0.273, 22, 13),
  PK('Bushy Park', 51.418, -0.34, 15, 9),
  PK('Wimbledon Common', 51.434, -0.232, 11, 9),
  PK('Clapham Common', 51.46, -0.153, 8.5, 4.5),
  PK('Battersea Park', 51.4795, -0.151, 8, 4.5),
  PK('Brockwell Park', 51.449, -0.105, 6, 4.5),
  PK('Dulwich Park', 51.443, -0.083, 6.5, 4.5),
  PK('Crystal Palace Park', 51.421, -0.07, 9, 7),
  PK('Alexandra Park', 51.594, -0.13, 8, 6),
  PK('Finsbury Park', 51.57, -0.103, 6, 4),
  PK('Hackney Marshes', 51.548, -0.035, 10, 5),
  PK('Queen Elizabeth Olympic Park', 51.546, -0.017, 10, 6),
  PK('Burgess Park', 51.483, -0.086, 7, 4),
  PK('Southwark Park', 51.494, -0.055, 5, 4),
  PK('Holland Park', 51.502, -0.204, 4.5, 3.2),
  PK('Osterley Park', 51.4875, -0.345, 10, 6),
  PK('Trent Park', 51.662, -0.12, 13, 9),
  PK('Epping Forest', 51.66, 0.04, 19, 9),
  PK('Lee Valley', 51.61, -0.02, 6, 14),
  PK('Walthamstow Wetlands', 51.586, -0.06, 8, 5.5),
  PK('Hilly Fields', 51.464, -0.03, 4, 3),
  PK('Cannon Hill Common', 51.418, -0.228, 5, 3.5),
  PK('Broomfield Park', 51.62, -0.11, 5, 3.5),
  PK("King George's Park", 51.448, -0.187, 5.5, 3),
  PK('Ravenscourt Park', 51.496, -0.238, 4, 2.6),
  PK('Gunnersbury Park', 51.498, -0.288, 6, 4),
];

/* ------------------------------ runtime map + graph ------------------------------ */

export interface RoadChain {
  pts: { x: number; z: number }[];
  w: number;
  cls: number;
  name: string;
  len: number;
  /** cumulative distance at each point */
  cum: number[];
  a: number;
  b: number;
}

export interface EdgeRef {
  ci: number;
  si: number;
  t: number;
  x: number;
  z: number;
  dist: number;
  yaw: number;
  w: number;
  cls: number;
}

let data: LondonMapData | null = null;
let chains: RoadChain[] = [];
let segHash = new Map<number, number[]>(); // cell -> chain indices
let graphNodes: { x: number; z: number }[] = [];
let graphAdj: { to: number; ci: number; dir: 1 | -1; len: number }[][] = [];
let graphHash = new Map<number, number[]>();
let signalSet = new Set<number>();
let signalList: number[] = [];
let texts: Record<string, string> = ((globalThis as any).__gvhText ||= {});

const CELL = 20;
const cellKey = (cx: number, cz: number) => (cx + 2048) * 4096 + (cz + 2048);
const cellOf = (v: number) => Math.floor(v / CELL);

export function hasLondonMap(): boolean {
  return data !== null;
}

export function setLondonMapText(text: string) {
  texts['/assets/map/london.json'] = text;
}

/** Decode the London map JSON (from the preload cache when present) and build the road graph. */
export async function primeLondonMap(): Promise<boolean> {
  if (data) return true;
  let text = texts['/assets/map/london.json'];
  if (!text) {
    try {
      const res = await fetch('/assets/map/london.json', { cache: 'default' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      text = await res.text();
      texts['/assets/map/london.json'] = text;
    } catch {
      return false;
    }
  }
  try {
    buildGraph(JSON.parse(text) as LondonMapData);
    return true;
  } catch {
    return false;
  }
}

function buildGraph(d: LondonMapData) {
  data = d;
  // The JSON stores real geography (+X = east). Mirror X once into game space so the
  // renderer (which mirrors X) displays London the right way round.
  for (let i = 0; i < d.node.length; i += 2) d.node[i] = -d.node[i];
  for (const w of d.thames) for (let i = 0; i < w.length; i += 2) w[i] = -w[i];
  for (const st of d.stations) st[0] = -st[0];
  for (const b of d.bld) for (let i = 0; i < b.p.length; i += 2) b.p[i] = -b.p[i];
  // cover box is stored raw [minX, minZ, maxX, maxZ]; mirror X and keep min/max ordered
  let coverGame: [number, number, number, number] | null = null;
  if (d.cover) {
    const [x0, z0, x1, z1] = d.cover;
    coverGame = [-x1, z0, -x0, z1];
  }
  const N = d.node.length / 2;
  chains = [];
  segHash = new Map();
  for (let ri = 0; ri < d.road.length; ri++) {
    const r = d.road[ri];
    const pts: { x: number; z: number }[] = [];
    for (const ni of r.p) pts.push({ x: d.node[ni * 2], z: d.node[ni * 2 + 1] });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const ci = chains.length;
    chains.push({
      pts,
      w: r.w,
      cls: r.c,
      name: r.n >= 0 && r.n < d.names.length ? d.names[r.n] : '',
      len: cum[cum.length - 1],
      cum,
      a: r.p[0],
      b: r.p[r.p.length - 1],
    });
    // index every segment into its start cell
    const seenCells = new Set<number>();
    for (let si = 0; si + 1 < pts.length; si++) {
      const k = cellKey(cellOf(pts[si].x), cellOf(pts[si].z));
      if (!seenCells.has(k)) {
        seenCells.add(k);
        let list = segHash.get(k);
        if (!list) segHash.set(k, (list = []));
        list.push(ci);
      }
    }
  }
  // routing graph: endpoint node ids -> compact indices
  const epMap = new Map<number, number>();
  graphNodes = [];
  const epIdx = (nodeId: number) => {
    let g = epMap.get(nodeId);
    if (g === undefined) {
      g = graphNodes.length;
      epMap.set(nodeId, g);
      graphNodes.push({ x: d.node[nodeId * 2], z: d.node[nodeId * 2 + 1] });
    }
    return g;
  };
  for (const c of chains) {
    // footways and paths (cls 7) are drawn but are not part of the driving graph
    if (c.cls >= 7) { c.a = -1; c.b = -1; continue; }
    c.a = epIdx(c.a);
    c.b = epIdx(c.b);
  }
  graphAdj = graphNodes.map(() => []);
  const incident = new Array<number>(graphNodes.length).fill(0);
  for (let ci = 0; ci < chains.length; ci++) {
    const c = chains[ci];
    if (c.cls >= 7 || c.a === c.b) continue;
    graphAdj[c.a].push({ to: c.b, ci, dir: 1, len: c.len });
    graphAdj[c.b].push({ to: c.a, ci, dir: -1, len: c.len });
    incident[c.a]++;
    incident[c.b]++;
  }
  graphHash = new Map();
  for (let gi = 0; gi < graphNodes.length; gi++) {
    const n = graphNodes[gi];
    const k = cellKey(cellOf(n.x), cellOf(n.z));
    let list = graphHash.get(k);
    if (!list) graphHash.set(k, (list = []));
    list.push(gi);
  }
  // signalised junctions: busy A-road junctions near the centre (first 90 by distance from Charing Cross)
  const cand: { gi: number; d: number }[] = [];
  for (let gi = 0; gi < graphNodes.length; gi++) {
    if (incident[gi] < 3) continue;
    const n = graphNodes[gi];
    let big = 0;
    for (const e of graphAdj[gi]) if (chains[e.ci].cls <= 3) big++;
    if (big >= 2) cand.push({ gi, d: Math.hypot(n.x, n.z) });
  }
  cand.sort((a, b) => a.d - b.d);
  signalList = cand.slice(0, 36).map((c) => c.gi);
  signalSet = new Set(signalList);
  coverBox = coverGame;
}

let coverBox: [number, number, number, number] | null = null;

/** Bounding box of the full street-network area in game space, plus its real size in km2. */
export function coveredArea(): { minX: number; minZ: number; maxX: number; maxZ: number; km2: number; ways: number } {
  if (coverBox) {
    const [minX, minZ, maxX, maxZ] = coverBox;
    return { minX, minZ, maxX, maxZ, km2: data?.coverKm2 ?? 0, ways: data?.ways ?? 0 };
  }
  return { minX: -400, minZ: -260, maxX: 400, maxZ: 260, km2: 0, ways: data?.ways ?? 0 };
}

/** Real OSM road way count in the loaded map (all classes). */
export function roadWayCount(): number {
  return data?.ways ?? chains.length;
}

export interface DrivableCoverage {
  /** Drivable road length inside the playable M25 box, in km. */
  roadKm: number;
  /** Named streets on the loaded London map. */
  streets: number;
  /** Grid cell size in metres. */
  cell: number;
  cellsTotal: number;
  cellsRoad: number;
  cellsNear: number;
  /** Share (0..1) of the playable box that has a road in the cell. */
  pctRoad: number;
  /** Share (0..1) of the playable box that is within about 60 m of a drivable road. */
  pctNear: number;
}

let driveCover: DrivableCoverage | null = null;
let driveCells: { cell: number; n: number; bound: number; mark: Uint8Array; near: Uint8Array } | null = null;

/** Grid of 40 m cells that hold (mark) or touch (near) a drivable road, for the map overlay. */
export function drivableCells(): { cell: number; n: number; bound: number; mark: Uint8Array; near: Uint8Array } | null {
  if (!driveCells) drivableCoverage();
  return driveCells;
}

/** How much of inner London the loaded street network lets you drive. Cached after the first call. */
export function drivableCoverage(): DrivableCoverage {
  if (driveCover) return driveCover;
  const B = LONDON_BOUND;
  const cell = 40;
  const n = Math.ceil((2 * B) / cell);
  const mark = new Uint8Array(n * n);
  let len = 0;
  const names = new Set<string>();
  for (const c of chains) {
    if (c.cls > 6) continue; // footways are not drivable
    len += c.len;
    if (c.name) names.add(c.name);
    for (const p of c.pts) {
      const ix = Math.floor((p.x + B) / cell);
      const iz = Math.floor((p.z + B) / cell);
      if (ix < 0 || iz < 0 || ix >= n || iz >= n) continue;
      mark[iz * n + ix] = 1;
    }
  }
  // dilate once: a cell counts as served when it holds a road or touches one (about 60 m reach)
  const near = new Uint8Array(n * n);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      if (!mark[z * n + x]) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, zz = z + dz;
        if (xx < 0 || zz < 0 || xx >= n || zz >= n) continue;
        near[zz * n + xx] = 1;
      }
    }
  }
  let cellsRoad = 0, cellsNear = 0;
  for (let i = 0; i < n * n; i++) {
    if (mark[i]) cellsRoad++;
    if (near[i]) cellsNear++;
  }
  driveCells = { cell, n, bound: B, mark, near };
  driveCover = {
    roadKm: Math.round(len / 100) / 10,
    streets: names.size,
    cell,
    cellsTotal: n * n,
    cellsRoad,
    cellsNear,
    pctRoad: cellsRoad / (n * n),
    pctNear: cellsNear / (n * n),
  };
  return driveCover;
}

export function mapData(): LondonMapData | null {
  return data;
}
export function roadChains(): RoadChain[] {
  return chains;
}
export function roadNames(): string[] {
  return data?.names ?? [];
}
export function stationList(): [number, number, string, number][] {
  return data?.stations ?? [];
}
export function thamesWays(): number[][] {
  return data?.thames ?? [];
}
export function buildingFootprints(): { p: number[]; h: number }[] {
  return data?.bld ?? [];
}
export function signalNode(gi: number): boolean {
  return signalSet.has(gi);
}
export function signalNodesList(): number[] {
  return signalList;
}
export function graphNodeCount(): number {
  return graphNodes.length;
}
export function graphNodePos(gi: number): { x: number; z: number } {
  return graphNodes[gi];
}
export function graphNeighbours(gi: number) {
  return graphAdj[gi] || [];
}

/* ------------------------------ nearest road queries ------------------------------ */

export interface RoadHit extends EdgeRef {
  ci: number;
  si: number;
  t: number;
  x: number;
  z: number;
  dist: number;
  yaw: number;
  w: number;
  cls: number;
  chain: RoadChain;
}

function scanCells(x: number, z: number, radius: number, fn: (ci: number) => void) {
  const r = Math.max(1, Math.ceil(radius / CELL));
  const cx = cellOf(x);
  const cz = cellOf(z);
  const seen = new Set<number>();
  for (let ix = cx - r; ix <= cx + r; ix++) {
    for (let iz = cz - r; iz <= cz + r; iz++) {
      const list = segHash.get(cellKey(ix, iz));
      if (!list) continue;
      for (const ci of list) {
        if (seen.has(ci)) continue;
        seen.add(ci);
        fn(ci);
      }
    }
  }
}

/** Closest point on any road to (x, z). Optionally restrict by max class (0 motorway .. 5 residential). */
export function nearestRoad(x: number, z: number, maxCls = 6, maxRadius = 60, minCls = 0): RoadHit | null {
  let best: RoadHit | null = null;
  let bestD = maxRadius;
  scanCells(x, z, Math.min(maxRadius, 70), (ci) => {
    const c = chains[ci];
    if (c.cls > maxCls || c.cls < minCls) return;
    // quick reject by first point distance if the chain is far (chains are short after simplification)
    const p0 = c.pts[0];
    if (Math.abs(p0.x - x) > bestD + c.len || Math.abs(p0.z - z) > bestD + c.len) return;
    for (let si = 0; si + 1 < c.pts.length; si++) {
      const a = c.pts[si];
      const b = c.pts[si + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const L2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - a.x) * dx + (z - a.z) * dz) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestD) {
        bestD = d;
        best = {
          ci,
          si,
          t,
          x: px,
          z: pz,
          dist: d,
          yaw: Math.atan2(dx, dz),
          w: c.w,
          cls: c.cls,
          chain: c,
        };
      }
    }
  });
  return best;
}

/** True when the point is on a carriageway (with optional margin). */
export function isOnRoad(x: number, z: number, margin = 0): boolean {
  const h = nearestRoad(x, z, 6, 26);
  return !!h && h.dist <= h.chain.w / 2 + 3 + margin;
}

/** Nearest road point that is on a real street (cls 0..5 for traffic, all drivable for peds). */
export function nearestStreet(x: number, z: number, maxCls = 5): RoadHit | null {
  return nearestRoad(x, z, maxCls, 90) || nearestRoad(x, z, 6, 120);
}

/** A drivable spot near (px, pz): centre of a road with its heading. */
export function randomRoadSpot(
  rng: Rng,
  px: number,
  pz: number,
  minD: number,
  maxD: number,
  maxCls = 5,
): { x: number; z: number; yaw: number; ci: number; si: number; t: number; w: number; cls: number } | null {
  for (let tries = 0; tries < 26; tries++) {
    const a = rng.next() * Math.PI * 2;
    const d = minD + rng.next() * (maxD - minD);
    const tx = px + Math.cos(a) * d;
    const tz = pz + Math.sin(a) * d;
    const h = nearestRoad(tx, tz, maxCls, 26);
    if (!h) continue;
    const pd = Math.hypot(h.x - px, h.z - pz);
    if (pd < minD * 0.75 || pd > maxD * 1.15) continue;
    return { x: h.x, z: h.z, yaw: h.yaw, ci: h.ci, si: h.si, t: h.t, w: h.w, cls: h.cls };
  }
  return null;
}

/** Any point on a street no further than `radius` from (px, pz) on a road of class <= maxCls. */
export function roadPointNear(x: number, z: number, radius = 60, maxCls = 4): RoadHit | null {
  return nearestRoad(x, z, maxCls, radius);
}

/** Distance along a chain to the end in a given travel direction. */
export function posOnChain(c: RoadChain, si: number, t: number): number {
  return c.cum[si] + (c.cum[si + 1] - c.cum[si]) * t;
}

/** Point + heading at arc distance s along a chain. dir = 1 forward (a->b), -1 reverse. */
export function chainPointAt(c: RoadChain, s: number): { x: number; z: number; yaw: number; si: number; t: number } {
  const d = Math.max(0, Math.min(c.len, s));
  let lo = 0;
  let hi = c.pts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.cum[mid] <= d) lo = mid;
    else hi = mid - 1;
  }
  const si = lo;
  const seg = c.cum[si + 1] - c.cum[si] || 1e-6;
  const t = Math.max(0, Math.min(1, (d - c.cum[si]) / seg));
  const a = c.pts[si];
  const b = c.pts[si + 1];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z), si, t };
}

/** Nearest routing-graph node to (x, z). */
export function nearestGraphNode(x: number, z: number): number {
  const cx = cellOf(x);
  const cz = cellOf(z);
  let best = -1;
  let bestD = Infinity;
  for (let r = 0; r <= 14; r++) {
    for (let ix = cx - r; ix <= cx + r; ix++) {
      for (let iz = cz - r; iz <= cz + r; iz++) {
        if (r > 0 && Math.abs(ix - cx) !== r && Math.abs(iz - cz) !== r) continue;
        const list = graphHash.get(cellKey(ix, iz));
        if (!list) continue;
        for (const gi of list) {
          const n = graphNodes[gi];
          const d = Math.hypot(n.x - x, n.z - z);
          if (d < bestD) {
            bestD = d;
            best = gi;
          }
        }
      }
    }
    if (best >= 0 && bestD < r * CELL) break;
  }
  return best;
}

/** Append points of a chain from arc distance s0 to s1 (direction follows the order). */
function partial(c: RoadChain, s0: number, s1: number, out: { x: number; z: number }[]) {
  const hi = Math.max(s0, s1);
  const lo = Math.min(s0, s1);
  const forward = s1 >= s0;
  const push = (s: number) => {
    const p = chainPointAt(c, s);
    const l = out[out.length - 1];
    if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 0.15) out.push({ x: p.x, z: p.z });
  };
  push(s0);
  if (forward) {
    for (let i = 0; i < c.cum.length; i++) if (c.cum[i] > lo + 0.2 && c.cum[i] < hi - 0.2) push(c.cum[i]);
  } else {
    for (let i = c.cum.length - 1; i >= 0; i--) if (c.cum[i] > lo + 0.2 && c.cum[i] < hi - 0.2) push(c.cum[i]);
  }
  push(s1);
}

/** A* road route (world points) between two world positions, snapped to the nearest street. */
export function routeRoads(fx: number, fz: number, tx: number, tz: number, maxCls = 6): { x: number; z: number }[] {
  const simple = [{ x: fx, z: fz }, { x: tx, z: tz }];
  if (!chains.length) return simple;
  const hs = nearestRoad(fx, fz, maxCls, 140) || nearestRoad(fx, fz, 6, 320);
  const ht = nearestRoad(tx, tz, maxCls, 140) || nearestRoad(tx, tz, 6, 320);
  if (!hs || !ht) return simple;
  const cs = hs.chain;
  const ct = ht.chain;
  const sS = posOnChain(cs, hs.si, hs.t);
  const sT = posOnChain(ct, ht.si, ht.t);
  const out: { x: number; z: number }[] = [{ x: fx, z: fz }, { x: hs.x, z: hs.z }];
  // same chain: drive straight along it
  if (cs === ct) {
    partial(cs, sS, sT, out);
    out.push({ x: tx, z: tz });
    return dedupe(out);
  }
  const n = graphNodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const prevEdge = new Int32Array(n).fill(-1);
  const prevDir = new Int8Array(n).fill(1);
  const closed = new Uint8Array(n);
  // binary heap of (f, node)
  const hN: number[] = [];
  const hF: number[] = [];
  const push = (gi: number, f: number) => {
    let i = hN.length;
    hN.push(gi);
    hF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hF[p] <= f) break;
      hN[i] = hN[p];
      hF[i] = hF[p];
      i = p;
    }
    hN[i] = gi;
    hF[i] = f;
  };
  const pop = (): number => {
    const top = hN[0];
    const lastN = hN.pop() as number;
    const lastF = hF.pop() as number;
    if (hN.length) {
      let i = 0;
      for (;;) {
        let l = i * 2 + 1;
        if (l >= hN.length) break;
        if (l + 1 < hN.length && hF[l + 1] < hF[l]) l++;
        if (hF[l] >= lastF) break;
        hN[i] = hN[l];
        hF[i] = hF[l];
        i = l;
      }
      hN[i] = lastN;
      hF[i] = lastF;
    }
    return top;
  };
  const hCost = (gi: number) => {
    const p = graphNodes[gi];
    return Math.hypot(p.x - ht.x, p.z - ht.z);
  };
  const seed = (gi: number, cost: number) => {
    if (gi < 0) return;
    if (cost < dist[gi]) {
      dist[gi] = cost;
      push(gi, cost + hCost(gi));
    }
  };
  seed(cs.a, sS);
  seed(cs.b, cs.len - sS);
  let found = -1;
  let foundCost = Infinity;
  let guard = 0;
  while (hN.length && guard++ < 900000) {
    const gi = pop();
    if (closed[gi]) continue;
    closed[gi] = 1;
    if (gi === ct.a || gi === ct.b) {
      const extra = gi === ct.a ? sT : ct.len - sT;
      found = gi;
      foundCost = dist[gi] + extra;
      break;
    }
    for (const e of graphAdj[gi]) {
      if (closed[e.to]) continue;
      const nc = dist[gi] + e.len;
      if (nc < dist[e.to]) {
        dist[e.to] = nc;
        prev[e.to] = gi;
        prevEdge[e.to] = e.ci;
        prevDir[e.to] = e.dir;
        push(e.to, nc + hCost(e.to));
      }
    }
  }
  if (found < 0) {
    out.push({ x: ht.x, z: ht.z }, { x: tx, z: tz });
    return dedupe(out);
  }
  void foundCost;
  // reconstruct chain edges from the seeded start endpoint to the found endpoint
  const path: { ci: number; dir: 1 | -1 }[] = [];
  let cur = found;
  while (prev[cur] >= 0) {
    path.push({ ci: prevEdge[cur], dir: prevDir[cur] as 1 | -1 });
    cur = prev[cur];
  }
  path.reverse();
  const startG = cur;
  // start partial: from hit along the start chain to whichever endpoint was seeded as startG
  if (startG === cs.a) partial(cs, sS, 0, out);
  else partial(cs, sS, cs.len, out);
  for (const step of path) {
    const c = chains[step.ci];
    if (step.dir === 1) for (const p of c.pts) out.push(p);
    else for (let i = c.pts.length - 1; i >= 0; i--) out.push(c.pts[i]);
  }
  // target partial: from the reached endpoint of the target chain to the target hit
  if (found === ct.a) partial(ct, 0, sT, out);
  else partial(ct, ct.len, sT, out);
  out.push({ x: tx, z: tz });
  return dedupe(out);
}

function dedupe(pts: { x: number; z: number }[]): { x: number; z: number }[] {
  const res: { x: number; z: number }[] = [];
  for (const p of pts) {
    const l = res[res.length - 1];
    if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 0.35) res.push(p);
  }
  return res;
}

/** Nearest named street to a point (for location banners and signposts). */
export function streetNameAt(x: number, z: number, maxDist = 45): string {
  const h = nearestRoad(x, z, 5, maxDist);
  return h && h.chain.name ? h.chain.name : '';
}
