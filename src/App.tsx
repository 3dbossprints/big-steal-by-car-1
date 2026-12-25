import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from './game/game';
import { JOBS } from './game/missions';
import { loadSave } from './game/save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type Screen, type WeaponId } from './game/types';
import { AI_SIZE_ASK } from './game/aiNpc';
import { RADIO_STATIONS } from './game/audio';
import { PROPERTIES, RENT_INTERVAL, TRAVEL_HUBS, UPGRADES, VEHICLE_SHOP, travelFee } from './game/catalog';
import { LoadMusic } from './game/loadingMusic';
import CityMap from './ui/CityMap';
import { INTRO_CARDS } from './game/intro';

/** Weapon wheel layout, clockwise from the top (5 slots, 72 degrees apart; index = slot number - 1). */
const WHEEL: WeaponId[] = ['pistol', 'smg', 'rifle', 'shotgun', 'fists'];
const WHEEL_POS = ['up', 'right', 'rd', 'ld', 'left'];
const TAGLINE = 'Real London inside the M25. Every street is a payday — if you can drive it, lift it and outrun the Met.';

const LOAD_TIPS: string[] = [
  'Press N for the full map of London inside the M25, then click anywhere to plot a GPS route.',
  'Press B to switch radio: Neon FM, London Soul, Static 98.1, Bassline 104.4, Rinse Grime 106.2, Camden Rock 98.6 or Thames Jazz 91.2.',
  'The job phone (M) sells cars, upgrades and property, and books a cab to any hub in London.',
  'Properties pay rent every 30 seconds, even while you are busy driving around. Set one as home to respawn there.',
  'Hold Tab to open the weapon wheel, flick toward a weapon and release to equip it.',
  'Crouch with C behind a car to make yourself a smaller target for the police.',
  'Break line of sight and the heat bar fills until your wanted stars cool off.',
  'Buy ammo and body armour at the cyan GUNS kiosk near your spawn point.',
  'The pink GPS line on the minimap matches the chevrons on the road in the world.',
  'With AI mode on, pedestrians, shopkeepers and drivers answer in their own words and speak with a local voice.',
  'Z cycles the minimap zoom between street, near and city view.',
  'Marlin GT racers grip better on corners. Use Space for the handbrake.',
];

const INITIAL: HudState = {
  screen: 'title',
  loading: true,
  loadProgress: 0,
  money: 500,
  wanted: 0,
  heat: 0,
  health: 100,
  armour: 0,
  inCar: false,
  carName: '',
  speedKmh: 0,
  carHealth: 0,
  prompt: '',
  mission: null,
  clock: '10:30',
  phase: 'Day',
  district: '',
  toasts: [],
  stats: { ...DEFAULT_STATS },
  settings: { ...DEFAULT_SETTINGS },
  hasSave: false,
  savedMoney: 0,
  saveNote: '',
  result: null,
  showHelp: false,
  weapon: 'pistol',
  weaponName: 'P-9 Pistol',
  clip: 12,
  reserve: 48,
  reloading: false,
  aiming: false,
  weapons: [],
  ai: { enabled: false, state: 'off', progress: 0, loadedMB: 0, totalMB: 0, device: null, note: '', downloaded: false },
  dialogue: null,
  loadInfo: { loadedFiles: 0, totalFiles: 0, bytes: 0, totalBytes: 0, label: '', percent: 0, stage: 'files', voice: false, failed: [], error: false, note: '' },
  voice: { state: 'off', progress: 0, loadedMB: 0, totalMB: 0, device: null, note: '', downloaded: false },
  routeActive: false,
  routeDist: null,
  radio: { name: 'Neon FM 103.9', station: 1, on: true },
  ownedVehicles: [],
  ownedProperties: [],
  wantedLabel: '',
  districtBlurb: '',
  banner: null,
  travelFx: 0,
  ownedUpgrades: [],
  home: null,
};

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function fmtMB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0';
  if (bytes >= 1e6) return (bytes / 1e6).toFixed(1);
  return (bytes / 1e3 / 1000).toFixed(1);
}

const CONTROLS: [string, string][] = [
  ['W A S D / Arrows', 'Walk, drive, steer'],
  ['Mouse', 'Look around (click to play to capture the mouse)'],
  ['Left click', 'Shoot · drive-by from a car · punch with fists'],
  ['Right click (hold)', 'Aim: tighter spread, zoomed view'],
  ['1 2 3 4 5 / Q / Wheel', 'Fists · Pistol · SMG · Rifle · Shotgun / quick-select'],
  ['Tab (hold)', 'Weapon wheel: flick the mouse toward a weapon, release Tab to equip'],
  ['R', 'Reload'],
  ['C (hold)', 'Crouch behind cover'],
  ['Shift', 'Sprint on foot'],
  ['Space', 'Jump on foot · Handbrake in a car'],
  ['F', 'Enter or steal the nearest car'],
  ['E', 'Get out of the car · Buy ammo or armour at the GUNS store'],
  ['H', 'Horn'],
  ['M', 'Open the job phone (jobs · garage · upgrades · travel · property)'],
  ['N', 'City map: click to plot a GPS route'],
  ['B', 'Next radio station'],
  ['Z', 'Minimap zoom: near / far / street'],
  ['T', 'Talk to a nearby pedestrian, shopkeeper or driver (AI or scripted)'],
  ['V', 'Change player outfit'],
  ['Esc / P', 'Pause'],
];

type PhoneTab = 'jobs' | 'garage' | 'upgrades' | 'travel' | 'property';

/** Methods added by the pass 11 game mixin (typed loosely so the UI never blocks game work). */
interface Pass11Game {
  px?: () => number;
  pz?: () => number;
  buyUpgrade?: (id: string) => void;
  fastTravel?: (hubId: string) => void;
  claimHome?: (propertyId: string) => void;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [ui, setUi] = useState<HudState>(INITIAL);
  const screenRef = useRef<Screen>('title');
  const jobsFromRef = useRef<'playing' | 'paused'>('playing');
  const prevScreenRef = useRef<Screen>('title');
  const pendingContinue = useRef(false);
  const [wheel, setWheel] = useState<{ open: boolean; idx: number }>({ open: false, idx: 0 });
  const wheelRef = useRef({ open: false, dx: 0, dy: 0, idx: 0, lastX: 0, lastY: 0 });
  const [quality, setQuality] = useState<'high' | 'low'>(() => {
    const q = new URLSearchParams(location.search).get('quality');
    if (q === 'low' || q === 'high') return q;
    return loadSave()?.settings.quality ?? 'high';
  });
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('jobs');
  const [lockPill, setLockPill] = useState(false);
  const lastScreenRef = useRef<Screen>('title');

