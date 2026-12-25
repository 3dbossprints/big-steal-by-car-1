import { SAVE_KEY, START_HOUR } from './constants';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type SaveData, type WeaponId } from './types';

function cleanAmmo(raw: unknown): SaveData['ammo'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: NonNullable<SaveData['ammo']> = {};
  for (const id of ['pistol', 'smg', 'rifle', 'shotgun'] as WeaponId[]) {
    const w = (raw as Record<string, unknown>)[id];
    if (!w || typeof w !== 'object') continue;
    const r = w as Record<string, unknown>;
    const clip = typeof r.clip === 'number' && isFinite(r.clip) ? Math.max(0, Math.floor(r.clip)) : 0;
    const reserve = typeof r.reserve === 'number' && isFinite(r.reserve) ? Math.max(0, Math.floor(r.reserve)) : 0;
    out[id] = { clip, reserve, owned: r.owned === true };
  }
  return out;
}

function cleanList(raw: unknown, max: number): string[] {
  return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string').slice(0, max) : [];
}

const fresh = (): SaveData => ({
  v: 1,
  money: 500,
  stats: { ...DEFAULT_STATS },
  settings: { ...DEFAULT_SETTINGS },
  clock: START_HOUR,
  ownedVehicles: [],
  properties: [],
  upgrades: [],
  home: null,
  route: null,
});

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<SaveData>;
    if (!d || d.v !== 1) return null;
    return {
      v: 1,
      money: typeof d.money === 'number' && isFinite(d.money) ? Math.max(0, Math.floor(d.money)) : 500,
      stats: { ...DEFAULT_STATS, ...(d.stats ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
      clock: typeof d.clock === 'number' && isFinite(d.clock) ? d.clock : START_HOUR,
      armour: typeof d.armour === 'number' && isFinite(d.armour) ? Math.max(0, Math.min(100, Math.floor(d.armour))) : 0,
      ammo: cleanAmmo(d.ammo),
      ownedVehicles: cleanList(d.ownedVehicles, 12),
      properties: cleanList(d.properties, 12),
      upgrades: cleanList(d.upgrades, 12),
      home: typeof d.home === 'string' ? d.home : null,
      route: d.route && typeof d.route === 'object' && typeof d.route.x === 'number' && typeof d.route.z === 'number' ? { x: d.route.x, z: d.route.z } : null,
    };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export { fresh as freshSave };
