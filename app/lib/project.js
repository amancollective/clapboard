// A project is a script plus its shots. This file creates, checks and
// packs projects; db.js stores them and their frame images in the browser.

import { parse } from './fountain.js';
import { sceneKeys, reconcile, newShot } from './shots.js';

export const VERSION = 1;

export const SAMPLE = `Title: The Last Bus
Credit: Written by
Author: Your Name
Draft date: First draft

EXT. HIGH STREET - NIGHT

Rain bounces off the pavement. A night bus pulls away from the stop.

MAYA (30s, soaked, one shoe untied) sprints after it.

MAYA
Wait! Please!

The bus doesn't wait. Its tail lights shrink into the rain.

INT. NIGHT BUS - CONTINUOUS

The DRIVER (60s) glances at his mirror. A small smile.

DRIVER
(to himself)
Every night.

He pulls over.

EXT. HIGH STREET - NIGHT

Maya catches up, breathless, and climbs aboard.

MAYA
Thank you. Every night, I know.

DRIVER
Every night.

FADE OUT.
`;

export function newProject(title = 'Untitled', script = '') {
  const now = new Date().toISOString();
  return { version: VERSION, id: globalThis.crypto?.randomUUID?.() ?? `p${Date.now().toString(36)}`, title, script, shots: {}, keys: [], created: now, updated: now };
}

export function sampleProject() {
  const p = newProject('The Last Bus', SAMPLE);
  const keys = sceneKeys(parse(SAMPLE).scenes);
  p.keys = keys;
  p.shots = {
    [keys[0]]: [
      newShot({ size: 'Wide', move: 'Static', lens: '24mm', description: 'Bus stop in the rain. The bus pulls away.' }),
      newShot({ size: 'Medium', move: 'Tracking', lens: '35mm', description: 'Maya runs into frame, chasing.' }),
      newShot({ size: 'Close-up', angle: 'Low', lens: '50mm', description: 'Untied shoelace splashing through a puddle.' }),
    ],
    [keys[1]]: [newShot({ size: 'Medium close-up', lens: '35mm', description: 'Driver checks the mirror. Small smile.' })],
    [keys[2]]: [newShot({ size: 'Two shot', move: 'Handheld', lens: '28mm', description: 'Maya climbs aboard. Driver nods.' })],
  };
  return p;
}

// Updates the script and keeps every shot with its scene.
export function updateScript(project, script) {
  const keys = sceneKeys(parse(script).scenes);
  const { shots } = reconcile(project.keys || [], keys, project.shots || {});
  const t = parse(script).title?.title;
  return { ...project, script, keys, shots, title: t ? t.replace(/[*_]/g, '').trim() : project.title, updated: new Date().toISOString() };
}

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// Checks a project read from storage or a project file.
export function validate(p) {
  if (!p || typeof p !== 'object' || typeof p.script !== 'string') throw new Error('This isn’t a Clapboard project file.');
  if (p.version > VERSION) throw new Error('This project is from a newer Clapboard. Update Clapboard and try again.');
  const shots = {};
  for (const [k, list] of Object.entries(p.shots || {})) {
    if (!Array.isArray(list)) continue;
    shots[str(k, 300)] = list.filter((s) => s && typeof s === 'object').map((s) => newShot({
      id: str(s.id, 80) || undefined,
      size: str(s.size, 40), angle: str(s.angle, 40), move: str(s.move, 40), lens: str(s.lens, 40),
      description: str(s.description, 4000), notes: str(s.notes, 4000), frame: str(s.frame, 80) || null, done: !!s.done,
    }));
  }
  return {
    version: VERSION, id: str(p.id, 80) || newProject().id, title: str(p.title, 200) || 'Untitled', script: p.script.slice(0, 2_000_000),
    shots, keys: Array.isArray(p.keys) ? p.keys.map((k) => str(k, 300)) : sceneKeys(parse(p.script).scenes),
    created: str(p.created, 40), updated: str(p.updated, 40),
  };
}

// Packs a project and its frames into one file. Frames are given as
// { id: dataURL } and only frames the project uses are included.
export function pack(project, frames = {}) {
  const used = new Set(Object.values(project.shots).flat().map((s) => s.frame).filter(Boolean));
  const keep = Object.fromEntries(Object.entries(frames).filter(([id]) => used.has(id)));
  return JSON.stringify({ app: 'clapboard', ...project, frames: keep });
}

export function unpack(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This isn’t a Clapboard project file.'); }
  const project = validate(data);
  const frames = {};
  for (const [id, url] of Object.entries(data.frames || {})) {
    if (typeof url === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) frames[id] = url;
  }
  return { project, frames };
}
