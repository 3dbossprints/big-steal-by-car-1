/* Part of the Game class (pass 4 local AI NPC layer: talk, reactions, speech).
 * Mixed into Game in game.ts. With AI mode off every reply comes from the
 * scripted base lines in aiNpc.ts; no model code or network is touched. */
import type { Car } from './car';
import type { Ped } from './actors';
import {
  NpcAi,
  makePersona,
  scriptedLine,
  sanitizePlayerText,
  buildMessages,
  type AiContext,
  type AiEvent,
  type HistoryTurn,
  type NpcPersona,
  type NpcRole,
} from './aiNpc';
import type { DialogueView } from './types';
import { leadPersonaById } from './leads';
import { JOBS } from './missions';

interface Talker {
  kind: 'ped' | 'driver';
  targetId: number;
  persona: NpcPersona;
  x: number;
  z: number;
  ped?: Ped;
  car?: Car;
  /** Pass 10: bounded job tip carried by this pedestrian, if any. */
  tipJob?: string | null;
  leadId?: string;
}

interface DialogueState {
  open: boolean;
  auto: boolean;
  talker: Talker;
  persona: NpcPersona;
  playerLine: string;
  line: string;
  thinking: boolean;
  source: 'ai' | 'scripted' | 'none';
  history: HistoryTurn[];
  seq: number;
  until: number;
}

const _ai = {
  /** Test hook: last prompt messages sent to the model. */
  lastMessages: null as unknown,
};

