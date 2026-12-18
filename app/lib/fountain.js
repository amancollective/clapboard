// Reads Fountain, the plain-text screenplay format (https://fountain.io),
// into a list of elements: scene headings, action, dialogue and the rest.

const SCENE_RE = /^(?:int|ext|est|int\.?\/ext|i\/e|i\.\/e)[.\s]/i;
const TRANSITION_RE = /^[A-Z0-9 .,'’\-]+TO:$/;
const CHARACTER_RE = /^(?=.*[A-Z])[A-Z0-9 ._\-'’#&]+(?:\s*\([^)]*\))*\s*\^?$/;

function stripComments(text) {
  // Boneyard /* */ disappears entirely. Notes [[ ]] are kept separately.
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
}

function splitNotes(line) {
  const notes = [];
  const text = line.replace(/\[\[([\s\S]*?)\]\]/g, (_, n) => { notes.push(n.trim()); return ''; });
  return { text: text.replace(/\s+$/, ''), notes };
}

const TITLE_KEYS = new Set(['title', 'credit', 'author', 'authors', 'source', 'draft date', 'date', 'contact', 'notes', 'copyright', 'revision']);

export function parseTitlePage(lines) {
  if (!lines.length || !/^[A-Za-z][A-Za-z ]*:/.test(lines[0])) return { fields: null, rest: 0 };
  const fields = {};
  let key = null, i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) break;
    const m = line.match(/^([A-Za-z][A-Za-z ]*):\s*(.*)$/);
    if (m && !/^\s/.test(line)) {
      key = m[1].trim().toLowerCase();
      fields[key] = m[2] ? [m[2].trim()] : [];
    } else if (key) {
      fields[key].push(line.trim());
    } else {
      return { fields: null, rest: 0 };
    }
  }
  // A transition such as CUT TO: on the first line looks like a key, so a
  // title page needs at least one of the usual keys.
  if (!Object.keys(fields).some((k) => TITLE_KEYS.has(k))) return { fields: null, rest: 0 };
  return { fields, rest: i };
}

const isBlank = (l) => l === undefined || l.trim() === '';

