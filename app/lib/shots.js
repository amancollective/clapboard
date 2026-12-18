// Shot lists linked to scenes. Each scene is known by its heading and which
// time that heading appears (the second INT. KITCHEN - DAY is a different
// scene from the first), so moving scenes around keeps their shots with them.

export const SIZES = ['', 'Extreme wide', 'Wide', 'Full', 'Medium wide', 'Medium', 'Medium close-up', 'Close-up', 'Extreme close-up', 'Over the shoulder', 'Two shot', 'Point of view', 'Insert'];
export const MOVES = ['', 'Static', 'Pan', 'Tilt', 'Push in', 'Pull out', 'Dolly', 'Tracking', 'Handheld', 'Steadicam', 'Crane', 'Drone', 'Zoom'];
export const ANGLES = ['', 'Eye level', 'High', 'Low', 'Overhead', 'Dutch'];

const norm = (h) => h.toUpperCase().replace(/\s+/g, ' ').trim();

export function sceneKeys(scenes) {
  const seen = new Map();
  return scenes.map((s) => {
    const h = norm(s.heading);
    const n = (seen.get(h) || 0) + 1;
    seen.set(h, n);
    return `${h}#${n}`;
  });
}

export function newShot(fields = {}) {
  return {
    id: fields.id || (globalThis.crypto?.randomUUID?.() ?? `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`),
    size: '', angle: '', move: '', lens: '', description: '', notes: '', frame: null, done: false,
    ...fields,
  };
}

// After an edit, finds shots whose scene heading changed and moves them to the
// new heading when it's clear which scene they belong to: the scene in the
// same position whose new heading has no shots of its own yet.
export function reconcile(prevKeys, nextKeys, shots) {
  const out = { ...shots };
  const next = new Set(nextKeys);
  const prev = new Set(prevKeys);
  const moved = [];
  prevKeys.forEach((key, i) => {
    if (next.has(key) || !out[key]?.length) return;
    // Look for the scene in the same place, or the one beside it when a
    // scene was added or removed nearby.
    for (const j of [i, i + 1, i - 1]) {
      const cand = nextKeys[j];
      if (cand && !prev.has(cand) && !out[cand]?.length) {
        out[cand] = out[key];
        delete out[key];
        moved.push({ from: key, to: cand });
        break;
      }
    }
  });
  return { shots: out, moved };
}

// Shots whose scene is no longer in the script, so the app can offer to move
// them or delete them, never lose them silently.
export function orphans(keys, shots) {
  const have = new Set(keys);
  return Object.entries(shots).filter(([k, list]) => !have.has(k) && list.length).map(([key, list]) => ({ key, heading: key.replace(/#\d+$/, ''), shots: list }));
}

// Shot numbers: the scene number, then A, B, C… and after Z, AA, AB…
export function shotLetter(i) {
  let s = '';
  i += 1;
  while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

export function shotNumber(scene, i) {
  return `${scene.number || scene.index + 1}${shotLetter(i)}`;
}

export function progress(keys, shots) {
  let total = 0, framed = 0, done = 0, scenesWith = 0;
  for (const k of keys) {
    const list = shots[k] || [];
    if (list.length) scenesWith++;
    total += list.length;
    framed += list.filter((s) => s.frame).length;
    done += list.filter((s) => s.done).length;
  }
  return { scenes: keys.length, scenesWith, total, framed, done };
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s;
};

// The shot list as CSV for a spreadsheet or scheduling app. Cells that a
// spreadsheet might run as a formula are quoted with a leading apostrophe.
export function shotListCSV(scenes, shots) {
  const keys = sceneKeys(scenes);
  const rows = [['Shot', 'Scene', 'Size', 'Angle', 'Movement', 'Lens', 'Description', 'Notes', 'Frame', 'Done']];
  scenes.forEach((sc, i) => {
    (shots[keys[i]] || []).forEach((s, n) => rows.push([shotNumber(sc, n), sc.heading, s.size, s.angle, s.move, s.lens, s.description, s.notes, s.frame ? 'Yes' : '', s.done ? 'Yes' : '']));
  });
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