export const GameExtras4 = {
  /* ------------------------------------------------------------------ */
  /* Setup                                                               */
  /* ------------------------------------------------------------------ */

  initAiNpc(this: any) {
    if (this.aiNpc) return;
    const ai = new NpcAi();
    this.aiNpc = ai;
    this.aiStolen = false;
    this.aiDialogueState = null;
    this.aiBarkState = null;
    this.aiTalker = null;
    this.aiBarkCd = new Map<number, number>();
    this.aiTalkCd = new Map<number, number>();
    this.aiNextBarkAt = 0;
    this.aiLastBumpAt = -10;
    this.aiPrevGun = false;
    this.aiPrevGun = false;
    this.aiPrevWeapon = this.weapon;
    this.aiGunDrawnAt = -99;
    this.aiLastShotAt = -99;
    this.aiPrevStolen = false;
    this.aiPrevPolice = false;
    this.aiTalkPrompt = '';
    this.talkPromptText = '';
    ai.speechOn = this.settings.audio;
    ai.voice = this.voice ?? null;
    ai.voiceOn = this.settings.voiceOn !== false;
    ai.onChange = () => {
      this.hudDirty = true;
      if (this.ready) this.pushHud(true);
    };
    if (this.settings.aiNpc) {
      if (ai.status.downloaded) void this.aiDownload();
      else {
        ai.status.enabled = true;
        ai.status.state = 'ask';
      }
    }
    this.pushHud(true);
  },

  /** Called from updateSettings after settings are applied. */
  syncAiSetting(this: any) {
    const ai: NpcAi | null = this.aiNpc;
    if (!ai) return;
    ai.speechOn = this.settings.audio;
    ai.voice = this.voice ?? null;
    ai.voiceOn = this.settings.voiceOn !== false;
    if (this.voice) this.voice.speechOn = this.settings.audio && this.settings.voiceOn !== false && !!this.settings.aiNpc;
    if (this.settings.aiNpc) {
      if (ai.status.state === 'ready' || ai.status.state === 'loading') return;
      if (ai.status.downloaded) {
        void this.aiDownload();
      } else {
        ai.status.enabled = true;
        ai.status.state = 'ask';
        ai.status.note = '';
        this.hudDirty = true;
      }
    } else {
      ai.setOff();
      this.closeDialogue(true);
      this.hudDirty = true;
    }
  },

  aiDownload(this: any) {
    const ai: NpcAi | null = this.aiNpc;
    if (!ai) return Promise.resolve(false);
    this.settings.aiNpc = true;
    ai.speechOn = this.settings.audio;
    const p = ai.load();
    // once the language model is ready, bring up the local voice too (no-op when already loaded)
    void p.then((ok) => {
      if (ok && this.settings.aiNpc && this.settings.voiceOn !== false && this.voice && !this.voice.ready) {
        void this.voiceLoad();
      }
    });
    this.pushHud(true);
    return p;
  },

  aiCancelDownload(this: any) {
    const ai: NpcAi | null = this.aiNpc;
    if (!ai) return;
    ai.setOff();
    this.settings.aiNpc = false;
    this.closeDialogue(true);
    this.saveNow(true);
    this.pushHud(true);
  },

  /* ------------------------------------------------------------------ */
  /* Who can be talked to                                                */
  /* ------------------------------------------------------------------ */

  findTalker(this: any): Talker | null {
    if (!this.player || !this.peds) return null;
    if (this.carObj) {
      const me: Car = this.carObj;
      let best: Car | null = null;
      let bestD = 99;
      for (const c of this.cars as Car[]) {
        if (c === me || c.wrecked) continue;
        if (c.ai !== 'traffic' && !c.occupied && c.role !== 'traffic') continue;
        const d = Math.hypot(c.x - me.x, c.z - me.z);
        const reach = c.spec.length * 0.5 + 5.2;
        if (d < reach && d < bestD) {
          best = c;
          bestD = d;
        }
      }
      if (!best) return null;
      const nameHint = best.spec.kind === 'taxi' ? 'Taxi' : best.spec.name.split(' ').slice(-1)[0];
      return {
        kind: 'driver',
        targetId: 500000 + best.id,
        persona: makePersona(500000 + best.id, 'driver', nameHint),
        x: best.x,
        z: best.z,
        car: best,
      };
    }
    let bestPed: Ped | null = null;
    let bestD = 3.7;
    for (const p of this.peds.peds as Ped[]) {
      if (!p.active || p.dead || p.faction !== 'civilian' || p.state === 'down' || p.state === 'fight' || p.state === 'flee' || p.provoked > 0) continue;
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      if (d < bestD) {
        bestD = d;
        bestPed = p;
      }
    }
    if (!bestPed) return null;
    const role: NpcRole = bestPed.id % 5 === 0 ? 'shopkeeper' : 'ped';
    const persona = (bestPed.leadId && leadPersonaById(bestPed.leadId)) || makePersona(bestPed.id, bestPed.tipJob ? 'shopkeeper' : role);
    return {
      kind: 'ped',
      targetId: bestPed.id,
      persona,
      x: bestPed.x,
      z: bestPed.z,
      ped: bestPed,
      tipJob: bestPed.tipJob ?? null,
      leadId: bestPed.leadId,
    };
  },

  aiContext(this: any, bumped = false): AiContext {
    const px = this.px();
    const pz = this.pz();
    let policeNear = false;
    if (this.wanted > 0) {
      for (const c of this.cars as Car[]) {
        if (c.role !== 'police' || c.wrecked) continue;
        if (Math.hypot(c.x - px, c.z - pz) < 45) {
          policeNear = true;
          break;
        }
      }
    }
    const h = ((this.clock % 24) + 24) % 24;
    const hh = Math.floor(h);
    const mm = Math.floor((h - hh) * 60);
    const tip = this.pass10?.ecs?.activeTip?.() ?? null;
    const job = tip ? JOBS.find((j: any) => j.kind === tip.job) : null;
    const talker = this.aiTalker as Talker | null;
    return {
      district: this.world && this.player ? this.world.districtName(px, pz) : '',
      clock: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      phase: this.env ? this.env.state.phase : '',
      wanted: this.wanted,
      gunOut: !this.carObj && this.weapon !== 'fists' && (!!this.aiming || this.time - (this.aiGunDrawnAt ?? -99) < 4 || this.time - (this.aiLastShotAt ?? -99) < 4),
      stolenCar: !!this.carObj && !!this.aiStolen,
      policeNear,
      bumped,
      inCar: !!this.carObj,
      carName: this.carObj ? this.carObj.spec.name : '',
      tipJob: tip?.job,
      tipTitle: job?.title,
      mission: this.missions?.active?.kind ?? undefined,
    };
  },

  /* ------------------------------------------------------------------ */
  /* Conversation (T)                                                    */
  /* ------------------------------------------------------------------ */

  tryTalk(this: any) {
    if (this.screen !== 'playing') return;
    if (this.aiDialogueState?.open) {
      this.closeDialogue();
      return;
    }
    const talker = this.findTalker();
    if (!talker) return;
    if (talker.ped) {
      // stop and face the player while chatting
      talker.ped.yaw = Math.atan2(this.player.x - talker.ped.x, this.player.z - talker.ped.z);
    }
    this.closeBark();
    const dlg: DialogueState = {
      open: true,
      auto: false,
      talker,
      persona: talker.persona,
      playerLine: '',
      line: '',
      thinking: true,
      source: 'none',
      history: [],
      seq: 1,
      until: 0,
    };
    this.aiDialogueState = dlg;
    this.audio.click();
    // typing in the dialogue box needs the mouse: drop pointer lock without pausing
    this.input.exitLock();
    this.hudDirty = true;
    this.pushHud(true);
    void this.aiRequest(dlg, null, talker.tipJob ? 'tip' : 'talk');
  },

  closeDialogue(this: any, silent = false) {
    if (!this.aiDialogueState) return;
    this.aiDialogueState = null;
    this.aiNpc?.stopSpeaking?.();
    if (!silent) {
      this.input.requestLock();
      this.hudDirty = true;
      this.pushHud(true);
    }
  },

  closeBark(this: any) {
    if (!this.aiBarkState) return;
    this.aiBarkState = null;
    this.hudDirty = true;
  },

  submitDialogue(this: any, raw: string) {
    const dlg: DialogueState | null = this.aiDialogueState;
    if (!dlg || !dlg.open) return;
    const text = sanitizePlayerText(raw);
    if (!text) return;
    dlg.playerLine = text;
    dlg.thinking = true;
    dlg.seq++;
    dlg.history.push({ role: 'user', content: text });
    if (dlg.history.length > 6) dlg.history = dlg.history.slice(-6);
    this.aiNpc?.stopSpeaking?.();
    this.hudDirty = true;
    this.pushHud(true);
    void this.aiRequest(dlg, text, 'talk');
  },

  async aiRequest(this: any, dlg: DialogueState, playerLine: string | null, event: AiEvent) {
    const ai: NpcAi = this.aiNpc;
    if (!ai) return;
    const seq = dlg.seq;
    const ctx = this.aiContext(event === 'talk' && playerLine == null ? false : this.aiDialogueBumped === true);
    const history = playerLine == null ? [] : dlg.history.slice(0, -1);
    // Guarded prompt (kept for tests / debugging; the model runner builds the same messages)
    _ai.lastMessages = buildMessages(dlg.persona, ctx, playerLine, event, history);
    this.aiLastContext = ctx;
    const res = await ai.reply(dlg.persona, ctx, playerLine, event, history, seq + dlg.persona.key.length + Math.floor(this.time));
    if (this.aiDialogueState !== dlg || dlg.seq !== seq) return;
    if (res.cancelled) {
      // generation was stopped because the NPC left view or the player closed: fall back to a scripted line
      if (!dlg.open) return;
    }
    dlg.line = res.text;
    dlg.source = res.source;
    this.aiLastIntent = res.intent;
    dlg.thinking = false;
    dlg.history.push({ role: 'assistant', content: res.text });
    if (dlg.history.length > 6) dlg.history = dlg.history.slice(-6);
    if (dlg.open) ai.speak(res.text, dlg.persona);
    if (event === 'tip' && playerLine == null && this.onTipTalked) this.onTipTalked(dlg.talker, res.text);
    this.hudDirty = true;
    this.pushHud(true);
  },

  /* ------------------------------------------------------------------ */
  /* Automatic reactions (barks)                                         */
  /* ------------------------------------------------------------------ */

  emitBark(this: any, event: AiEvent, radius: number, target?: Talker) {
    if (this.screen !== 'playing' || !this.aiNpc) return;
    if (this.aiDialogueState?.open) return;
    if (this.aiNpc.isBusy()) return;
    if (this.time < this.aiNextBarkAt) return;
    let talker: Talker | null = target ?? null;
    if (!talker) {
      let best: Ped | null = null;
      let bestD = radius;
      const px = this.px();
      const pz = this.pz();
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      for (const p of this.peds.peds as Ped[]) {
        if (!p.active || p.dead || p.faction !== 'civilian' || p.state === 'down' || p.state === 'fight') continue;
        const dx = p.x - px;
        const dz = p.z - pz;
        const d = Math.hypot(dx, dz);
        if (d > bestD) continue;
        // must be roughly in front of the camera so the player can see the reaction
        const dot = (dx * fwdX + dz * fwdZ) / (d || 1);
        if (d > 2.2 && dot < 0.15) continue;
        const cd = this.aiBarkCd.get(p.id) ?? -99;
        if (this.time - cd < 14) continue;
        best = p;
        bestD = d;
      }
      if (!best) return;
      const role: NpcRole = best.id % 5 === 0 ? 'shopkeeper' : 'ped';
      talker = {
        kind: 'ped',
        targetId: best.id,
        persona: makePersona(best.id, role),
        x: best.x,
        z: best.z,
        ped: best,
      };
    }
    const cd = this.aiBarkCd.get(talker.targetId) ?? -99;
    if (!target && this.time - cd < 14) return;
    this.aiBarkCd.set(talker.targetId, this.time);
    this.aiNextBarkAt = this.time + 6.5;
    if (talker.ped) {
      talker.ped.yaw = Math.atan2(this.px() - talker.ped.x, this.pz() - talker.ped.z);
      this.aiLastBarkTarget = talker.targetId;
    }
    const bark: DialogueState = {
      open: false,
      auto: true,
      talker,
      persona: talker.persona,
      playerLine: '',
      line: '',
      thinking: true,
      source: 'none',
      history: [],
      seq: 1,
      until: 0,
    };
    this.aiBarkState = bark;
    this.hudDirty = true;
    this.pushHud(true);
    void this.aiBarkRequest(bark, event);
  },

  async aiBarkRequest(this: any, bark: DialogueState, event: AiEvent) {
    const ai: NpcAi = this.aiNpc;
    if (!ai) return;
    const ctx = this.aiContext(event === 'bumped');
    ctx.gunOut = event === 'gunOut' ? true : ctx.gunOut;
    ctx.stolenCar = event === 'stolen' ? true : ctx.stolenCar;
    ctx.policeNear = event === 'police' ? true : ctx.policeNear;
    _ai.lastMessages = buildMessages(bark.persona, ctx, null, event, []);
    const res = await ai.reply(bark.persona, ctx, null, event, [], bark.talker.targetId);
    if (this.aiBarkState !== bark) return;
    if (res.cancelled) {
      // cancelled because the NPC went off screen: stay silent and scripted
      this.aiBarkState = null;
      this.hudDirty = true;
      return;
    }
    bark.line = res.text;
    bark.source = res.source;
    this.aiLastBarkEvent = event;
    this.aiLastBarkIntent = res.intent;
    bark.thinking = false;
    bark.until = this.time + 5.2;
    ai.speak(res.text, bark.persona);
    this.hudDirty = true;
    this.pushHud(true);
  },

  /* ------------------------------------------------------------------ */
  /* Tick: prompt, reactions, cooldowns, off-screen cancel               */
  /* ------------------------------------------------------------------ */

  aiTick(this: any, dt: number) {
    const ai: NpcAi | null = this.aiNpc;
    if (!ai) return;
    // talk prompt
    const talker = this.aiDialogueState?.open ? null : this.findTalker();
    this.aiTalker = talker;
    this.talkPromptText = talker && !this.aiDialogueState?.open ? (talker.tipJob ? `[T] Ask ${talker.persona.name} about work` : `[T] Talk to ${talker.persona.name}`) : '';
    if (this.aiDialogueState?.open) {
      const t: Talker = this.aiDialogueState.talker;
      const pos = this.talkerPos(t);
      if (pos) {
        this.aiDialogueState.talker.x = pos.x;
        this.aiDialogueState.talker.z = pos.z;
      }
    }

    // cancel a running generation when its NPC leaves the view or goes away
    if (ai.isBusy()) {
      const act: DialogueState | null = this.aiDialogueState?.thinking ? this.aiDialogueState : this.aiBarkState?.thinking ? this.aiBarkState : null;
      if (act) {
        const pos = this.talkerPos(act.talker);
        let off = !pos;
        if (pos) {
          const dx = pos.x - this.px();
          const dz = pos.z - this.pz();
          const d = Math.hypot(dx, dz);
          const fwdX = Math.sin(this.camYaw);
          const fwdZ = Math.cos(this.camYaw);
          const dot = d > 0.01 ? (dx * fwdX + dz * fwdZ) / d : 1;
          const limit = act.auto ? 11 : 16;
          if (d > limit || (d > 3 && dot < -0.15)) off = true;
        }
        if (off) {
          ai.cancelActive();
          if (act.auto) {
            this.aiBarkState = null;
          } else {
            // NPC walked out of sight while talking: close the chat and keep the scripted line fallback
            this.closeDialogue(true);
          }
          this.hudDirty = true;
        }
      }
    }

    // expire finished barks
    if (this.aiBarkState && !this.aiBarkState.thinking && this.time > this.aiBarkState.until) {
      this.aiBarkState = null;
      this.hudDirty = true;
    }

    if (this.screen !== 'playing') return;

    // "gun drawn": switching to a gun (or aiming / firing) counts, not just holding one
    if (this.weapon !== this.aiPrevWeapon) {
      if (this.weapon !== 'fists') this.aiGunDrawnAt = this.time;
      this.aiPrevWeapon = this.weapon;
    }
    // reaction triggers (rising edges)
    const ctx = this.aiContext(false);
    const policeEdge = ctx.policeNear && (!this.aiPrevPolice || this.time > (this.aiNextPoliceBarkAt ?? 0));
    if (ctx.gunOut && !this.aiPrevGun) this.emitBark('gunOut', 11);
    else if (ctx.stolenCar && !this.aiPrevStolen) this.emitBark('stolen', 12);
    else if (policeEdge) {
      this.emitBark('police', 12);
      this.aiNextPoliceBarkAt = this.time + 24;
    }
    this.aiPrevGun = ctx.gunOut;
    this.aiPrevStolen = ctx.stolenCar;
    this.aiPrevPolice = ctx.policeNear;

    // bumped: player on foot runs into a pedestrian
    if (!this.carObj && this.player) {
      const spd = Math.hypot(this.player.vx, this.player.vz);
      if (spd > 2.2 && this.time - this.aiLastBumpAt > 1.6) {
        let hit: Ped | null = null;
        let hd = 1.05;
        for (const p of this.peds.peds as Ped[]) {
          if (!p.active || p.dead || p.faction !== 'civilian' || p.state === 'down' || p.state === 'fight') continue;
          const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
          if (d < hd) {
            hd = d;
            hit = p;
          }
        }
        if (hit) {
          this.aiLastBumpAt = this.time;
          const role: NpcRole = hit.id % 5 === 0 ? 'shopkeeper' : 'ped';
          this.emitBark('bumped', 4, {
            kind: 'ped',
            targetId: hit.id,
            persona: makePersona(hit.id, role),
            x: hit.x,
            z: hit.z,
            ped: hit,
          });
        }
      }
    }
    void dt;
  },

  talkerPos(this: any, t: Talker): { x: number; z: number } | null {
    if (t.kind === 'ped') {
      const p = t.ped;
      if (!p || !p.active || p.dead || p.state === 'down' || p.state === 'fight') return null;
      return { x: p.x, z: p.z };
    }
    const c = t.car;
    if (!c || c.wrecked) return null;
    if (Math.hypot(c.x - this.px(), c.z - this.pz()) > 40) return null;
    return { x: c.x, z: c.z };
  },

  /** Distance LOD and culling: far pedestrians, traffic, parked cars and signal bulbs cost no draw calls. */
  perfLod(this: any, dt: number) {
    const acc = (this.lodAcc || 0) + dt;
    if (acc < 0.2) {
      this.lodAcc = acc;
      return;
    }
    this.lodAcc = 0;
    const px = this.px();
    const pz = this.pz();
    const cam = this.scene.activeCamera;
    const cx = cam ? cam.position.x : px;
    const cz = cam ? cam.position.z : pz;
    // pass 10 crowd LOD: tiers 0 near / 1 mid / 2 billboard + instanced far billboards
    this.pass10?.lod?.update(this.peds?.peds ?? [], this.cars, cx, cz);
    // pedestrians: hide the skinned model at billboard range, only cast a shadow when near
    for (const p of this.peds?.peds ?? []) {
      const h = p.human;
      if (!h) continue;
      const tier = p.lodTier ?? 0;
      if (h.model) {
        const vis = tier < 2;
        if (h.model.visible !== vis) h.model.visible = vis;
        if (h.merged?.mesh) {
          const sh = tier === 0;
          if (h.merged.mesh.castShadow !== sh) h.merged.mesh.castShadow = sh;
        }
      }
    }
    // vehicles: hide far parked and traffic cars (traffic swaps to a billboard), drop wheels and shadows at distance
    for (const c of this.cars) {
      if (c.isPlayer) continue;
      const d = Math.hypot(c.x - cx, c.z - cz);
      const limit = c.role === 'parked' ? 140 : 240;
      const vis = d < limit && c._lodHide !== true;
      if (c.root._obj.visible !== vis) c.root._obj.visible = vis;
      if (!vis) continue;
      const wheelsVis = d < 65;
      for (const w of c.gltfWheels) if (w.pivot.visible !== wheelsVis) w.pivot.visible = wheelsVis;
      for (const w of c.wheels) if (w.mesh.isEnabled !== wheelsVis) w.mesh.setEnabled(wheelsVis);
      if (c.body?._obj) {
        c.body._obj.traverse((o: any) => {
          if (o.isMesh) {
            const sh = d < 48 && /body/i.test(o.name || '');
            if (o.castShadow !== sh) o.castShadow = sh;
          }
        });
      }
    }
    // traffic-light bulbs: tiny spheres, only drawn near the camera
    for (const l of this.world?.lights ?? []) {
      const near = Math.abs(l.ns.position.x - cx) < 135 && Math.abs(l.ns.position.z - cz) < 135;
      if (l.ns.isEnabled !== near) l.ns.setEnabled(near);
      if (l.ew.isEnabled !== near) l.ew.setEnabled(near);
    }
  },

  /** Test hook: run one full scripted/embedded reply synchronously-ish for checks. */
  aiDebug(this: any) {
    const ai: NpcAi | null = this.aiNpc;
    const dlg: DialogueState | null = this.aiDialogueState;
    const bark: DialogueState | null = this.aiBarkState;
    return {
      aiNpc: ai ? ai.hud() : null,
      stats: ai ? { ...ai.stats } : null,
      dialogue: dlg
        ? { open: dlg.open, name: dlg.persona.name, role: dlg.persona.role, playerLine: dlg.playerLine, line: dlg.line, thinking: dlg.thinking, source: dlg.source, history: dlg.history.length }
        : null,
      bark: bark ? { name: bark.persona.name, role: bark.persona.role, line: bark.line, thinking: bark.thinking, source: bark.source } : null,
      talkPrompt: this.talkPromptText,
      lastMessages: _ai.lastMessages,
      lastContext: this.aiLastContext ?? null,
      lastIntent: this.aiLastIntent ?? null,
      lastBarkEvent: this.aiLastBarkEvent ?? null,
      canVoice: NpcAi.recognitionSupported(),
      canSpeak: NpcAi.speechSupported(),
      speechOn: ai ? ai.speechOn : true,
      activeTalker: this.aiTalker ? { name: this.aiTalker.persona.name, role: this.aiTalker.persona.role, pitch: this.aiTalker.persona.pitch, rate: this.aiTalker.persona.rate } : null,
    };
  },

  voiceListen(this: any, onText: (text: string, final: boolean) => void, onEnd: (err?: string) => void) {
    const ai: NpcAi | null = this.aiNpc;
    if (!ai) return null;
    return ai.listenOnce(onText, onEnd);
  },

  aiView(this: any): DialogueView | null {
    const d: DialogueState | null = this.aiDialogueState?.open ? this.aiDialogueState : this.aiBarkState;
    if (!d) return null;
    return {
      open: d.open,
      auto: d.auto,
      name: d.persona.name,
      role: d.persona.role,
      pitch: d.persona.pitch,
      rate: d.persona.rate,
      text: d.line,
      playerLine: d.playerLine,
      thinking: d.thinking,
      source: d.source,
      canVoice: NpcAi.recognitionSupported(),
      voice: d.line && d.source !== 'none' ? (this.voice?.ready && this.settings.voiceOn !== false ? 'local' : NpcAi.speechSupported() ? 'browser' : 'off') : 'off',
    };
  },
};

export type GameExtras4Shape = typeof GameExtras4;
export { scriptedLine };
