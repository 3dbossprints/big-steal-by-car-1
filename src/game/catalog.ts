/* Shared catalogue: things the player can buy, and the city map data types (pass 7: London).
 * Pass 11: fast courier van, performance upgrades, more London property and phone fast-travel hubs. */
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
  { kind: 'courier', name: 'Rush Courier Van', price: 8200, blurb: 'Light, quick parcel van. Fast off the lights and nimble in traffic.', tag: 'COURIER' },
  { kind: 'sports', name: 'Marlin GT', price: 9000, blurb: 'Fast coupe with sharp steering. Loves a drift.', tag: 'SPORTS' },
  { kind: 'exotic', name: 'Marlin GT "Neon"', price: 18000, blurb: 'Wide-body racer. The fastest car on the grid.', tag: 'EXOTIC' },
];

/** Performance upgrades bought on the phone (Garage tab → Upgrades). They apply to every car you drive. */
export type UpgradeId = 'kevlar' | 'tune' | 'tyres' | 'scanner' | 'medic';

export interface UpgradeOffer {
  id: UpgradeId;
  name: string;
  price: number;
  tag: string;
  blurb: string;
}

export const UPGRADES: UpgradeOffer[] = [
  { id: 'kevlar', name: 'Kevlar Vest', price: 1200, tag: 'ARMOUR', blurb: 'Kevlar soaks 75% of each hit instead of 60%, and you keep 50 armour after every respawn.' },
  { id: 'tyres', name: 'Fast Road Tyres', price: 1800, tag: 'HANDLING', blurb: 'More grip and sharper steering in every car you drive.' },
  { id: 'scanner', name: 'Police Scanner', price: 2000, tag: 'STEALTH', blurb: 'Police backup arrives 25% slower. The heat cools 20% faster.' },
  { id: 'tune', name: 'Engine Tune', price: 2400, tag: 'POWER', blurb: 'More top speed and harder acceleration in every car you drive.' },
  { id: 'medic', name: 'Private Medic', price: 2800, tag: 'HEALTH', blurb: 'With no heat on you, health recovers on its own after four calm seconds.' },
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
  { id: 'prop_camden', name: 'Camden Lockside Flat', price: 18000, rent: 72, district: 'Camden', blurb: 'Brick flat beside the canal lock and the morning markets.', x: 46, z: -130 },
  { id: 'prop_shop', name: 'Shoreditch Studio', price: 25000, rent: 95, district: 'Shoreditch', blurb: 'Brick-walled unit on the busiest creative strip in east London.', x: 34, z: -70 },
  { id: 'prop_warehouse', name: 'Battersea Warehouse', price: 40000, rent: 160, district: 'Battersea', blurb: 'Big riverside unit by the power station. Slow payback, best rent.', x: -46, z: 122 },
  { id: 'prop_kensington', name: 'Kensington Townhouse', price: 62000, rent: 240, district: 'Kensington', blurb: 'White stucco, black railings and a garden square. Old money.', x: 168, z: 38 },
  { id: 'prop_canary', name: 'Canary Wharf Penthouse', price: 95000, rent: 380, district: 'Canary Wharf', blurb: 'Glass tower penthouse above the docks. The best rent in London.', x: -278, z: 14 },
];

export const RENT_INTERVAL = 30; // seconds

/** Park Lane showroom (map marker, catalogue landmark). */
export const DEALER_POS = { x: -62, z: 2 };
export const DEALER_NAME = 'Westminster Motors';

/** Phone fast-travel hubs spread across inner London (plus the owner's properties). */
export interface TravelHub {
  id: string;
  name: string;
  blurb: string;
  x: number;
  z: number;
}

const hub = (id: string, name: string, lat: number, lon: number, blurb: string): TravelHub => {
  const p = project(lat, lon);
  return { id, name, blurb, x: Math.round(p.x), z: Math.round(p.z) };
};

export const TRAVEL_HUBS: TravelHub[] = [
  hub('trafalgar', 'Trafalgar Square', 51.508, -0.1281, 'Nelson\u2019s Column and the National Gallery'),
  hub('soho', 'Soho', 51.5136, -0.1362, 'Neon, record shops and late bars'),
  hub('city', 'Bank · City of London', 51.5133, -0.0886, 'The Square Mile: banks and towers'),
  hub('kingscross', 'King\u2019s Cross', 51.5308, -0.1238, 'St Pancras and the canal'),
  hub('camden', 'Camden Town', 51.539, -0.145, 'Markets, music and the lock'),
  hub('shoreditch', 'Shoreditch', 51.5265, -0.078, 'Brick warehouses and street art'),
  hub('canarywharf', 'Canary Wharf', 51.5049, -0.0205, 'Docklands banking towers'),
  hub('greenwich', 'Greenwich', 51.4826, -0.0077, 'The Cutty Sark, park and Meridian'),
  hub('brixton', 'Brixton', 51.4613, -0.1156, 'Brixton Village and Electric Avenue'),
  hub('battersea', 'Battersea', 51.4817, -0.1442, 'The Power Station and the park'),
  hub('wembley', 'Wembley', 51.556, -0.2796, 'Stadium and the arch'),
  hub('heathrow', 'Heathrow Airport', 51.47, -0.4543, 'West London\u2019s airport'),
];

/** Cab fare for a fast-travel hop: a base fee plus a rate per metre. */
export function travelFee(fromX: number, fromZ: number, hubX: number, hubZ: number): number {
  const d = Math.hypot(hubX - fromX, hubZ - fromZ);
  return Math.max(20, Math.round((20 + d * 0.22) / 5) * 5);
}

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
