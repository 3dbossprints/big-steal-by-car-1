/* Shared catalogue: things the player can buy, and the city map data types (pass 7: London). */
import { DISTRICTS, LONDON_HALF, project, routeRoads } from './londonGeo';

export interface VehicleOffer {
  kind: string;
  name: string;
  price: number;
  blurb: string;
  tag: string;
}

/** Cars the player can buy on the phone (Westminster Motors). */
export const VEHICLE_SHOP: VehicleOffer[] = [
  { kind: 'sedan', name: 'Corvair Saloon', price: 2500, blurb: 'Steady four-door. Easy to drive, cheap to replace.', tag: 'SALOON' },
  { kind: 'van', name: 'Thames Van', price: 4500, blurb: 'Heavy and tough. Slow off the line, hard to stop.', tag: 'VAN' },
  { kind: 'taxi', name: 'London Black Cab', price: 5000, blurb: 'The icon of the city. Turns on a sixpence and fits in anywhere.', tag: 'TAXI' },
  { kind: 'suv', name: 'Chelsea SUV', price: 7000, blurb: 'High seat, big body, sure grip in the wet.', tag: 'SUV' },
  { kind: 'sports', name: 'Marlin GT', price: 9000, blurb: 'Fast coupe with sharp steering. Loves a drift.', tag: 'SPORTS' },
  { kind: 'exotic', name: 'Marlin GT "Neon"', price: 18000, blurb: 'Wide-body racer. The fastest car on the grid.', tag: 'EXOTIC' },
];

export interface PropertyOffer {
  id: string;
  name: string;
  price: number;
  rent: number;
  district: string;
  blurb: string;
  x: number;
  z: number;
}

/** Rent-safe London properties. Each pays its rent every 30 seconds of play. */
export const PROPERTIES: PropertyOffer[] = [
  { id: 'prop_loft', name: 'Soho Loft', price: 12000, rent: 45, district: 'Soho', blurb: 'Top-floor flat above the late bars and record shops.', x: -24, z: -27 },
  { id: 'prop_shop', name: 'Shoreditch Studio', price: 25000, rent: 95, district: 'Shoreditch', blurb: 'Brick-walled unit on the busiest creative strip in east London.', x: 34, z: -70 },
  { id: 'prop_warehouse', name: 'Battersea Warehouse', price: 40000, rent: 160, district: 'Battersea', blurb: 'Big riverside unit by the power station. Slow payback, best rent.', x: -46, z: 122 },
];

export const RENT_INTERVAL = 30; // seconds

/** Park Lane showroom (map marker, catalogue landmark). */
export const DEALER_POS = { x: -62, z: 2 };
export const DEALER_NAME = 'Westminster Motors';

export interface MapDistrict {
  id: string;
  name: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  color: string;
}

export interface MapLandmarkDef {
  id: string;
  name: string;
  kind: string;
  x: number;
  z: number;
  note?: string;
}

export interface CityMapData {
  version: number;
  city: string;
  half: number;
  block: number;
  districts: MapDistrict[];
  landmarks: MapLandmarkDef[];
}

const TIER_COLOR = ['#3a4f8c', '#33455f', '#3d5247'];

function londonDistricts(): MapDistrict[] {
  return DISTRICTS.map((d) => {
    const c = project(d.lat, d.lon);
    const r = d.tier === 0 ? 26 : d.tier === 1 ? 36 : 46;
    return { id: d.id, name: d.name, x0: c.x - r, x1: c.x + r, z0: c.z - r, z1: c.z + r, color: TIER_COLOR[Math.min(2, d.tier)] };
  });
}

/** London map data for the map screen / minimap landmarks. */
export const FALLBACK_MAP: CityMapData = {
  version: 2,
  city: 'London',
  half: LONDON_HALF,
  block: 0,
  districts: londonDistricts(),
  landmarks: [
    { id: 'guns', name: 'GUNS Kiosk', kind: 'store', x: 12, z: 34 },
    { id: 'dealer', name: DEALER_NAME, kind: 'dealer', x: DEALER_POS.x, z: DEALER_POS.z },
    ...PROPERTIES.map((p) => ({ id: p.id, name: p.name, kind: 'property', x: p.x, z: p.z })),
  ],
};

/**
 * Road-following route between two points: hop onto the nearest road, travel along the
 * real London street graph, then step off to the target. Returns world points.
 */
export function computeRoadRoute(fx: number, fz: number, tx: number, tz: number): { x: number; z: number }[] {
  const pts: { x: number; z: number }[] = [{ x: fx, z: fz }];
  for (const p of routeRoads(fx, fz, tx, tz, 4)) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1.2) pts.push({ x: p.x, z: p.z });
  }
  const last = pts[pts.length - 1];
  if (!last || Math.hypot(tx - last.x, tz - last.z) > 2.5) pts.push({ x: tx, z: tz });
  return pts;
}

export function routeLength(pts: { x: number; z: number }[], fromX?: number, fromZ?: number): number {
  if (!pts.length) return 0;
  let d = 0;
  let lx = fromX ?? pts[0].x;
  let lz = fromZ ?? pts[0].z;
  for (const p of pts) {
    d += Math.hypot(p.x - lx, p.z - lz);
    lx = p.x;
    lz = p.z;
  }
  return d;
}
