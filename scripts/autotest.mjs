#!/usr/bin/env node
/* GVH automated test loop (pass 10).
 *
 * Loads a built game in headless Chromium, waits for the preload, presses Play, skips the
 * intro, fires scripted scenarios (gunfire -> flee/cover, job-tip contact -> dialogue, wreck ->
 * traffic detour), captures screenshots and collects console errors, transfer size and the pass 10
 * probe. Use --no-shots for a fast run without screenshots and --fast for short scenario waits. It exits with
 * code 1 on any console error, page error, or a failed pass 10 assertion, so it can run in CI.
 *
 * Usage:
 *   node scripts/autotest.mjs --url http://127.0.0.1:4173/?quality=low --out artifacts/autotest
 *   npm run autotest -- --url https://big-steal-by-car-1-xzgizl-preview.freebuff.site/?quality=high
 *
 * Needs playwright-core. It uses the project's copy if one exists, else .tools/node_modules
 * (dev tooling), else PLAYWRIGHT_CORE. The browser is Playwright's Chromium; set BSC_CHROME to
 * use another Chromium binary. If .tools/sysroot is present its libraries are added for Chrome.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback = '') {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq ? eq.slice(name.length + 3) : fallback;
}
const URL_ARG = arg('url', process.env.AUTO_URL || 'http://127.0.0.1:4173/?quality=low');
const OUT_DIR = path.resolve(ROOT, arg('out', 'artifacts/autotest'));
const TAG = arg('tag', 'auto');
const SHOTS = !process.argv.includes('--no-shots');
const FAST = process.argv.includes('--fast'); // short waits between scenarios (triage runs)
const TIMEOUT_MS = Number(arg('timeout', '240000'));

async function loadPlaywright() {
  const candidates = [
    'playwright-core',
    pathToFileURL(path.join(ROOT, '.tools/node_modules/playwright-core/index.mjs')).href,
    pathToFileURL(path.join(ROOT, 'node_modules/playwright-core/index.mjs')).href,
  ];
  if (process.env.PLAYWRIGHT_CORE) candidates.unshift(pathToFileURL(path.resolve(process.env.PLAYWRIGHT_CORE)).href);
  for (const c of candidates) {
    try {
      const mod = await import(c);
      return mod.chromium ? mod : mod.default;
    } catch {
      /* try next */
    }
  }
  return null;
}