  // ---------------- Pass 6: loading screen music + tips ----------------
  const lmRef = useRef<LoadMusic | null>(null);
  const getLm = () => {
    if (!lmRef.current) lmRef.current = new LoadMusic();
    return lmRef.current;
  };
  const [lm, setLm] = useState<{ muted: boolean; volume: number }>(() => {
    const inst = getLm();
    return { muted: inst.muted, volume: inst.volume };
  });
  const [tipIdx, setTipIdx] = useState(() => Math.floor(Math.random() * LOAD_TIPS.length));
  const loadingNow = ui.loading && ui.loadInfo.stage !== 'done';
  useEffect(() => {
    const inst = getLm();
    if (loadingNow) inst.play();
    else inst.stop();
  }, [loadingNow]);
  useEffect(() => {
    if (!loadingNow) return;
    const id = window.setInterval(() => setTipIdx((i) => (i + 1) % LOAD_TIPS.length), 4500);
    return () => window.clearInterval(id);
  }, [loadingNow]);
  const toggleLoadMute = () => {
    const inst = getLm();
    const next = !inst.muted;
    // Browsers may hold audio until a click: play() here counts as the user gesture
    inst.setMuted(next);
    setLm({ muted: inst.muted, volume: inst.volume });
  };
  const setLoadVolume = (v: number) => {
    const inst = getLm();
    inst.setVolume(v);
    if (inst.muted && v > 0) inst.setMuted(false);
    setLm({ muted: inst.muted, volume: inst.volume });
  };

  const onHud = useCallback((h: HudState) => {
    screenRef.current = h.screen;
    setUi(h);
    if (!h.loading && pendingContinue.current) {
      pendingContinue.current = false;
      window.setTimeout(() => gameRef.current?.startGame('continue'), 40);
    }
  }, []);

  // Click-to-play pill: shown when the game is running but the mouse is not captured.
  useEffect(() => {
    const prev = lastScreenRef.current;
    lastScreenRef.current = ui.screen;
    if (ui.loading) {
      setLockPill(false);
      return;
    }
    if (ui.screen !== 'playing') {
      setLockPill(false);
      return;
    }
    if (prev !== 'playing') setLockPill(true);
  }, [ui.screen, ui.loading]);
  useEffect(() => {
    const onChange = () => {
      if (document.pointerLockElement) {
        setLockPill(false);
      } else if (screenRef.current === 'playing') {
        setLockPill(true);
      }
    };
    document.addEventListener('pointerlockchange', onChange);
    return () => document.removeEventListener('pointerlockchange', onChange);
  }, []);
  const grabMouse = () => {
    const g = gameRef.current;
    setLockPill(false);
    if (!g) return;
    try {
      g.audio.init();
      g.audio.resume();
    } catch {
      /* audio may be blocked until a gesture; the click is that gesture */
    }
    g.input.requestLock();
  };

