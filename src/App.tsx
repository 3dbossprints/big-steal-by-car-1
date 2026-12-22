import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from './game/game';
import { JOBS } from './game/missions';
import { loadSave } from './game/save';
import { DEFAULT_SETTINGS, DEFAULT_STATS, type HudState, type MissionKind, type Screen, type WeaponId } from './game/types';
import { AI_SIZE_ASK } from './game/aiNpc';

/** Weapon wheel layout, clockwise from the top. */
const WHEEL: WeaponId[] = ['pistol', 'smg', 'rifle', 'fists'];
const WHEEL_POS = ['up', 'right', 'down', 'left'];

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
  clock: '18:06',
  phase: 'Sunset',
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
};

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

const CONTROLS: [string, string][] = [
  ['W A S D / Arrows', 'Walk, drive, steer'],
  ['Mouse', 'Look around (click the game to capture the mouse)'],
  ['Left click', 'Shoot · drive-by from a car · punch with fists'],
  ['Right click (hold)', 'Aim: tighter spread, zoomed view'],
  ['1 2 3 4 / Q / Wheel', 'Fists · Pistol · SMG · Rifle / quick-select'],
  ['Tab (hold)', 'Weapon wheel: flick the mouse toward a weapon, release Tab to equip'],
  ['R', 'Reload'],
  ['C (hold)', 'Crouch behind cover'],
  ['Shift', 'Sprint on foot'],
  ['Space', 'Jump on foot · Handbrake in a car'],
  ['F', 'Enter or steal the nearest car'],
  ['E', 'Get out of the car · Buy ammo or armour at the GUNS store'],
  ['H', 'Horn'],
  ['M', 'Open the job phone'],
  ['Z', 'Minimap zoom: near / far / street'],
  ['T', 'Talk to a nearby pedestrian, shopkeeper or driver (AI or scripted)'],
  ['V', 'Change player outfit'],
  ['Esc / P', 'Pause'],
];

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

  const onHud = useCallback((h: HudState) => {
    screenRef.current = h.screen;
    setUi(h);
    if (!h.loading && pendingContinue.current) {
      pendingContinue.current = false;
      window.setTimeout(() => gameRef.current?.startGame('continue'), 40);
    }
  }, []);

  // Hold Tab: radial weapon wheel. Flick the mouse toward a slot, release to equip.
  const lastMouse = useRef({ x: -1, y: -1 });
  useEffect(() => {
    const idFromAngle = (dx: number, dy: number, prev: number): number => {
      if (Math.hypot(dx, dy) < 16) return prev;
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (ang >= -135 && ang < -45) return 0; // up: pistol
      if (ang >= -45 && ang < 45) return 1; // right: SMG
      if (ang >= 45 && ang < 135) return 2; // down: rifle
      return 3; // left: fists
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
  const toggleVoice = () => {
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
  const showHud = inGame && !ui.loading;
  const stars = Array.from({ length: 5 }, (_, i) => i < ui.wanted);
  const armedGun = ui.weapons.find((w) => w.active && w.id !== 'fists');
  const isFists = ui.weapon === 'fists';

  return (
    <div className="bsc-root gvh-root">
      <canvas id="game-canvas" ref={canvasRef} />
      <canvas id="gvh-fx" className="fx-overlay" />

      {/* ------------------------------ HUD ------------------------------ */}
      <div className={`hud ${showHud ? '' : 'hidden'}`} aria-hidden={!showHud}>
        <div className="hud-tl">
          <div className="brand-chip">
            <span className="brand-bsc brand-gvh">GVH</span>
            <span className="brand-name">Great Vehicle Heist</span>
          </div>
          <div className="money">${ui.money.toLocaleString()}</div>
          <div className={`stars ${ui.wanted > 0 ? 'hot' : ''}`}>
            {stars.map((on, i) => (
              <span key={i} className={`star ${on ? 'on' : ''}`}>
                ★
              </span>
            ))}
          </div>
          {ui.wanted > 0 && (
            <div className="heat" title="Stay out of sight to cool the heat">
              <div className="heat-fill" style={{ width: `${Math.round(ui.heat * 100)}%` }} />
            </div>
          )}
          <div className="worldline">
            {ui.clock} · {ui.phase} · {ui.district}
          </div>
        </div>

        <div className="hud-tr">
          <div className="minimap-ring">
            <canvas id="bsc-minimap" className="minimap" />
          </div>
        </div>

        {ui.mission && (
          <div className={`mission-panel kind-${ui.mission.kind}`}>
            <div className="mission-head">
              <span className="mission-tag">{ui.mission.kind.toUpperCase()}</span>
              {ui.mission.timer != null && (
                <span className={`mission-timer ${ui.mission.timer < 15 ? 'low' : ''}`}>{fmtTime(ui.mission.timer)}</span>
              )}
            </div>
            <div className="mission-title">{ui.mission.title}</div>
            <div className="mission-obj">{ui.mission.objective}</div>
            <div className="mission-meta">
              {ui.mission.dist != null && <span>{ui.mission.dist} m</span>}
              {ui.mission.progress && <span>{ui.mission.progress}</span>}
              <span className="mission-reward">${ui.mission.reward.toLocaleString()}</span>
            </div>
          </div>
        )}

        <div className="hud-bl">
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
        </div>

        <div className="hud-br">
          <div className={`weapon-panel ${isFists ? 'unarmed' : ''} ${ui.reloading ? 'reloading' : ''}`}>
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

        {ui.prompt && <div className="prompt">{ui.prompt}</div>}

        <div className="toasts">
          {ui.toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.text}
            </div>
          ))}
        </div>

        {ui.result && screening === 'playing' && (
          <div className={`result ${ui.result.ok ? 'ok' : 'fail'}`}>
            <div className="result-title">{ui.result.title}</div>
            <div className="result-detail">{ui.result.detail}</div>
          </div>
        )}

        {screening === 'playing' && <div className="hint">Esc pause · T talk · M jobs · 1-4 weapons · Tab wheel · R reload · C cover · Click to capture mouse</div>}
      </div>

      {/* ------------------------------ Dialogue / subtitles ------------------------------ */}
      {showHud && ui.dialogue && (
        ui.dialogue.open ? (
          <div className="dialogue-panel" role="dialog" aria-label={`Talking to ${ui.dialogue.name}`}>
            <div className="dialogue-head">
              <span className="dialogue-name">{ui.dialogue.name}</span>
              <span className={`dialogue-role ${ui.dialogue.role}`}>{roleLabel(ui.dialogue.role)}</span>
              {ui.dialogue.source === 'ai' && <span className="dialogue-ai">AI</span>}
              {ui.dialogue.source === 'scripted' && ui.settings.aiNpc && <span className="dialogue-ai scripted">scripted fallback</span>}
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
              <button className="btn ghost dlg-btn" onClick={sendDialogue}>
                Say
              </button>
              {ui.dialogue.canVoice && (
                <button className={`btn ghost dlg-btn ${listening ? 'live' : ''}`} onClick={toggleVoice}>
                  {listening ? 'Stop mic' : 'Speak'}
                </button>
              )}
              <button className="btn ghost dlg-btn" onClick={closeChat}>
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
                </ul>
                <div className="ai-wifi">Download only over Wi-Fi. The first load is large and mobile data can cost money.</div>
                <div className="menu-buttons compact center">
                  <button className="btn primary" onClick={() => pauseAction((g) => g.aiDownload())}>
                    Download and turn on
                  </button>
                  <button className="btn ghost" onClick={() => pauseAction((g) => g.aiCancelDownload())}>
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
                  <button className="btn ghost" onClick={() => pauseAction((g) => g.aiCancelDownload())}>
                    Cancel download
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------ Loading ------------------------------ */}
      {ui.loading && (
        <div className="overlay loading">
          <div className="load-box">
            <div className="load-badge gvh-font">GVH</div>
            <div className="load-title gvh-font">Great Vehicle Heist</div>
            <div className="load-sub">Building Sunset City…</div>
            <div className="load-bar">
              <div className="load-fill" style={{ width: `${Math.round(ui.loadProgress * 100)}%` }} />
            </div>
            <div className="load-pct">{Math.round(ui.loadProgress * 100)}%</div>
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
            <p className="tagline">Steal cars. Load up. Outrun the heat. Own the night.</p>
            <div className="menu-buttons">
              {ui.hasSave && (
                <button className="btn primary" onClick={() => start('continue')}>
                  Continue
                  <small>${ui.savedMoney.toLocaleString()} saved</small>
                </button>
              )}
              <button className={`btn ${ui.hasSave ? '' : 'primary'}`} onClick={() => start('new')}>
                {ui.hasSave ? 'New Game' : 'Play'}
                {ui.hasSave && <small>resets your save</small>}
              </button>
              <button className="btn ghost" onClick={openControls}>
                Controls &amp; Options
              </button>
            </div>
            <div className="title-features">
              <span>Open city district</span>
              <span>Steal any car</span>
              <span>Guns, blood &amp; brawls</span>
              <span>Police on foot &amp; in cars</span>
              <span>6 job types</span>
              <span>Day / night cycle</span>
              <span>Optional local AI NPC talk</span>
            </div>
            <div className="title-foot">
              Needle Engine (three.js) · WebGL in your browser. Fan-made game: no assets, names, music or logos from any commercial title.
            </div>
          </div>
        </div>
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
              <button className="btn primary" onClick={() => pauseAction((g) => g.resume())}>
                Resume
              </button>
              <button className="btn" onClick={openJobsFromPause}>
                Job Phone <small>M</small>
              </button>
              <button className="btn" onClick={openControls}>
                Controls &amp; Options
              </button>
              <div className="row">
                <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ music: !g.settings.music }))}>
                  Music: {ui.settings.music ? 'On' : 'Off'}
                </button>
                <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ audio: !g.settings.audio }))}>
                  Sound: {ui.settings.audio ? 'On' : 'Off'}
                </button>
                <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ aiNpc: !g.settings.aiNpc }))}>
                  AI mode: {aiLabel()}
                </button>
              </div>
              <label className="vol-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', opacity: 0.9 }}>
                  <span>Volume</span>
                  <input type="range" min={0} max={100} value={Math.round((ui.settings.volume ?? 0.7) * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} style={{ flex: 1, accentColor: '#ff4fa3' }} />
                  <span style={{ width: '2.4em', textAlign: 'right' }}>{Math.round((ui.settings.volume ?? 0.7) * 100)}%</span>
                </label>
              <button className="btn danger" onClick={() => pauseAction((g) => g.quitToTitle())}>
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

      {/* ------------------------------ Jobs ------------------------------ */}
      {screening === 'jobs' && !ui.loading && (
        <div className="overlay dim">
          <div className="panel wide">
            <div className="panel-kicker">Job Phone · ${ui.money.toLocaleString()} in your pocket</div>
            <h2>Pick a job</h2>
            <div className="jobs-grid jobs-grid-6">
              {JOBS.map((j) => (
                <button key={j.kind} className={`job-card job-${j.kind}`} onClick={() => pickJob(j.kind)}>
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
            <div className="menu-buttons compact center">
              <button className="btn ghost" onClick={back}>
                Back <small>Esc</small>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ Controls / options ------------------------------ */}
      {screening === 'controls' && !ui.loading && (
        <div className="overlay dim">
          <div className="panel wide">
            <div className="panel-kicker">How to play</div>
            <h2>Controls &amp; Options</h2>
            <div className="controls-grid">
              {CONTROLS.map(([k, v]) => (
                <div key={k} className="ctrl-row">
                  <span className="ctrl-key">{k}</span>
                  <span className="ctrl-what">{v}</span>
                </div>
              ))}
            </div>
            <div className="tips">
              <b>Tips:</b> steal a car with <em>F</em> and press <em>M</em> for a job. Click to shoot. Hold right click to aim, <em>R</em> to reload and <em>C</em> to crouch behind cover. Shoot or run over pedestrians and the wanted stars go up. Shoot cops or fire a gun in public and witnesses call it in. At 2 stars police come on foot; at 3 stars they open fire. Break line of sight and the heat bar fills until the stars cool off. Buy ammo and armour at the cyan <em>GUNS</em> kiosk near your spawn, or grab pickups on the street.
            </div>
            <div className="row options-row">
              <button className="btn ghost" onClick={toggleQuality}>
                Graphics: {quality === 'high' ? 'High (shadows + glow)' : 'Low (faster)'}
              </button>
              <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ music: !g.settings.music }))}>
                Music: {ui.settings.music ? 'On' : 'Off'}
              </button>
              <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ audio: !g.settings.audio }))}>
                Sound: {ui.settings.audio ? 'On' : 'Off'}
              </button>
              <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ blood: !g.settings.blood }))}>
                Blood: {ui.settings.blood ? 'On' : 'Off'}
              </button>
              <button className="btn ghost" onClick={() => pauseAction((g) => g.updateSettings({ aiNpc: !g.settings.aiNpc }))}>
                AI mode: {aiLabel()}
              </button>
            </div>
            <div className="panel-note ai-option-note">
              AI mode loads a small local model (about 300-400 MB, once) for free-form NPC talk and reactions. Off by default. With it off, NPCs use short scripted lines. Voice input uses the browser Web Speech API when available; typing always works.
            </div>
            <div className="row options-row" style={{ maxWidth: '420px', margin: '0 auto 10px' }}>
              <label className="vol-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', opacity: 0.9 }}>
                  <span>Volume</span>
                  <input type="range" min={0} max={100} value={Math.round((ui.settings.volume ?? 0.7) * 100)} onChange={(e) => setVolume(Number(e.target.value) / 100)} style={{ flex: 1, accentColor: '#ff4fa3' }} />
                  <span style={{ width: '2.4em', textAlign: 'right' }}>{Math.round((ui.settings.volume ?? 0.7) * 100)}%</span>
                </label>
            </div>
            <div className="menu-buttons compact center">
              <button className="btn primary" onClick={back}>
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
          <div className="down-sub">Respawning at the corner…</div>
        </div>
      )}
    </div>
  );
}
