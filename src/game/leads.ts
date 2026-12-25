/* Pass 10 lead characters: three named faces with fixed looks, voices and personalities.
 * They stand near the Westminster spawn, can be talked to like any pedestrian, and keep a
 * bounded role: they only talk (wording comes from the scripted base or the optional local
 * model); money, jobs, weapons and mission state stay in game code. */
import { makePersona, registerPersonaLines, type NpcPersona, type NpcRole } from './aiNpc';
import type { HumanLook } from './skins';
import type { LeadSpawn } from './actors';

export interface LeadDef {
  id: string;
  name: string;
  role: NpcRole;
  look: HumanLook;
  trait: string;
  pitch: number;
  rate: number;
  /** Spawn offset from the player spawn (game metres). */
  dx: number;
  dz: number;
  /** Favourite job kind this contact points the player to. */
  jobKind: string;
  blurb: string;
}

export const LEADS: LeadDef[] = [
  {
    id: 'mara',
    name: 'Mara Voss',
    role: 'shopkeeper',
    trait: 'fixer who always knows which job is about to pay',
    pitch: 1.06,
    rate: 1.02,
    dx: -3.4,
    dz: 2.1,
    jobKind: 'delivery',
    blurb: 'The Peckham Firm fixer. She finds the work; you do the driving.',
    look: {
      key: 'lead_mara',
      build: 'suit',
      shirt: '#5a1f2e',
      shirt2: '#f2e7d0',
      pants: '#1b1a22',
      skin: '#b07448',
      hair: '#141010',
      hairStyle: 'bun',
      logo: '',
      shorts: false,
      model: 'female_alternative',
    },
  },
  {
    id: 'dex',
    name: 'Dex Okafor',
    role: 'shopkeeper',
    trait: 'Westminster Motors mechanic with grease on his hands and a spare set of plates',
    pitch: 0.78,
    rate: 0.95,
    dx: 3.1,
    dz: 2.8,
    jobKind: 'theft',
    blurb: 'Westminster Motors mechanic. He knows which cars are worth lifting.',
    look: {
      key: 'lead_dex',
      build: 'hivis',
      shirt: '#1d4f8a',
      shirt2: '#ffb01f',
      pants: '#232a36',
      skin: '#6a3d22',
      hair: '#16120f',
      hairStyle: 'cap',
      logo: '',
      shorts: false,
      capColor: '#1d4f8a',
      model: 'male_longsleeve',
    },
  },
  {
    id: 'nia',
    name: 'Nia Clarke',
    role: 'ped',
    trait: 'night-shift cabbie who hears everything that happens inside the North Circular',
    pitch: 1.24,
    rate: 1.06,
    dx: -1.6,
    dz: -3.1,
    jobKind: 'race',
    blurb: 'Cabbie on the night shift. She knows who is racing and where.',
    look: {
      key: 'lead_nia',
      build: 'jacket',
      shirt: '#e2b330',
      shirt2: '#14141c',
      pants: '#16181f',
      skin: '#8a5632',
      hair: '#1a1410',
      hairStyle: 'long',
      logo: '',
      shorts: false,
      model: 'female_casual',
    },
  },
];

const byId = new Map(LEADS.map((l) => [l.id, l]));

export function leadDef(id: string): LeadDef | null {
  return byId.get(id) ?? null;
}

/** Fixed persona for a lead, so the same character always sounds the same in text and voice. */
export function leadPersona(def: LeadDef): NpcPersona {
  const id = 900 + LEADS.indexOf(def) * 7;
  const base = makePersona(id, def.role, def.name);
  return { ...base, key: `lead:${def.id}`, name: def.name, trait: def.trait, pitch: def.pitch, rate: def.rate };
}

export function leadPersonaById(id: string): NpcPersona | null {
  const def = byId.get(id);
  return def ? leadPersona(def) : null;
}

/** Build spawn instructions near the player spawn, sliding around collisions. */
export function buildLeadSpawns(world: any, spawn: { x: number; z: number }): LeadSpawn[] {
  const out: LeadSpawn[] = [];
  for (const def of LEADS) {
    let x = spawn.x + def.dx;
    let z = spawn.z + def.dz;
    // nudge out of any building/prop collider and keep a small gap between leads
    for (let tries = 0; tries < 14; tries++) {
      const col = world.collideCircle(x, z, 0.5);
      const pc = world.collideProps(col.x, col.z, 0.5);
      x = pc.x;
      z = pc.z;
      let clash = false;
      for (const o of out) if (Math.hypot(o.x - x, o.z - z) < 1.6) clash = true;
      if (!clash) break;
      const a = tries * 1.7 + 0.4;
      x = spawn.x + def.dx + Math.cos(a) * (1.2 + tries * 0.2);
      z = spawn.z + def.dz + Math.sin(a) * (1.2 + tries * 0.2);
    }
    out.push({ id: def.id, name: def.name, look: def.look, x, z, yaw: Math.atan2(spawn.x - x, spawn.z - z) });
  }
  return out;
}

/** Scripted base lines for lead characters. The local model may reword them but never changes their meaning. */
const LEAD_LINES: Record<string, Record<string, string[]>> = {
  'lead:mara': {
    greet: [
      'You are the new pair of hands. Good. Keep the car clean and the phone on.',
      'Mara Voss. I move work to people who show up. Show up.',
      'Word travels fast round here. You want paying jobs, press M and pick one.',
    ],
    jobs: [
      'Open the job phone on M. Deliveries pay fast, the rest pays more if you do not crash.',
      'There is always work on M. Start with a delivery, then come back for the bigger scores.',
    ],
    city: ['Westminster is all cameras and politicians. Keep your business on the side streets.'],
    thanks: ['Do not thank me yet. Thank me when the money clears.'],
  },
  'lead:dex': {
    greet: [
      'Dex. Westminster Motors is mine. Bring me a motor worth lifting and we both eat.',
      'If it has four wheels and a key, I can move it. Press M and look at the car jobs.',
      'Mind the tools. What do you need, a car or a job?',
    ],
    car: ['Any motor can be lifted with F. The Marlin GT and the racer are the ones worth money.'],
    jobs: ['Car jobs pay best. Press M, read the brief, and bring the motor back in one piece.'],
    thanks: ['Yeah, yeah. Keep the paintwork clean.'],
  },
  'lead:nia': {
    greet: [
      'Nia. I drive nights. You want to know where the races are, you ask me.',
      'Cab is parked round the corner. I hear every radio call in this city.',
      'Long night? It gets longer. Press M if you need work.',
    ],
    directions: ['Use the map on N. Click the road you want and follow the pink line. Faster than asking me.'],
    policeThreat: ['Cops cannot chase what they cannot see. Side streets and back lanes, then change cars.'],
    thanks: ['No charge for the tip. Keep it off my cab.'],
  },
};
for (const key of Object.keys(LEAD_LINES)) registerPersonaLines(key, LEAD_LINES[key]);