  // Hold Tab: radial weapon wheel. Flick the mouse toward a slot, release to equip.
  const lastMouse = useRef({ x: -1, y: -1 });
  useEffect(() => {
    const idFromAngle = (dx: number, dy: number, prev: number): number => {
      if (Math.hypot(dx, dy) < 16) return prev;
      // Five slots, clockwise from the top (72 degrees apart): index = floor((angle from up + half a sector) / sector).
      const fromTop = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
      return Math.floor((fromTop + 36) / 72) % WHEEL.length;
    };
    const close = () => {
      if (!wheelRef.current.open) return;
      wheelRef.current.open = false;
      setWheel((w) => ({ ...w, open: false }));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Tab') return;
      const g = gameRef.current;
      if (!g || !g.ready || g.screen !== 'playing') return;
      e.preventDefault();
      if (wheelRef.current.open) return;
      const cur = WHEEL.indexOf(g.weapon as WeaponId);
      wheelRef.current = { open: true, dx: 0, dy: 0, idx: cur >= 0 ? cur : 0, lastX: -1, lastY: -1 };
      wheelRef.current.lastX = lastMouse.current.x;
      wheelRef.current.lastY = lastMouse.current.y;
      setWheel({ open: true, idx: wheelRef.current.idx });
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Tab' || !wheelRef.current.open) return;
      e.preventDefault();
      const g = gameRef.current;
      const id = WHEEL[wheelRef.current.idx];
      close();
      if (g && g.screen === 'playing') {
        g.audio.click();
        g.selectWeapon(id);
      }
    };
    const onMove = (e: MouseEvent) => {
      // pointer lock reports movementX/Y; without lock (headless, fallback) use the cursor delta
      let mx = e.movementX || 0;
      let my = e.movementY || 0;
      lastMouse.current.x = e.clientX;
      lastMouse.current.y = e.clientY;
      if (!mx && !my && wheelRef.current.lastX >= 0) {
        mx = e.clientX - wheelRef.current.lastX;
        my = e.clientY - wheelRef.current.lastY;
      }
      wheelRef.current.lastX = e.clientX;
      wheelRef.current.lastY = e.clientY;
      if (!wheelRef.current.open) return;
      wheelRef.current.dx += mx;
      wheelRef.current.dy += my;
      const idx = idFromAngle(wheelRef.current.dx, wheelRef.current.dy, wheelRef.current.idx);
      if (idx !== wheelRef.current.idx) {
        wheelRef.current.idx = idx;
        setWheel({ open: true, idx });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('blur', close);
    };
  }, []);

  const openJobs = useCallback(() => {
    const g = gameRef.current;
    if (!g || !g.ready || g.screen !== 'playing') return;
    jobsFromRef.current = 'playing';
    setPhoneTab('jobs');
    g.audio.click();
    g.setScreen('jobs');
  }, []);
  const openJobsRef = useRef(openJobs);
  openJobsRef.current = openJobs;

  const back = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    g.audio.click();
    const s = g.screen;
    if (s === 'jobs') {
      if (jobsFromRef.current === 'playing') g.resume();
      else g.setScreen('paused');
    } else if (s === 'controls') {
      g.setScreen(prevScreenRef.current);
    } else if (s === 'map') {
      g.closeMap();
    } else if (s === 'paused') {
      g.resume();
    }
  }, []);
  const backRef = useRef(back);
  backRef.current = back;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas, quality, {
      onHud,
      onPause: () => gameRef.current?.pause(),
      onOpenJobs: () => openJobsRef.current(),
      onEscapeBack: () => backRef.current(),
    });
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, [quality, onHud]);

  const start = (mode: 'new' | 'continue') => {
    const g = gameRef.current;
    if (!g) return;
    g.audio.click();
    g.startGame(mode);
  };

  const pauseAction = (fn: (g: Game) => void) => {
    const g = gameRef.current;
    if (!g) return;
    g.audio.click();
    fn(g);
  };

  const setVolume = (v: number) => {
    const g = gameRef.current;
    if (g) g.updateSettings({ volume: Math.max(0, Math.min(1, v)) });
  };
  const setSensitivity = (v: number) => {
    const g = gameRef.current;
    if (g) g.updateSettings({ sensitivity: Math.max(0.3, Math.min(2.5, v)) });
  };

  // ---------------- Pass 4: local AI dialogue + voice input ----------------
  const [dlgInput, setDlgInput] = useState('');
  const [listening, setListening] = useState(false);
  const listenRef = useRef<{ stop: () => void } | null>(null);
  const stopVoice = () => {
    listenRef.current?.stop();
    listenRef.current = null;
    setListening(false);
  };
  const sendDialogue = () => {
    const g = gameRef.current;
    const text = dlgInput.trim();
    if (!g || !text) return;
    stopVoice();
    g.submitDialogue(text);
    setDlgInput('');
  };
  const toggleMic = () => {
    const g = gameRef.current;
    if (!g) return;
    if (listening) {
      stopVoice();
      return;
    }
    const h = g.voiceListen(
      (text, final) => {
        setDlgInput(text);
        if (final) {
          stopVoice();
          g.submitDialogue(text);
          setDlgInput('');
        }
      },
      (err) => {
        listenRef.current = null;
        setListening(false);
        if (err && err !== 'no-speech' && err !== 'aborted') g.toast(`Voice input: ${err}. Type your line instead.`, 'info');
      },
    );
    if (h) {
      listenRef.current = h;
      setListening(true);
    } else {
      g.toast('Voice input is not available in this browser. Type your line instead.', 'info');
    }
  };
  const closeChat = () => {
    const g = gameRef.current;
    stopVoice();
    setDlgInput('');
    g?.closeDialogue();
  };
  useEffect(() => {
    if (!ui.dialogue?.open) {
      stopVoice();
      setDlgInput('');
    }
  }, [ui.dialogue?.open]);

  const aiLabel = () => {
    if (!ui.settings.aiNpc) return 'Off';
    if (ui.ai.state === 'ready') return 'On';
    if (ui.ai.state === 'loading') return 'Loading…';
    if (ui.ai.state === 'ask') return 'On (download…)';
    if (ui.ai.state === 'error') return 'On (scripted lines)';
    return 'Off';
  };
  const showAiModal = !!ui.ai.enabled && (ui.ai.state === 'ask' || ui.ai.state === 'loading');
  const roleLabel = (r: string) => (r === 'shopkeeper' ? 'Shopkeeper' : r === 'driver' ? 'Driver' : 'Pedestrian');

  const openJobsFromPause = () =>
    pauseAction((g) => {
      jobsFromRef.current = 'paused';
      setPhoneTab('jobs');
      g.setScreen('jobs');
    });

  const openControls = () =>
    pauseAction((g) => {
      prevScreenRef.current = g.screen === 'paused' ? 'paused' : 'title';
      g.setScreen('controls');
    });

  const pickJob = (kind: MissionKind) => {
    const g = gameRef.current;
    if (!g) return;
    g.audio.click();
    g.startMission(kind);
  };

  const toggleQuality = () => {
    const g = gameRef.current;
    if (!g) return;
    const next = quality === 'high' ? 'low' : 'high';
    const inSession = g.screen !== 'title';
    if (inSession) {
      pendingContinue.current = true;
      g.saveNow(true);
    }
    g.updateSettings({ quality: next });
    g.audio.click();
    setQuality(next);
  };

  const screening = ui.screen;
  const inGame = screening !== 'title';
  const showHud = inGame && !ui.loading && screening !== 'intro';
  const stars = Array.from({ length: 5 }, (_, i) => i < ui.wanted);
  const armedGun = ui.weapons.find((w) => w.active && w.id !== 'fists');
  const isFists = ui.weapon === 'fists';

  // ---------------- Pass 11: phone tabs (upgrades, cab travel, home) ----------------
  const p11 = gameRef.current as unknown as Pass11Game | null;
  const hudPos = ui as HudState & { px?: number; pz?: number };
  const myX = p11?.px ? p11.px() : (hudPos.px ?? 0);
  const myZ = p11?.pz ? p11.pz() : (hudPos.pz ?? 0);
  const ownedUpgrades = ui.ownedUpgrades ?? [];
  const homeId = ui.home ?? null;
  const phoneTitle =
    phoneTab === 'jobs'
      ? 'Pick a job'
      : phoneTab === 'garage'
        ? 'Westminster Motors'
        : phoneTab === 'upgrades'
          ? 'Garage Upgrades'
          : phoneTab === 'travel'
            ? 'London Cab Rank'
            : 'London Properties';
  const callGame = (fn: (g: Pass11Game) => void) =>
    pauseAction((g) => {
      fn(g as unknown as Pass11Game);
    });

  // ---------------- Pass 6: loading screen values ----------------
  const li = ui.loadInfo;
  const loadPct = Math.max(0, Math.min(100, Math.round((li.stage === 'done' ? 1 : li.percent) * 100)));
  const stageTitle =
    li.error
      ? 'Download problem'
      : li.stage === 'files'
        ? 'Loading London…'
        : li.stage === 'world'
          ? 'Building the streets…'
          : li.stage === 'voice'
            ? 'Waking up the voices…'
            : 'Ready';
  const showVoice = li.voice || ui.settings.aiNpc;
  const voiceDeviceLabel = ui.voice.device === 'webgpu' ? 'WebGPU' : ui.voice.device === 'wasm' ? 'CPU' : 'auto';

  return (
    <div className="bsc-root gvh-root">
      <canvas id="game-canvas" ref={canvasRef} />
      <canvas id="gvh-fx" className="fx-overlay" />

      {/* ------------------------------ HUD ------------------------------ */}
      <div className={`hud ${showHud ? '' : 'hidden'}`} aria-hidden={!showHud}>
        <div className="hud-tl">
          <div className={`mission-card ${ui.mission ? `active kind-${ui.mission.kind}` : 'idle'}`}>
            <div className="mission-bar" />
            {ui.mission ? (
              <>
                <div className="mission-badge badge-job" aria-hidden="true">
                  E
                </div>
                <div className="mission-body">
                  <div className="mission-title-row">
                    <div className="mission-title">{ui.mission.title}</div>
                    {ui.mission.timer != null && (
                      <span className={`mission-timer ${ui.mission.timer < 15 ? 'low' : ''}`}>{fmtTime(ui.mission.timer)}</span>
                    )}
                  </div>
                  <div className="mission-obj">{ui.mission.objective}</div>
                  <div className="mission-meta">
                    <span className="mission-reward">${ui.mission.reward.toLocaleString()}</span>
                    {ui.mission.dist != null && <span className="mission-dist">{ui.mission.dist} m</span>}
                    {ui.mission.progress && <span className="mission-prog">{ui.mission.progress}</span>}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="mission-badge badge-idle" aria-hidden="true">
                  M
                </div>
                <div className="mission-body">
                  <div className="mission-title idle-title">No job</div>
                  <div className="mission-meta">
                    <span className="mission-dist">Job phone · M</span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="hud-tl-row">
            <div className="money">${ui.money.toLocaleString()}</div>
            <div className="tl-side">
              <div className={`hud-wanted ${ui.wanted > 0 ? 'hot' : ''}`}>
                <div className={`stars ${ui.wanted > 0 ? 'hot' : ''}`} aria-label={`Wanted level ${ui.wanted} of 5`}>
                  {stars.map((on, i) => (
                    <span key={i} className={`star ${on ? 'on' : ''}`}>
                      ★
                    </span>
                  ))}
                </div>
                {ui.wanted > 0 && ui.wantedLabel && <span className="wanted-label">{ui.wantedLabel}</span>}
              </div>
              {ui.wanted > 0 && (
                <div className="heat-wrap" title="Break line of sight and stay hidden to cool the heat">
                  <div className="heat">
                    <div className="heat-fill" style={{ width: `${Math.round(Math.min(1, Math.max(0, ui.heat)) * 100)}%` }} />
                  </div>
                  <span className="heat-tag">COOL {Math.round(Math.min(1, Math.max(0, ui.heat)) * 100)}%</span>
                </div>
              )}
              <div className="worldline">
                {ui.clock} · {ui.phase} · {ui.district}
              </div>
            </div>
          </div>
          <div className="brand-chip tl-brand">
            <span className="brand-bsc brand-gvh">GVH</span>
            <span className="brand-name">Great Vehicle Heist</span>
          </div>
        </div>

        <div className="hud-bl">
          <div className="minimap-wrap">
            <div className="minimap-ring">
              <canvas id="bsc-minimap" className="minimap" />
            </div>
            <div className="minimap-meta">
              <div className="mm-district">{ui.district || 'London'}</div>
              {ui.routeDist != null && <div className="mm-route">Route · {ui.routeDist} m</div>}
              <div className="mm-keys">N Map · Z Zoom</div>
            </div>
          </div>
        </div>

        <div className="hud-br">
          <div className="vitals">
            <div className="bar-row">
              <span className="bar-label">HP</span>
              <div className="bar">
                <div className="bar-fill hp" style={{ width: `${ui.health}%` }} />
              </div>
              <span className="bar-num">{ui.health}</span>
            </div>
            <div className="bar-row">
              <span className="bar-label ar">AR</span>
              <div className="bar">
                <div className="bar-fill armour" style={{ width: `${ui.armour}%` }} />
              </div>
              <span className="bar-num">{ui.armour}</span>
            </div>
          </div>
          {ui.inCar && (
            <div className="car-info">
              <div className="speed">
                <span className="speed-num">{ui.speedKmh}</span>
                <span className="speed-unit">km/h</span>
              </div>
              <div className="car-meta">
                <span className="car-name">{ui.carName}</span>
                <div className="bar sm">
                  <div className="bar-fill car" style={{ width: `${ui.carHealth}%` }} />
                </div>
              </div>
            </div>
          )}
          <div className="br-row">
            <div className="radio-chip" title="B changes the station">
              <span className={`radio-dot ${ui.radio.on ? 'on' : ''}`} />
              <span className="radio-name">{ui.radio.on ? ui.radio.name : 'Radio off'}</span>
            </div>
            <div className={`weapon-panel wid-${ui.weapon} ${isFists ? 'unarmed' : ''} ${ui.reloading ? 'reloading' : ''}`}>
              <div className="weapon-main">
                <div className="weapon-name">{ui.weaponName}</div>
                {!isFists ? (
                  <div className="ammo">
                    <span className={`ammo-clip ${ui.clip === 0 ? 'empty' : ''}`}>{ui.clip}</span>
                    <span className="ammo-sep">/</span>
                    <span className="ammo-reserve">{ui.reserve}</span>
                  </div>
                ) : (
                  <div className="ammo unarmed-tag">MELEE</div>
                )}
              </div>
              <div className="weapon-slots">
                {ui.weapons.map((w) => (
                  <div key={w.id} className={`wslot ${w.active ? 'on' : ''} ${w.owned ? '' : 'locked'}`} title={w.name}>
                    <span className="wslot-key">{w.slot}</span>
                    {w.owned && w.id !== 'fists' && <span className="wslot-ammo">{w.clip + w.reserve}</span>}
                  </div>
                ))}
              </div>
              {ui.reloading && <div className="reload-tag">RELOADING…</div>}
              {armedGun && ui.aiming && <div className="aim-tag">AIMING</div>}
            </div>
          </div>
        </div>

        {wheel.open && screening === 'playing' && (
          <div className="weapon-wheel" aria-label="Weapon wheel">
            <div className="wheel-ring" />
            <div className="wheel-center">
              <span className="wheel-center-name">{ui.weapons.find((w) => w.id === WHEEL[wheel.idx])?.name ?? WHEEL[wheel.idx]}</span>
              <span className="wheel-center-hint">release Tab to equip</span>
            </div>
            {WHEEL.map((id, i) => {
              const w = ui.weapons.find((x) => x.id === id);
              const on = wheel.idx === i;
              const locked = !!w && !w.owned;
              return (
                <div key={id} className={`wheel-slot dir-${WHEEL_POS[i]} ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
                  <span className="wheel-num">{w?.slot ?? i + 1}</span>
                  <span className="wheel-name">{w?.name ?? id}</span>
                  {id !== 'fists' && <span className="wheel-ammo">{w && w.owned ? w.clip + w.reserve : 'LOCKED'}</span>}
                </div>
              );
            })}
          </div>
        )}

        {ui.prompt && <div className="hint-pill prompt">{ui.prompt}</div>}

        <div className="toasts">
          {ui.toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.text}
            </div>
          ))}
        </div>

        {showHud && screening === 'playing' && ui.banner && ui.banner.n > 0 && (
          <div
            key={ui.banner.name}
            className="district-banner"
            style={{ opacity: Math.min(1, Math.max(0, ui.banner.n / 0.9)) }}
          >
            <div className="district-banner-kicker">NOW ENTERING</div>
            <div className="district-banner-name">{ui.banner.name}</div>
            {ui.banner.blurb && <div className="district-banner-blurb">{ui.banner.blurb}</div>}
          </div>
        )}

        {ui.result && screening === 'playing' && (
          <div className={`result ${ui.result.ok ? 'ok' : 'fail'}`}>
            <div className="result-title">{ui.result.title}</div>
            <div className="result-detail">{ui.result.detail}</div>
          </div>
        )}

        {screening === 'playing' && !ui.prompt && <div className="hint">Esc pause · N map · M jobs · B radio · T talk · Tab wheel</div>}
      </div>

      {/* Pass 11: black fade during a cab fast-travel hop (1 falling to 0). */}
      {showHud && ui.travelFx > 0.001 && (
        <div className="travel-fade" style={{ opacity: Math.min(1, Math.max(0, ui.travelFx)) }} aria-hidden="true" />
      )}

      {/* ------------------------------ Click to play ------------------------------ */}
      {showHud && screening === 'playing' && lockPill && !ui.dialogue?.open && !wheel.open && (
        <button type="button" className="click-play" onClick={grabMouse}>
          <span className="click-play-title">Click to play</span>
          <span className="click-play-sub">Mouse look · Esc to pause · WASD to move</span>
        </button>
      )}

      {/* ------------------------------ Dialogue / subtitles ------------------------------ */}
      {showHud && ui.dialogue && (
        ui.dialogue.open ? (
          <div className="dialogue-panel" role="dialog" aria-label={`Talking to ${ui.dialogue.name}`}>
            <div className="dialogue-head">
              <span className="dialogue-name">{ui.dialogue.name}</span>
              <span className={`dialogue-role ${ui.dialogue.role}`}>{roleLabel(ui.dialogue.role)}</span>
              {ui.dialogue.source === 'ai' && <span className="dialogue-ai">AI</span>}
              {ui.dialogue.source === 'scripted' && ui.settings.aiNpc && <span className="dialogue-ai scripted">scripted fallback</span>}
              {ui.dialogue.text && ui.dialogue.voice === 'local' && <span className="dialogue-ai voice">AI voice</span>}
            </div>
            {ui.dialogue.playerLine && <div className="dialogue-player">You: {ui.dialogue.playerLine}</div>}
            <div className="dialogue-line">{ui.dialogue.thinking && !ui.dialogue.text ? '…' : ui.dialogue.text}</div>
            <div className="dialogue-input-row">
              <input
                className="dialogue-input"
                value={dlgInput}
                onChange={(e) => setDlgInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    sendDialogue();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    closeChat();
                  }
                }}
                placeholder={listening ? 'Listening… speak now' : 'Type what you say…'}
                maxLength={200}
                autoFocus
              />
              <button type="button" className="btn ghost dlg-btn" onClick={sendDialogue}>
                Say
              </button>
              {ui.dialogue.canVoice && (
                <button type="button" className={`btn ghost dlg-btn ${listening ? 'live' : ''}`} onClick={toggleMic}>
                  {listening ? 'Stop mic' : 'Speak'}
                </button>
              )}
              <button type="button" className="btn ghost dlg-btn" onClick={closeChat}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="dialogue-bark">
            <span className="dialogue-bark-name">{ui.dialogue.name}:</span> {ui.dialogue.thinking && !ui.dialogue.text ? '…' : ui.dialogue.text}
          </div>
        )
      )}

      {/* ------------------------------ AI download prompt ------------------------------ */}
      {showAiModal && (
        <div className="overlay dim ai-download-overlay">
          <div className="panel ai-download-panel">
            <div className="panel-kicker">Local AI NPCs · runs in your browser</div>
            {ui.ai.state === 'ask' ? (
              <>
                <h2>Download local AI?</h2>
                <p className="ai-lead">
                  With AI mode on, pedestrians, shopkeepers and drivers answer in their own words and react to guns, stolen cars, police chases and bumps. The small language model runs in your browser. No API key, no account, no cloud calls at runtime.
                </p>
                <ul className="ai-points">
                  <li>One-time download: <b>{AI_SIZE_ASK}</b> from the free Hugging Face model hub.</li>
                  <li>Uses WebGPU when available, CPU otherwise. Cached after the first download.</li>
                  <li>On CPU, replies can take a few seconds. Slow or failed replies fall back to scripted lines.</li>
                  <li>A local AI voice (~43 MB WebGPU / ~68 MB CPU) is loaded too, so replies are spoken aloud with subtitles.</li>
                </ul>
                <div className="ai-wifi">Download only over Wi-Fi. The first load is large and mobile data can cost money.</div>
                <div className="menu-buttons compact center">
                  <button type="button" className="btn primary" onClick={() => pauseAction((g) => g.aiDownload())}>
                    Download and turn on
                  </button>
                  <button type="button" className="btn ghost" onClick={() => pauseAction((g) => g.aiCancelDownload())}>
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Downloading the local model…</h2>
                <p className="ai-lead">
                  {ui.ai.note || 'Loading…'} · {ui.ai.device === 'webgpu' ? 'WebGPU' : ui.ai.device === 'wasm' ? 'CPU (no WebGPU found)' : 'checking device'}
                </p>
                <div className="load-bar ai-progress">
                  <div className="load-fill" style={{ width: `${Math.max(2, Math.round(ui.ai.progress * 100))}%` }} />
                </div>
                <div className="ai-progress-meta">
                  <span>{Math.round(ui.ai.progress * 100)}%</span>
                  <span>{ui.ai.loadedMB > 0 ? `${ui.ai.loadedMB.toFixed(1)} / ${Math.max(1, Math.round(ui.ai.totalMB))} MB` : AI_SIZE_ASK}</span>
                </div>
                <div className="ai-wifi">Keep this tab open. Use Wi-Fi for the download so mobile data is not used.</div>
                <div className="menu-buttons compact center">
                  <button type="button" className="btn ghost" onClick={() => pauseAction((g) => g.aiCancelDownload())}>
                    Cancel download
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------ Loading ------------------------------ */}
      {loadingNow && (
        <div className="overlay loading">
          <div className="load-scene" aria-hidden="true">
            <div className="load-sun" />
            <div className="load-clouds" />
            <div className="load-hills" />
            <div className="load-skyline load-skyline-back" />
            <div className="load-skyline load-skyline-front" />
            <div className="load-sea" />
          </div>
          <div className="load-content">
            <div className="load-brand">
              <div className="load-badge gvh-font">GVH</div>
              <div className="load-title gvh-font">Great Vehicle Heist</div>
              <div className="load-city">SUNSET CITY · DAYLIGHT COAST</div>
            </div>

            <div className="load-card">
              {li.error ? (
                <div className="load-error" role="alert">
                  <div className="load-error-title">Could not download every file</div>
                  <div className="load-error-note">{li.note || 'Some files failed to download. Check your connection and try again.'}</div>
                  {li.failed.length > 0 && (
                    <ul className="load-fail-list">
                      {li.failed.slice(0, 6).map((f, i) => (
                        <li key={i}>
                          <span className="fail-label">{f.label}</span>
                          <span className="fail-err">{f.error}</span>
                        </li>
                      ))}
                      {li.failed.length > 6 && <li className="fail-more">and {li.failed.length - 6} more…</li>}
                    </ul>
                  )}
                  <div className="menu-buttons compact center">
                    <button type="button" className="btn primary" onClick={() => gameRef.current?.retryLoad()}>
                      Retry download
                    </button>
                    <button type="button" className="btn ghost" onClick={() => gameRef.current?.continueAnyway()}>
                      Continue anyway
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="load-stage-row">
                    <span className="load-stage">{stageTitle}</span>
                    <span className="load-pct">{loadPct}%</span>
                  </div>
                  <div className="load-bar big" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={loadPct}>
                    <div className="load-fill" style={{ width: `${loadPct}%` }} />
                  </div>
                  <div className="load-meta">
                    <span className="load-count">
                      {li.loadedFiles} / {li.totalFiles} files loaded · {fmtMB(li.bytes)} MB
                    </span>
                    <span className="load-current">{li.label || 'Preparing…'}</span>
                  </div>
                  {li.voice && <div className="load-voice-line">Includes the local AI voice pack (only because AI mode was enabled before).</div>}
                  {li.note && !li.error && <div className="load-warn">{li.note}</div>}
                </>
              )}
            </div>

            {!li.error && (
              <div className="load-tip">
                <span className="load-tip-tag">TIP</span>
                <span className="load-tip-text">{LOAD_TIPS[tipIdx]}</span>
              </div>
            )}

            <div className="load-audio">
              <button type="button" className="load-mute" onClick={toggleLoadMute} aria-label={lm.muted ? 'Unmute loading music' : 'Mute loading music'}>
                {lm.muted ? 'Muted' : 'Music on'}
              </button>
              <span className="load-audio-label">Loading music</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((lm.muted ? 0 : lm.volume) * 100)}
                onChange={(e) => setLoadVolume(Number(e.target.value) / 100)}
                aria-label="Loading music volume"
              />
              <span className="load-audio-val">{lm.muted ? 'off' : `${Math.round(lm.volume * 100)}%`}</span>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ Title ------------------------------ */}
      {!ui.loading && screening === 'title' && (
        <div className="overlay title-overlay">
          <div className="title-wrap">
            <div className="kicker">3DBOSS PRINTS PRESENTS</div>
            <div className="logo-row">
              <h1 className="logo gvh-font">
                <span className="logo-big">GREAT</span>
                <span className="logo-big logo-mid">VEHICLE</span>
                <span className="logo-big logo-accent">HEIST</span>
              </h1>
              <div className="bsc-badge gvh-badge">
                <span className="gvh-font">GVH</span>
              </div>
            </div>
            <p className="tagline">{TAGLINE}</p>
            <div className="menu-buttons">
              {ui.hasSave && (
                <button type="button" className="btn primary" onClick={() => start('continue')}>
                  Continue
                  <small>${ui.savedMoney.toLocaleString()} saved</small>
                </button>
              )}
              <button type="button" className={`btn ${ui.hasSave ? '' : 'primary'}`} onClick={() => start('new')}>
                {ui.hasSave ? 'New Game' : 'Play'}
                {ui.hasSave && <small>resets your save</small>}
              </button>
              <button type="button" className="btn ghost" onClick={openControls}>
                Controls &amp; Options
              </button>
            </div>
            <div className="title-features">
              <span>Real London inside the M25</span>
              <span>Big Ben, Tower Bridge, the Shard, the Eye</span>
              <span>Black cabs, double-deckers &amp; river boats</span>
              <span>Drive on the left · UK plates &amp; roundels</span>
              <span>Steal any car</span>
              <span>Guns, blood &amp; brawls</span>
              <span>Police on foot, in cars &amp; the helicopter</span>
              <span>6 job types &amp; story intro</span>
              <span>London map &amp; GPS routes</span>
              <span>Cars, upgrades &amp; property to buy</span>
              <span>12 cab ranks · set a home · shotgun</span>
              <span>7 radio stations</span>
              <span>Optional local AI NPC talk &amp; voice</span>
            </div>
            <div className="title-foot">
              Needle Engine (three.js) · WebGL in your browser. Fan-made game: no assets, names, music or logos from any commercial title.
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ Full city map ------------------------------ */}
      {screening === 'map' && !ui.loading && gameRef.current && (
        <div className="overlay dim citymap-overlay">
          <CityMap game={gameRef.current} />
        </div>
      )}

      {/* ------------------------------ Opening cinematic ------------------------------ */}
      {screening === 'intro' && !ui.loading && (
        <IntroOverlay
          t={ui.introT || 0}
          onSkip={() => {
            const g = gameRef.current;
            if (g) {
              g.audio.click();
              (g as { endIntro?: () => void }).endIntro?.();
            }
          }}
        />
      )}

      {/* ------------------------------ Paused ------------------------------ */}
      {screening === 'paused' && !ui.loading && (
        <div className="overlay dim">
          <div className="panel">
            <div className="panel-kicker">Great Vehicle Heist · GVH</div>
            <h2>Paused</h2>
            <div className="panel-sub">
              {ui.clock} · {ui.phase} · {ui.district}
            </div>
            <div className="menu-buttons compact">
              <button type="button" className="btn primary" onClick={() => pauseAction((g) => g.resume())}>
                Resume
              </button>
              <button type="button" className="btn" onClick={() => pauseAction((g) => g.openMap(true))}>
                City Map <small>N</small>
              </button>
              <button type="button" className="btn" onClick={openJobsFromPause}>
                Job Phone <small>M</small>
              </button>
              <button type="button" className="btn" onClick={openControls}>
                Controls &amp; Options
              </button>
              <div className="row">
                <button type="button" className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ music: !g.settings.music }))}>
                  Music: {ui.settings.music ? 'On' : 'Off'}
                </button>
                <button type="button" className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ audio: !g.settings.audio }))}>
                  Sound: {ui.settings.audio ? 'On' : 'Off'}
                </button>
                <button type="button" className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ aiNpc: !g.settings.aiNpc }))}>
                  AI mode: {aiLabel()}
                </button>
              </div>
              <label className="vol-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', opacity: 0.9 }}>
                <span>Volume</span>
                <input type="range" min={0} max={100} value={Math.round((ui.settings.volume ?? 0.7) * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} style={{ flex: 1, accentColor: '#ff4fa3' }} />
                <span style={{ width: '2.4em', textAlign: 'right' }}>{Math.round((ui.settings.volume ?? 0.7) * 100)}%</span>
              </label>
              <button type="button" className="btn danger" onClick={() => pauseAction((g) => g.quitToTitle())}>
                Quit to Title
              </button>
            </div>
            <div className="stat-grid">
              <div>
                <b>${ui.money.toLocaleString()}</b>
                <span>Cash</span>
              </div>
              <div>
                <b>{ui.stats.missions}</b>
                <span>Jobs done</span>
              </div>
              <div>
                <b>{ui.stats.stolen}</b>
                <span>Cars taken</span>
              </div>
              <div>
                <b>{ui.stats.kills}</b>
                <span>Kills</span>
              </div>
              <div>
                <b>{(ui.stats.distance / 1000).toFixed(1)} km</b>
                <span>Driven</span>
              </div>
            </div>
            <div className="save-note">{ui.saveNote || 'Autosave is on'}</div>
          </div>
        </div>
      )}

      {/* ------------------------------ Phone: jobs / garage / property ------------------------------ */}
      {screening === 'jobs' && !ui.loading && (
        <div className="overlay dim">
          <div className="panel wide phone-panel">
            <div className="phone-head">
              <div>
                <div className="panel-kicker">Job Phone · ${ui.money.toLocaleString()} in your pocket</div>
                <h2>{phoneTitle}</h2>
              </div>
              <div className="phone-tabs" role="tablist" aria-label="Phone sections">
                <button type="button" role="tab" aria-selected={phoneTab === 'jobs'} className={`phone-tab ${phoneTab === 'jobs' ? 'on' : ''}`} onClick={() => pauseAction((g) => { g.audio.click(); setPhoneTab('jobs'); })}>
                  Jobs
                </button>
                <button type="button" role="tab" aria-selected={phoneTab === 'garage'} className={`phone-tab ${phoneTab === 'garage' ? 'on' : ''}`} onClick={() => pauseAction((g) => { g.audio.click(); setPhoneTab('garage'); })}>
                  Garage <small>{ui.ownedVehicles.length}</small>
                </button>
                <button type="button" role="tab" aria-selected={phoneTab === 'upgrades'} className={`phone-tab ${phoneTab === 'upgrades' ? 'on' : ''}`} onClick={() => pauseAction((g) => { g.audio.click(); setPhoneTab('upgrades'); })}>
                  Upgrades <small>{ownedUpgrades.length}</small>
                </button>
                <button type="button" role="tab" aria-selected={phoneTab === 'travel'} className={`phone-tab ${phoneTab === 'travel' ? 'on' : ''}`} onClick={() => pauseAction((g) => { g.audio.click(); setPhoneTab('travel'); })}>
                  Travel
                </button>
                <button type="button" role="tab" aria-selected={phoneTab === 'property'} className={`phone-tab ${phoneTab === 'property' ? 'on' : ''}`} onClick={() => pauseAction((g) => { g.audio.click(); setPhoneTab('property'); })}>
                  Property <small>{ui.ownedProperties.length}</small>
                </button>
              </div>
            </div>

            {phoneTab === 'jobs' && (
              <>
                <div className="jobs-grid jobs-grid-6">
                  {JOBS.map((j) => (
                    <button type="button" key={j.kind} className={`job-card job-${j.kind}`} onClick={() => pickJob(j.kind)}>
                      <div className="job-tag">{j.tag}</div>
                      <div className="job-title">{j.title}</div>
                      <p>{j.blurb}</p>
                      <div className="job-foot">
                        <span className="job-reward">${j.reward.toLocaleString()}</span>
                        <span className="job-go">Start →</span>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="panel-note">Jobs can be replayed. Starting a new job cancels the current one. Time bonuses are paid for fast deliveries.</div>
              </>
            )}

            {phoneTab === 'garage' && (
              <>
                <div className="shop-grid">
                  {VEHICLE_SHOP.map((v) => {
                    const owned = ui.ownedVehicles.includes(v.kind);
                    const afford = ui.money >= v.price;
                    return (
                      <div key={v.kind} className={`shop-card ${owned ? 'owned' : ''}`}>
                        <div className="shop-tag">{v.tag}</div>
                        <div className="shop-name">{v.name}</div>
                        <p className="shop-blurb">{v.blurb}</p>
                        <div className="shop-foot">
                          <span className="shop-price">{owned ? 'Owned' : `$${v.price.toLocaleString()}`}</span>
                          <button
                            type="button"
                            className={`btn ${owned ? 'ghost' : 'primary'} shop-buy ${!owned && !afford ? 'cant-afford' : ''}`}
                            onClick={() => pauseAction((g) => g.buyVehicle(v.kind))}
                          >
                            {owned ? 'Call car' : afford ? 'Buy' : 'Buy (need more cash)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="panel-note">Buy a car once to keep it in your garage for good. Calling an owned car parks it on the nearest road beside you. Your own cars can also be saved in your save file.</div>
              </>
            )}

            {phoneTab === 'upgrades' && (
              <>
                <div className="shop-grid upgrades-grid">
                  {UPGRADES.map((u) => {
                    const owned = ownedUpgrades.includes(u.id);
                    const afford = ui.money >= u.price;
                    return (
                      <div key={u.id} className={`shop-card upgrade ${owned ? 'owned' : ''}`}>
                        <div className="shop-tag">{u.tag}</div>
                        <div className="shop-name">{u.name}</div>
                        <p className="shop-blurb">{u.blurb}</p>
                        <div className="shop-foot">
                          <span className="shop-price">{owned ? 'Fitted' : `$${u.price.toLocaleString()}`}</span>
                          <button
                            type="button"
                            className={`btn ${owned ? 'ghost' : 'primary'} shop-buy ${!owned && !afford ? 'cant-afford' : ''}`}
                            disabled={owned}
                            onClick={() => callGame((g) => g.buyUpgrade?.(u.id))}
                          >
                            {owned ? 'Owned' : afford ? 'Buy upgrade' : 'Buy (need more cash)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="panel-note">
                  Upgrades are fitted once and work in every car you drive and on foot. They are saved with your game.{' '}
                  {ownedUpgrades.length > 0 ? `${ownedUpgrades.length} of ${UPGRADES.length} upgrades fitted.` : 'None fitted yet.'}
                </div>
              </>
            )}

            {phoneTab === 'travel' && (
              <>
                <div className="shop-grid travel-grid">
                  {TRAVEL_HUBS.map((h) => {
                    const fee = travelFee(myX, myZ, h.x, h.z);
                    const afford = ui.money >= fee;
                    return (
                      <div key={h.id} className="shop-card travel">
                        <div className="shop-tag">CAB RANK</div>
                        <div className="shop-name">{h.name}</div>
                        <p className="shop-blurb">{h.blurb}</p>
                        <div className="shop-foot">
                          <span className="shop-price">${fee.toLocaleString()}</span>
                          <button
                            type="button"
                            className={`btn primary shop-buy ${!afford ? 'cant-afford' : ''}`}
                            disabled={!afford}
                            onClick={() => callGame((g) => g.fastTravel?.(h.id))}
                          >
                            {afford ? 'Take a cab' : 'Need more cash'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="panel-note">A black cab drops you at the kerb of any hub in London. The fare rises with distance from where you stand now. Any car you leave behind stays where it is.</div>
              </>
            )}

            {phoneTab === 'property' && (
              <>
                <div className="shop-grid shop-grid-3">
                  {PROPERTIES.map((p) => {
                    const owned = ui.ownedProperties.includes(p.id);
                    const isHome = owned && homeId === p.id;
                    const afford = ui.money >= p.price;
                    return (
                      <div key={p.id} className={`shop-card prop ${owned ? 'owned' : ''} ${isHome ? 'home' : ''}`}>
                        <div className="shop-tag-row">
                          <div className="shop-tag">{p.district}</div>
                          {isHome && <span className="home-chip">Home</span>}
                        </div>
                        <div className="shop-name">{p.name}</div>
                        <p className="shop-blurb">{p.blurb}</p>
                        <div className="shop-rent">+${p.rent} rent every {RENT_INTERVAL}s</div>
                        <div className="shop-foot">
                          <span className="shop-price">{owned ? (isHome ? 'Owned · your home' : 'Owned · paying rent') : `$${p.price.toLocaleString()}`}</span>
                          {owned ? (
                            <button
                              type="button"
                              className="btn ghost shop-buy"
                              disabled={isHome}
                              onClick={() => callGame((g) => g.claimHome?.(p.id))}
                            >
                              {isHome ? 'Your home' : 'Set as home'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={`btn primary shop-buy ${!afford ? 'cant-afford' : ''}`}
                              disabled={false}
                              onClick={() => pauseAction((g) => g.buyProperty(p.id))}
                            >
                              {afford ? 'Buy property' : 'Buy (need more cash)'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="panel-note">
                  Properties pay rent automatically every {RENT_INTERVAL} seconds while you play.{' '}
                  {ui.ownedProperties.length > 0
                    ? `You own ${ui.ownedProperties.length} propert${ui.ownedProperties.length === 1 ? 'y' : 'ies'} — about $${(ui.ownedProperties.reduce((sum, id) => sum + (PROPERTIES.find((p) => p.id === id)?.rent ?? 0), 0) * (60 / RENT_INTERVAL)).toLocaleString()} per minute.`
                    : 'Buy one to start earning passive income.'}{' '}
                  Set one of your properties as home and you respawn there after a wasted or busted screen.
                </div>
              </>
            )}

            <div className="menu-buttons compact center">
              <button type="button" className="btn ghost" onClick={back}>
                Back <small>Esc</small>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ Controls / options ------------------------------ */}
      {screening === 'controls' && !ui.loading && (
        <div className="overlay dim">
          <div className="panel wide controls-panel">
            <div className="panel-kicker">How to play</div>
            <h2>Controls &amp; Options</h2>
            <div className="controls-layout">
              <div className="controls-grid">
                {CONTROLS.map(([k, v]) => (
                  <div key={k} className="ctrl-row">
                    <span className="ctrl-key">{k}</span>
                    <span className="ctrl-what">{v}</span>
                  </div>
                ))}
              </div>
              <div className="options-col">
                <div className="opt-group">
                  <div className="opt-title">Audio</div>
                  <button type="button" className="btn ghost opt-btn" onClick={() => pauseAction((g) => g.updateSettings({ music: !g.settings.music }))}>
                    Music: {ui.settings.music ? 'On' : 'Off'}
                  </button>
                  <button type="button" className="btn ghost opt-btn" onClick={() => pauseAction((g) => g.updateSettings({ audio: !g.settings.audio }))}>
                    Sound: {ui.settings.audio ? 'On' : 'Off'}
                  </button>
                  <label className="vol-row opt-slider">
                    <span>Master volume</span>
                    <input type="range" min={0} max={100} value={Math.round((ui.settings.volume ?? 0.7) * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} />
                    <span className="opt-val">{Math.round((ui.settings.volume ?? 0.7) * 100)}%</span>
                  </label>
                </div>

                <div className="opt-group">
                  <div className="opt-title">Radio · now playing: <b>{ui.radio.on ? ui.radio.name : 'Radio off'}</b></div>
                  <div className="opt-chips">
                    {RADIO_STATIONS.map((st, i) => (
                      <button
                        type="button"
                        key={st.name}
                        className={`chip-btn ${ui.radio.station === i && ui.radio.on ? 'on' : ''}`}
                        onClick={() => pauseAction((g) => g.setRadio(i))}
                      >
                        {st.name}
                      </button>
                    ))}
                  </div>
                  <div className="opt-hint">Press B in game to cycle stations.</div>
                </div>

                <div className="opt-group">
                  <div className="opt-title">Controls</div>
                  <label className="vol-row opt-slider">
                    <span>Mouse sensitivity</span>
                    <input type="range" min={0.3} max={2.5} step={0.05} value={ui.settings.sensitivity ?? 1} onChange={(e) => setSensitivity(Number(e.target.value))} />
                    <span className="opt-val">{(ui.settings.sensitivity ?? 1).toFixed(2)}×</span>
                  </label>
                  <div className="opt-row-label">Frame cap</div>
                  <div className="opt-chips">
                    {[30, 60, 120, 0].map((cap) => (
                      <button type="button" key={cap} className={`chip-btn ${(ui.settings.frameCap ?? 0) === cap ? 'on' : ''}`} onClick={() => pauseAction((g) => g.updateSettings({ frameCap: cap }))}>
                        {cap === 0 ? 'Off' : `${cap} fps`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="opt-group">
                  <div className="opt-title">Graphics &amp; extras</div>
                  <button type="button" className="btn ghost opt-btn" onClick={toggleQuality}>
                    Graphics: {quality === 'high' ? 'High (8 GB RAM target: 4K shadows, full detail)' : 'Low (faster, laptop friendly)'}
                  </button>
                  <button type="button" className="btn ghost opt-btn" onClick={() => pauseAction((g) => g.updateSettings({ blood: !g.settings.blood }))}>
                    Blood: {ui.settings.blood ? 'On' : 'Off'}
                  </button>
                  <button type="button" className="btn ghost opt-btn" onClick={() => pauseAction((g) => g.updateSettings({ aiNpc: !g.settings.aiNpc }))}>
                    AI mode: {aiLabel()}
                  </button>
                  <button type="button" className="btn ghost opt-btn" onClick={() => pauseAction((g) => g.updateSettings({ voiceOn: !(g.settings.voiceOn !== false) }))}>
                    AI voice: {ui.settings.voiceOn !== false ? 'On' : 'Off'}
                  </button>
                  <div className="opt-hint">
                    Voice: {ui.voice.state === 'ready' ? `local AI voice ready (${voiceDeviceLabel}, about ${ui.voice.device === 'webgpu' ? 43 : 68} MB)` : ui.voice.state === 'loading' ? `loading local voice… ${Math.round(ui.voice.progress * 100)}%` : ui.voice.state === 'error' ? 'local voice not available here, browser voice is used' : 'off until AI mode is on (about 43 MB WebGPU / 68 MB CPU, no API key)'}
                    {ui.voice.note ? ` · ${ui.voice.note}` : ''}
                  </div>
                </div>
              </div>
            </div>
            <div className="tips">
              <b>Tips:</b> steal a car with <em>F</em> and press <em>M</em> for a job. Click to shoot. Hold right click to aim, <em>R</em> to reload and <em>C</em> to crouch behind cover. Shoot or run over pedestrians and the wanted stars go up. Shoot cops or fire a gun in public and witnesses call it in. At 2 stars police come on foot; at 3 stars they open fire. Break line of sight and the heat bar fills until the stars cool off. Buy ammo and armour at the cyan <em>GUNS</em> kiosk near your spawn, or grab pickups on the street. Press <em>N</em> for the city map and click to plot a GPS route. The job phone sells cars, upgrades and properties, and books a cab across London. Keys <em>1</em>–<em>5</em> pick fists, pistol, SMG, rifle or shotgun.
            </div>
            <div className="panel-note ai-option-note">
              AI mode loads a small local model (about 300-400 MB, once) for free-form NPC talk and reactions. Off by default. With it off, NPCs use short scripted lines. Voice input uses the browser Web Speech API when available; typing always works.
            </div>
            <div className="menu-buttons compact center">
              <button type="button" className="btn primary" onClick={back}>
                Back <small>Esc</small>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ Busted / Wasted ------------------------------ */}
      {(screening === 'busted' || screening === 'wasted') && !ui.loading && (
        <div className="overlay down">
          <div className={`down-title ${screening}`}>{screening === 'busted' ? 'BUSTED' : 'WASTED'}</div>
          <div className="down-detail">{ui.result?.detail}</div>
          <div className="down-sub">Respawning…</div>
        </div>
      )}
    </div>
  );
}


/** Opening cinematic overlay: letterbox bars, title cards and a Skip button. The card timeline
 *  follows the game's intro clock (ui.introT) so it always matches the camera shot. */
function IntroOverlay({ t, onSkip }: { t: number; onSkip: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);
  const card = INTRO_CARDS.find((c) => t >= c.at && t < c.at + c.dur) || null;
  const cardT = card ? (t - card.at) / card.dur : 0;
  const fade = card ? Math.max(0, Math.min(1, Math.min(cardT / 0.16, (1 - cardT) / 0.2))) : 0;
  return (
    <div className="overlay intro-overlay">
      <div className="intro-bar top" />
      <div className="intro-bar bottom" />
      <div className="intro-brand gvh-font">GVH</div>
      <div className="intro-stamp">LONDON · INSIDE THE M25</div>
      {card && (
        <div className="intro-card" style={{ opacity: fade, transform: `translateY(${(1 - fade) * 16}px)` }}>
          {card.kicker && <div className="intro-kicker">{card.kicker}</div>}
          <div className="intro-title">{card.title}</div>
          <div className="intro-sub">{card.sub}</div>
        </div>
      )}
      <button type="button" className="intro-skip" onClick={onSkip}>
        Skip intro · Enter
      </button>
    </div>
  );
}