// Returns { title, elements, scenes }. Each element has a type and text and
// the line it came from (counted from 1), so the editor can jump to it.
export function parse(source) {
  const raw = stripComments(String(source).replace(/\r\n?/g, '\n').replace(/\t/g, '    '));
  const lines = raw.split('\n');
  const { fields, rest } = parseTitlePage(lines);
  const elements = [];
  const scenes = [];
  let i = rest;
  let action = null;

  const flushAction = () => {
    if (!action) return;
    while (action.lines.length && !action.lines[action.lines.length - 1].trim()) action.lines.pop();
    if (action.lines.length) elements.push({ type: 'action', text: action.lines.join('\n'), line: action.line, ...(action.centered ? { centered: true } : {}) });
    action = null;
  };
  const push = (el) => { flushAction(); elements.push(el); };

  for (; i < lines.length; i++) {
    const { text: line, notes } = splitNotes(lines[i]);
    const ln = i + 1;
    const prevBlank = i === rest || isBlank(splitNotes(lines[i - 1] ?? '').text);
    const nextBlank = isBlank(lines[i + 1] === undefined ? undefined : splitNotes(lines[i + 1]).text);
    const t = line.trim();

    if (!t) {
      if (notes.length) { push({ type: 'note', text: notes.join(' '), line: ln }); continue; }
      // Two spaces on a line keep a blank line inside action.
      if (action && line.length >= 2 && line === '  ') { action.lines.push(''); continue; }
      flushAction();
      continue;
    }

    if (/^={3,}$/.test(t)) { push({ type: 'page_break', line: ln }); continue; }
    if (/^#+/.test(t)) { const d = t.match(/^#+/)[0].length; push({ type: 'section', depth: d, text: t.slice(d).trim(), line: ln }); continue; }
    if (/^=(?!=)/.test(t)) { push({ type: 'synopsis', text: t.slice(1).trim(), line: ln }); continue; }
    if (/^~/.test(t)) { push({ type: 'lyrics', text: t.slice(1).trim(), line: ln }); continue; }
    if (/^>.*<$/.test(t)) { push({ type: 'centered', text: t.slice(1, -1).trim(), line: ln }); continue; }

    // Scene heading: forced with a full stop, or starting INT./EXT. on its own line.
    const forcedScene = /^\.[^.]/.test(t);
    if ((forcedScene || SCENE_RE.test(t)) && prevBlank) {
      let heading = forcedScene ? t.slice(1).trim() : t;
      let number = null;
      const nm = heading.match(/\s*#([\w.\-]+)#\s*$/);
      if (nm) { number = nm[1]; heading = heading.slice(0, nm.index).trim(); }
      const scene = { type: 'scene', text: heading.toUpperCase(), number, index: scenes.length, line: ln };
      push(scene);
      scenes.push({ index: scene.index, heading: scene.text, number, line: ln });
      continue;
    }

    if ((/^>/.test(t) || (TRANSITION_RE.test(t) && prevBlank && nextBlank)) && !/^>.*<$/.test(t)) {
      push({ type: 'transition', text: t.replace(/^>\s*/, '').toUpperCase(), line: ln });
      continue;
    }

    // Character: forced with @, or an all-capitals line after a blank line
    // with dialogue straight after it.
    const forcedChar = /^@/.test(t);
    if (!action && prevBlank && !nextBlank && (forcedChar || (CHARACTER_RE.test(t) && !/^!/.test(t)))) {
      let name = forcedChar ? t.slice(1).trim() : t;
      const dual = /\^\s*$/.test(name);
      if (dual) name = name.replace(/\s*\^\s*$/, '');
      const ext = [];
      name = name.replace(/\s*\(([^)]*)\)/g, (_, e) => { ext.push(e.trim()); return ''; }).trim();
      const block = { type: 'dialogue', character: name, extension: ext.join(', '), dual, lines: [], line: ln };
      let j = i + 1;
      for (; j < lines.length; j++) {
        const { text: dl, notes: dn } = splitNotes(lines[j]);
        const dt = dl.trim();
        if (!dt) {
          if (dl === '  ') { block.lines.push({ type: 'dialogue', text: '' }); continue; }
          if (dn.length) continue;
          break;
        }
        if (/^\(.*\)$/.test(dt)) block.lines.push({ type: 'parenthetical', text: dt });
        else if (block.lines.length && block.lines[block.lines.length - 1].type === 'dialogue' && block.lines[block.lines.length - 1].text) {
          block.lines[block.lines.length - 1].text += '\n' + dt;
        } else block.lines.push({ type: 'dialogue', text: dt });
      }
      push(block);
      i = j - 1;
      continue;
    }

    // Everything else is action.
    const text = /^!/.test(t) ? line.replace(/^\s*!/, '') : line.replace(/^\s+/, (s) => (s.length >= 4 ? s : ''));
    if (!action) action = { lines: [], line: ln };
    action.lines.push(text);
  }
  flushAction();

  // Pair dual dialogue: a block marked ^ sits beside the block before it.
  for (let k = 1; k < elements.length; k++) {
    if (elements[k].type === 'dialogue' && elements[k].dual && elements[k - 1].type === 'dialogue') elements[k - 1].dualLeft = true;
  }

  const title = fields ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.join('\n')])) : null;
  return { title, elements, scenes };
}

// Splits text with Fountain emphasis into runs: *italic*, **bold**,
// ***bold italic*** and _underline_. A backslash keeps a * or _ as it is.
export function runs(text) {
  const out = [];
  const st = { b: false, i: false, u: false };
  let buf = '';
  const flush = () => { if (buf) out.push({ text: buf, ...(st.b ? { b: true } : {}), ...(st.i ? { i: true } : {}), ...(st.u ? { u: true } : {}) }); buf = ''; };
  const s = String(text);
  // Only treat a marker as emphasis when it has a partner on the same line.
  const has = (marker, from) => {
    const nl = s.indexOf('\n', from);
    for (let k = s.indexOf(marker, from); k !== -1 && (nl === -1 || k < nl); k = s.indexOf(marker, k + 1)) {
      if (s[k - 1] !== '\\' && s[k - 1] !== ' ' && k > from) return true;
    }
    return false;
  };
  const opens = (k, n) => s[k + n] && !/\s/.test(s[k + n]);
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === '\\' && (s[k + 1] === '*' || s[k + 1] === '_')) { buf += s[k + 1]; k++; continue; }
    if (c === '*') {
      const n = s.startsWith('***', k) ? 3 : s.startsWith('**', k) ? 2 : 1;
      const marker = '*'.repeat(n);
      const closing = n === 3 ? st.b && st.i : n === 2 ? st.b : st.i;
      if (closing || (opens(k, n) && has(marker, k + n))) {
        flush();
        if (n === 3) { st.b = !closing; st.i = !closing; } else if (n === 2) st.b = !st.b; else st.i = !st.i;
        k += n - 1; continue;
      }
    }
    if (c === '_' && (st.u || (opens(k, 1) && has('_', k + 1)))) { flush(); st.u = !st.u; continue; }
    buf += c;
  }
  flush();
  return out;
}

export const plain = (text) => runs(text).map((r) => r.text).join('');
