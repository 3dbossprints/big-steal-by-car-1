import type { WeaponId } from './types';

export type { WeaponId };

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  slot: number;
  clipSize: number;
  reserveMax: number;
  /** Damage per bullet on a person. */
  damage: number;
  /** Shots per second. */
  fireRate: number;
  auto: boolean;
  /** Base spread cone in radians (hip). */
  spread: number;
  /** Spread when aiming. */
  aimSpread: number;
  /** Camera kick up per shot (radians). */
  recoil: number;
  range: number;
  /** Can be used from a car window. */
  driveBy: boolean;
  reloadTime: number;
  /** Rounds given by an ammo pickup. */
  pickup: number;
  /** Price of an ammo refill at the gun store. */
  ammoPrice: number;
  /** Damage to vehicles per bullet. */
  carDamage: number;
  /** Bullets per trigger pull (shotgun pellets). Default 1. */
  pellets?: number;
  /** Melee reach (fists only). */
  meleeRange?: number;
  /** Sound / visual weight: 0 pistol, 1 smg, 2 rifle, 3 punch, 4 shotgun. */
  sound: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    slot: 1,
    clipSize: 0,
    reserveMax: 0,
    damage: 24,
    fireRate: 2.3,
    auto: false,
    spread: 0,
    aimSpread: 0,
    recoil: 0,
    range: 2.4,
    driveBy: false,
    reloadTime: 0,
    pickup: 0,
    ammoPrice: 0,
    carDamage: 0,
    meleeRange: 2.3,
    sound: 3,
  },
  pistol: {
    id: 'pistol',
    name: 'P-9 Pistol',
    slot: 2,
    clipSize: 12,
    reserveMax: 96,
    damage: 26,
    fireRate: 4.4,
    auto: false,
    spread: 0.02,
    aimSpread: 0.008,
    recoil: 0.024,
    range: 44,
    driveBy: true,
    reloadTime: 1.2,
    pickup: 24,
    ammoPrice: 60,
    carDamage: 6,
    sound: 0,
  },
  smg: {
    id: 'smg',
    name: 'Viper SMG',
    slot: 3,
    clipSize: 30,
    reserveMax: 180,
    damage: 15,
    fireRate: 11,
    auto: true,
    spread: 0.04,
    aimSpread: 0.018,
    recoil: 0.014,
    range: 34,
    driveBy: true,
    reloadTime: 1.6,
    pickup: 60,
    ammoPrice: 110,
    carDamage: 4,
    sound: 1,
  },
  rifle: {
    id: 'rifle',
    name: 'Ranger Rifle',
    slot: 4,
    clipSize: 24,
    reserveMax: 144,
    damage: 36,
    fireRate: 7,
    auto: true,
    spread: 0.016,
    aimSpread: 0.004,
    recoil: 0.022,
    range: 75,
    driveBy: false,
    reloadTime: 1.9,
    pickup: 36,
    ammoPrice: 150,
    carDamage: 10,
    sound: 2,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Sawn-off Shotgun',
    slot: 5,
    clipSize: 2,
    reserveMax: 24,
    damage: 12,
    fireRate: 1.3,
    auto: false,
    spread: 0.085,
    aimSpread: 0.065,
    recoil: 0.085,
    range: 17,
    driveBy: false,
    reloadTime: 2.1,
    pickup: 8,
    ammoPrice: 140,
    carDamage: 6,
    pellets: 8,
    sound: 4,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['fists', 'pistol', 'smg', 'rifle', 'shotgun'];

export interface WeaponState {
  owned: boolean;
  clip: number;
  reserve: number;
}

export type Arsenal = Record<WeaponId, WeaponState>;

export function freshArsenal(): Arsenal {
  return {
    fists: { owned: true, clip: 0, reserve: 0 },
    pistol: { owned: true, clip: 12, reserve: 48 },
    smg: { owned: false, clip: 0, reserve: 0 },
    rifle: { owned: false, clip: 0, reserve: 0 },
    shotgun: { owned: false, clip: 0, reserve: 0 },
  };
}
