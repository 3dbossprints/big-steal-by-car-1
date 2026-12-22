export type MissionKind = 'delivery' | 'theft' | 'race' | 'getaway' | 'robbery' | 'hit';

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'rifle';

export interface WeaponSlotView {
  id: WeaponId;
  name: string;
  slot: number;
  clip: number;
  reserve: number;
  owned: boolean;
  active: boolean;
}

export interface MissionView {
  kind: MissionKind;
  title: string;
  objective: string;
  reward: number;
  timer: number | null; // seconds left, null = no limit
  progress: string | null;
  dist: number | null;
}

export interface ToastView {
  id: number;
  text: string;
  kind: 'cash' | 'info' | 'bad' | 'good';
  at: number;
}

export interface Toast {
  id: number;
  text: string;
  kind: 'cash' | 'info' | 'bad' | 'good';
  until: number;
}

export interface Stats {
  missions: number;
  stolen: number;
  distance: number; // metres driven
  bestWanted: number;
  races: number;
  busted: number;
  kills: number;
}

export interface Settings {
  quality: 'high' | 'low';
  audio: boolean;
  music: boolean;
  blood: boolean;
  /** Master volume 0..1. */
  volume: number;
}

export interface SaveData {
  v: 1;
  money: number;
  stats: Stats;
  settings: Settings;
  clock: number; // game hour when saved
  /** Optional: player armour and saved ammo per weapon. */
  armour?: number;
  ammo?: Partial<Record<WeaponId, { clip: number; reserve: number; owned?: boolean }>>;
}

export type Screen = 'title' | 'playing' | 'paused' | 'controls' | 'jobs' | 'busted' | 'wasted';

export interface HudState {
  screen: Screen;
  loading: boolean;
  loadProgress: number;
  money: number;
  wanted: number;
  /** 0..1, how far the wanted level has cooled down. */
  heat: number;
  health: number;
  armour: number;
  inCar: boolean;
  carName: string;
  speedKmh: number;
  carHealth: number;
  prompt: string;
  mission: MissionView | null;
  clock: string;
  phase: string;
  district: string;
  toasts: ToastView[];
  stats: Stats;
  settings: Settings;
  hasSave: boolean;
  savedMoney: number;
  saveNote: string;
  result: { ok: boolean; title: string; detail: string } | null;
  showHelp: boolean;
  // weapons
  weapon: WeaponId;
  weaponName: string;
  clip: number;
  reserve: number;
  reloading: boolean;
  aiming: boolean;
  weapons: WeaponSlotView[];
}

export const DEFAULT_STATS: Stats = { missions: 0, stolen: 0, distance: 0, bestWanted: 0, races: 0, busted: 0, kills: 0 };
export const DEFAULT_SETTINGS: Settings = { quality: 'high', audio: true, music: true, blood: true, volume: 0.7 };
