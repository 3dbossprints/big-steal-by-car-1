import { SAVE_KEY, START_HOUR } from './constants';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type SaveData } from './types';

const fresh = (): SaveData => ({
  v: 1,
  money: 500,
  stats: { ...DEFAULT_STATS },
  settings: { ...DEFAULT_SETTINGS },
  clock: START_HOUR,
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
