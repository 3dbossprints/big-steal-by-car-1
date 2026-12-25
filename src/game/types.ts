import type { AiStatus } from './aiNpc';
import type { VoiceStatus } from './voice';

export type MissionKind = 'delivery' | 'theft' | 'race' | 'getaway' | 'robbery' | 'hit';

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'rifle' | 'shotgun';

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
  /** Local AI NPC layer (off by default; downloads a small model once). */
  aiNpc?: boolean;
  /** Mouse look sensitivity multiplier 0.3..2.5. */
  sensitivity: number;
  /** Frame cap in frames per second; 0 = uncapped. */
  frameCap: number;
  /** Selected radio station index (0 = off, 1..3 = stations). */
  radioStation: number;
  /** Radio volume/mute. */
  radioOn: boolean;
  /** Local AI voice playback when AI mode is ready. */
  voiceOn: boolean;
}

export interface DialogueView {
  open: boolean;
  auto: boolean;
  name: string;
  role: 'ped' | 'shopkeeper' | 'driver';
  pitch: number;
  rate: number;
  text: string;
  playerLine: string;
  thinking: boolean;
  source: 'ai' | 'scripted' | 'none';
  canVoice: boolean;
  /** Which voice speaks the line: local TTS, browser speech or silent. */
  voice: 'local' | 'browser' | 'off';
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
  ownedVehicles?: string[];
  properties?: string[];
  /** Pass 11: performance upgrades bought at the garage, and the home property id. */
  upgrades?: string[];
  home?: string | null;
  route?: { x: number; z: number } | null;
}

export interface LoadInfo {
  loadedFiles: number;
  totalFiles: number;
  bytes: number;
  totalBytes: number;
  label: string;
  percent: number;
  stage: 'files' | 'world' | 'voice' | 'done';
  voice: boolean;
  failed: { label: string; error: string }[];
  error: boolean;
  note: string;
}

export interface RadioInfo {
  name: string;
  station: number;
  on: boolean;
}

export type Screen = 'title' | 'intro' | 'playing' | 'paused' | 'controls' | 'jobs' | 'map' | 'busted' | 'wasted';

export interface HudState {
  screen: Screen;
  /** elapsed seconds of the opening cinematic while screen === 'intro' */
  introT?: number;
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
  /** Pass 4: local AI status and dialogue subtitles. */
  ai: AiStatus;
  dialogue: DialogueView | null;
  /** Pass 6: real preload state, map route, radio, property and garage data, local voice status. */
  loadInfo: LoadInfo;
  voice: VoiceStatus;
  routeActive: boolean;
  routeDist: number | null;
  radio: RadioInfo;
  ownedVehicles: string[];
  ownedProperties: string[];
  /** Pass 11: wanted ladder step name, district banner, upgrades, home, travel fade, boat mode and max health. */
  wantedLabel: string;
  districtBlurb: string;
  banner: { name: string; blurb: string; n: number } | null;
  travelFx: number;
  ownedUpgrades: string[];
  home: string | null;
}

export const DEFAULT_STATS: Stats = { missions: 0, stolen: 0, distance: 0, bestWanted: 0, races: 0, busted: 0, kills: 0 };
export const DEFAULT_SETTINGS: Settings = { quality: 'high', audio: true, music: true, blood: true, volume: 0.7, aiNpc: false, sensitivity: 1, frameCap: 0, radioStation: 1, radioOn: true, voiceOn: true };
