/* Pass 6 shared catalogue: things the player can buy, and the city map data types. */
import { HALF, P } from './constants';

export interface VehicleOffer {
  kind: string;
  name: string;
  price: number;
  blurb: string;
  tag: string;
}

/** Cars the player can buy at Sunset Motors (phone -> Vehicles). */
export const VEHICLE_SHOP: VehicleOffer[] = [
  { kind: 'sedan', name: 'Corvair Sedan', price: 2500, blurb: 'Steady four-door. Easy to drive, cheap to replace.', tag: 'SEDAN' },
  { kind: 'van', name: 'Harbor Van', price: 4500, blurb: 'Heavy and tough. Slow off the line, hard to stop.', tag: 'VAN' },
  { kind: 'taxi', name: 'Sunset Cab', price: 5000, blurb: 'Bright yellow city cab. Fits in anywhere.', tag: 'TAXI' },
  { kind: 'suv', name: 'Harbor SUV', price: 7000, blurb: 'High seat, big body, sure grip in the wet.', tag: 'SUV' },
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

/** Rent-safe properties. Each pays its rent every 30 seconds of play. */
export const PROPERTIES: PropertyOffer[] = [
  { id: 'prop_loft', name: 'Downtown Loft', price: 12000, rent: 40, district: 'Downtown', blurb: 'Glass tower flat above the busy corner.', x: -40, z: 90 },
  { id: 'prop_shop', name: 'High Street Shop', price: 25000, rent: 90, district: 'High Street', blurb: 'Small storefront on the busiest shopping row.', x: 180, z: -170 },
  { id: 'prop_warehouse', name: 'Harbor Warehouse', price: 40000, rent: 150, district: 'Harbor Docks', blurb: 'Big dockside unit. Slow payback, best rent.', x: 290, z: 290 },
];

export const RENT_INTERVAL = 30; // seconds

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

export const FALLBACK_MAP: CityMapData = {
  version: 1,
  city: 'Sunset City',
  half: HALF,
  block: P,
  districts: [
    { id: 'downtown', name: 'Downtown', x0: -120, z0: -120, x1: 120, z1: 120, color: '#2b3f6b' },
    { id: 'highstreet', name: 'High Street', x0: -240, z0: -240, x1: 240, z1: -120, color: '#5a3a52' },
    { id: 'suburbs', name: 'Palm Suburbs', x0: -360, z0: 0, x1: -120, z1: 360, color: '#3d5a3a' },
    { id: 'docks', name: 'Harbor Docks', x0: 120, z0: 120, x1: 360, z1: 360, color: '#2c4f5c' },
    { id: 'park', name: 'Central Park', x0: -120, z0: 120, x1: 0, z1: 240, color: '#2f6a3f' },
  ],
  landmarks: [
    { id: 'guns', name: 'GUNS Kiosk', kind: 'store', x: 9.6, z: 28 },
    { id: 'dealer', name: 'Sunset Motors', kind: 'dealer', x: 250, z: -160 },
  ],
};

/** Snap a world coordinate to the nearest grid road centre line. */
export function snapToRoad(v: number): number {
  return Math.max(-HALF, Math.min(HALF, Math.round((v + HALF) / P) * P - HALF));
}

/**
 * Road-following route between two points: hop onto the nearest grid road,
 * travel along the grid, then step off to the target. Returns world points.
 */
export function computeRoadRoute(fx: number, fz: number, tx: number, tz: number): { x: number; z: number }[] {
  const ax = snapToRoad(fx);
  const az = snapToRoad(fz);
  const bx = snapToRoad(tx);
  const bz = snapToRoad(tz);
  const raw: { x: number; z: number }[] = [
    { x: fx, z: fz },
    { x: ax, z: fz },
    { x: ax, z: az },
  ];
  const dx = bx - ax;
  const dz = bz - az;
  if (Math.abs(dx) >= Math.abs(dz)) {
    if (dx !== 0) raw.push({ x: bx, z: az });
  } else if (dz !== 0) {
    raw.push({ x: ax, z: bz });
  }
  raw.push({ x: bx, z: bz }, { x: bx, z: tz }, { x: tx, z: tz });
  const pts: { x: number; z: number }[] = [];
  for (const p of raw) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.6) pts.push(p);
  }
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