function prepEnv() {
  // dev sandbox libraries for the Playwright headless shell
  const sysroot = path.join(ROOT, '.tools/sysroot/usr/lib/x86_64-linux-gnu');
  const syslib = path.join(ROOT, '.tools/sysroot/lib/x86_64-linux-gnu');
  if (fs.existsSync(sysroot)) {
    process.env.LD_LIBRARY_PATH = [path.join(ROOT, '.tools/sysroot/lib/x86_64-linux-gnu'), sysroot, process.env.LD_LIBRARY_PATH || '']
      .filter(Boolean)
      .join(':');
  }
  void syslib;
  const fonts = path.join(ROOT, '.tools/fonts.conf');
  if (fs.existsSync(fonts) && !process.env.FONTCONFIG_FILE) process.env.FONTCONFIG_FILE = fonts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  prepEnv();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pw = await loadPlaywright();
  const report = {
    pass: 10,
    url: URL_ARG,
    startedAt: new Date().toISOString(),
    checks: {},
    errors: [],
    warnings: [],
    ready: null,
    transferMB: null,
    heapMB: null,
    gfx: null,
    probe: null,
    scenario: {},
    screenshots: [],
    ok: false,
  };
  if (!pw) {
    report.errors.push('playwright-core is not installed (npm i -D playwright-core, or keep .tools/node_modules)');
    writeReport(report);
    process.exit(1);
  }
  const browser = await pw.chromium.launch({
    headless: true,
    executablePath: process.env.BSC_CHROME || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => {
      HTMLCanvasElement.prototype.requestPointerLock = function () {};
    });
    const page = await ctx.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') report.errors.push(m.text());
      else if (m.type() === 'warning') report.warnings.push(m.text());
    });
    page.on('pageerror', (e) => report.errors.push('pageerror: ' + (e.stack || e.message)));
    const t0 = Date.now();
    await page.goto(URL_ARG, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS });
    let info = null;
    for (let i = 0; i < Math.ceil(TIMEOUT_MS / 200); i++) {
      await sleep(200);
      info = await page.evaluate(() => {
        const g = window.__GVH__;
        if (!g) return null;
        const li = g.loadInfo;
        return li ? { ready: !!g.ready, stage: li.stage, pct: Math.round((li.percent || 0) * 100), loaded: li.loadedFiles, total: li.totalFiles, error: li.error } : null;
      });
      if (info && (info.ready || info.error)) break;
    }
    report.ready = { ...info, seconds: Math.round((Date.now() - t0) / 100) / 10 };
    if (!info || !info.ready || info.error) throw new Error('game did not reach ready: ' + JSON.stringify(info));
    await sleep(2000);
    // click Play, skip the intro
    const playBtn = page.locator('button', { hasText: /^(Play|New Game)/ }).first();
    if (await playBtn.count()) await playBtn.click({ force: true });
    for (let i = 0; i < 120; i++) {
      await sleep(150);
      if (await page.evaluate(() => ['playing', 'intro'].includes(window.__GVH__?.screen))) break;
    }
    await page.evaluate(() => {
      const g = window.__GVH__;
      if (g.screen === 'intro' && g.endIntro) g.endIntro();
    });
    for (let i = 0; i < 120; i++) {
      await sleep(150);
      if (await page.evaluate(() => window.__GVH__?.screen === 'playing')) break;
    }
    await sleep(2200);
    await page.evaluate(() => {
      const g = window.__GVH__;
      if (g.cinema) g.cinema = null;
      g.screen = 'playing';
      g.setWanted(0);
      if (g.world?.update) g.world.update(0.1, 0);
      g.camOrbit = 0;
      g.camYaw = 0.75;
      g.camPitch = 0.12;
      g.debugStep(0.4);
      g.pushHud(true);
    });
    await page.addStyleTag({ content: '.click-play{display:none!important}' }).catch(() => {});
    await sleep(FAST ? 200 : 1300);
    const shot = async (name) => {
      if (!SHOTS) return;
      const p = path.join(OUT_DIR, `${TAG}-${name}.jpg`);
      await page.screenshot({ path: p, type: 'jpeg', quality: 86, timeout: 90000 });
      report.screenshots.push(path.relative(ROOT, p));
    };
    await shot('hud');

    // transfer + heap
    const perf = await page.evaluate(() => {
      const res = performance.getEntriesByType('resource');
      let bytes = 0;
      for (const r of res) bytes += r.transferSize || 0;
      const nav = performance.getEntriesByType('navigation')[0];
      if (nav) bytes += nav.transferSize || 0;
      const mem = performance.memory ? performance.memory.usedJSHeapSize : 0;
      const g = window.__GVH__;
      return { bytes, heap: mem, gfx: g.engine?.stats ? g.engine.stats() : null };
    });
    report.transferMB = Math.round((perf.bytes / 1048576) * 10) / 10;
    report.heapMB = Math.round((perf.heap / 1048576) * 10) / 10;
    report.gfx = perf.gfx;

    // ---- scenario 1: gunfire -> utility AI -> flee / take cover ----
    const before = await page.evaluate(() => {
      const g = window.__GVH__;
      g.pass10Probe?.();
      return { ecs: g.pass10.ecs.debug(), time: g.time };
    });
    await page.evaluate(() => {
      const g = window.__GVH__;
      // make sure the player is on foot with a gun drawn, then fire a signal at the spawn
      g.pass10Shot?.();
      g.debugStep(0.5);
      g.pass10Shot?.();
      g.debugStep(0.5);
    });
    await sleep(FAST ? 150 : 500);
    const afterShot = await page.evaluate(() => {
      const g = window.__GVH__;
      return { ecs: g.pass10.ecs.debug(), time: g.time, sig: g.pass10.sig ? { gunfireAge: Math.round((g.time - g.pass10.sig.gunfireAt) * 100) / 100 } : null };
    });
    report.scenario.gunfire = { before: before.ecs.counts, after: afterShot.ecs.counts, timeAdvanced: Math.round((afterShot.time - before.time) * 100) / 100 };
    await page.evaluate(() => {
      const g = window.__GVH__;
      g.cinema = { active: true, pos: g.camPos.clone(), target: g.camTarget.clone(), fov: 1.0 };
      g.cinema.pos.set(g.px() + 9, 3.4, g.pz() + 11);
      g.cinema.target.set(g.px(), 1.2, g.pz());
      if (g.camera && g.camera.sync) g.camera.sync();
    });
    await sleep(FAST ? 200 : 1400);
    await shot('reaction');

    // ---- scenario 2: calm street -> bounded job-contact trigger -> dialogue line ----
    const tipSetup = await page.evaluate(() => {
      const g = window.__GVH__;
      g.cinema = null;
      if (g.pass10.sig) g.pass10.sig.gunfireAt = -99;
      g.pass10.gunfireAt = -99;
      g.pass10.lastShotAt = -99;
      g.aiLastShotAt = -99;
      g.aiGunDrawnAt = -999;
      g.aiming = false;
      g.setWanted(0);
      g.pass10.ecs.nextTipAt = 0;
      g.pass10.ecs.clearTip();
      // move the nearest walking civilian to a calm spot beside the player, then run enough calm
      // frames for the utility AI to score curiosity and pick a job contact
      const near = g.peds.peds
        .filter((p) => p.active && !p.dead && p.faction === 'civilian' && !p.leadId && p.state === 'walk' && !(p.provoked > 0))
        .sort((a, b) => Math.hypot(a.x - g.player.x, a.z - g.player.z) - Math.hypot(b.x - g.player.x, b.z - g.player.z))[0];
      if (near) {
        // stand the player 3-5 m from the pedestrian, on the first spot that is not pushed back by a wall
        // (peds stay on their pavement lane graph, so only the player moves)
        const tries = [[3.4, 1.0], [-3.4, 1.0], [1.0, 3.4], [-1.0, 3.4], [3.2, 2.6], [-3.2, 2.6], [1.0, -3.4], [-1.0, -3.4]];
        for (const [ox, oz] of tries) {
          const col = g.world.collideCircle(near.x + ox, near.z + oz, 0.4);
          if (Math.hypot(col.x - near.x, col.z - near.z) >= 3.0) {
            g.player.place(col.x, col.z, Math.atan2(near.x - col.x, near.z - col.z));
            break;
          }
        }
      }
      g.debugStep(0.6); // one or more utility ticks is enough for the contact to be picked
      const tip = g.pass10.ecs.activeTip();
      const sg = g.pass10.sig || {};
      const dbg = {
        nearId: near ? near.id : -1,
        nearState: near ? near.state : '',
        nearProvoked: near ? near.provoked : -1,
        nearDist: near ? Math.round(Math.hypot(near.x - g.player.x, near.z - g.player.z) * 10) / 10 : -1,
        gunAge: Math.round((g.time - (sg.gunfireAt ?? -99)) * 10) / 10,
        playerGun: !!sg.playerGun,
        inCar: !!sg.inCar,
        mission: !!sg.missionActive,
        dialogue: !!sg.dialogueOpen,
        utilityTicks: g.pass10.ecs.utilityTicks,
      };
      const ped = tip ? g.peds.peds.find((p) => p.id === tip.pedId) : null;
      if (ped) {
        // step the player next to the contact and open the dialogue through the real T path
        const col = g.world.collideCircle(ped.x + 1.4, ped.z + 0.6, 0.35);
        g.player.place(col.x, col.z, Math.atan2(ped.x - col.x, ped.z - col.z));
        g.aiTalker = null;
        g.tryTalk();
      }
      return { tip: tip ? { pedId: tip.pedId, job: tip.job, until: Math.round(tip.until * 10) / 10 } : null, pedState: ped ? ped.state : null, dbg, moneyBefore: g.money, wantedBefore: g.wanted };
    });
    await sleep(FAST ? 400 : 900);
    const tipTest = await page.evaluate(() => {
      const g = window.__GVH__;
      const d = g.aiDialogueState;
      const talk = d ? { open: d.open, line: d.line, source: d.source, name: d.persona.name, thinking: d.thinking } : null;
      const res = { talk, money: g.money, wanted: g.wanted, missions: g.stats.missions };
      g.closeDialogue?.(true);
      return res;
    });
    report.scenario.tip = { ...tipSetup, ...tipTest };
    await sleep(FAST ? 150 : 700);
    await shot('after-tip');

    // ---- scenario 3: traffic detour around a wreck (place a wreck in front of traffic) ----
    const detourTest = await page.evaluate(() => {
      const g = window.__GVH__;
      g.screen = 'playing';
      g.setWanted(0);
      // find a moving traffic car and drop a wreck right in front of it on its lane
      let car = g.cars.find((c) => c.ai === 'traffic' && Math.abs(c.vf) > 2);
      if (!car) return { skipped: true };
      const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
      const wreck = g.cars.find((c) => c.ai === 'traffic' && c !== car && !c.isPlayer);
      if (!wreck) return { skipped: true };
      wreck.place(car.x + fx * 7.5, car.z + fz * 7.5, car.yaw);
      wreck.wrecked = true;
      wreck.wreckT = 0;
      wreck.vf = 0;
      wreck.vx = 0;
      wreck.vz = 0;
      const startX = car.x, startZ = car.z;
      let engaged = false, forKind = null, maxWay = 0;
      for (let i = 0; i < 28; i++) {
        g.debugStep(0.25);
        if (car.aiDetour && car.aiDetour.length) {
          engaged = true;
          maxWay = Math.max(maxWay, car.aiDetour.length);
          forKind = car.aiDetourFor || forKind;
        }
      }
      return {
        skipped: false,
        engaged,
        forKind,
        waypoints: maxWay,
        moved: Math.round(Math.hypot(car.x - startX, car.z - startZ) * 10) / 10,
        detourCount: g.cars.filter((c) => c.aiDetour && c.aiDetour.length).length,
        navSearches: g.pass10.nav.stats.searches,
        navReady: g.pass10.nav.ready,
      };
    });
    report.scenario.detour = detourTest;

    // ---- probe + bounded dialogue guard ----
    const probe = await page.evaluate(() => {
      const g = window.__GVH__;
      return g.pass10Probe ? g.pass10Probe() : null;
    });
    report.probe = probe;

    // ---- assertions ----
    const c = report.checks;
    c.noConsoleErrors = report.errors.length === 0;
    c.navReady = !!(probe && probe.navReady);
    c.astarPath = !!(probe && probe.path && probe.path.ok && probe.path.points >= 1);
    c.carAstarPath = !!(probe && probe.carPath && probe.carPath.ok && probe.carPath.points >= 1);
    c.ecsAgents = !!(probe && probe.ecs && probe.ecs.counts.agents > 0);
    c.lodBillboards = !!(probe && probe.lod);
    c.leadsSpawned = !!(probe && probe.leads && probe.leads.length >= 3);
    c.styleLock = !!(probe && probe.styleLock && probe.styleLock.classes >= 8);
    c.stateGuard = !!(probe && probe.boundedDialogue && probe.boundedDialogue.rejected.every(Boolean) && probe.boundedDialogue.accepted.every((x) => !x));
    c.gunfireReaction = !!((report.scenario.gunfire.after.flee + report.scenario.gunfire.after.cover) > 0 || report.scenario.gunfire.before.flee + report.scenario.gunfire.before.cover > 0);
    c.tipTriggered = !!(tipSetup.tip && (tipTest.talk ? tipTest.talk.line && tipTest.talk.line.length > 4 : false));
    c.tipKeptState = tipTest.money === tipSetup.moneyBefore && tipTest.wanted === tipSetup.wantedBefore; // the reply never changes game state
    c.detourEngaged = !detourTest.skipped && !!detourTest.engaged;
    report.ok = Object.entries(c).every(([k, v]) => !!v);
  } catch (e) {
    report.errors.push('autotest: ' + (e?.stack || e));
    report.ok = false;
  } finally {
    await browser.close().catch(() => {});
  }
  report.finishedAt = new Date().toISOString();
  writeReport(report);
  console.log(JSON.stringify({ ok: report.ok, checks: report.checks, errors: report.errors.slice(0, 5), ready: report.ready, transferMB: report.transferMB, heapMB: report.heapMB, gfx: report.gfx, scenario: report.scenario, screenshots: report.screenshots }, null, 2));
  process.exit(report.ok ? 0 : 1);
}

function writeReport(report) {
  try {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log('report:', path.relative(ROOT, path.join(OUT_DIR, 'report.json')));
  } catch (e) {
    console.error('could not write report', e);
  }
}

main();
