// Lays a parsed script out as screenplay pages in the standard format:
// Courier 12 point, ten characters to the inch, six lines to the inch,
// so every page holds about a minute of screen time.

import { runs } from './fountain.js';

export const PAPER = {
  letter: { width: 8.5, height: 11, lines: 54 },
  a4: { width: 8.27, height: 11.69, lines: 58 },
};

// Where each kind of line sits, in characters from the left text margin
// (1.5 inches from the paper's edge), and how wide it may run.
export const LAYOUT = {
  scene: { indent: 0, width: 60 },
  action: { indent: 0, width: 60 },
  character: { indent: 22, width: 38 },
  parenthetical: { indent: 16, width: 25 },
  dialogue: { indent: 10, width: 35 },
  transition: { indent: 0, width: 60, align: 'right' },
  centered: { indent: 0, width: 60, align: 'center' },
  lyrics: { indent: 10, width: 35, italic: true },
};

// Wraps runs of text to a width in characters, keeping words whole where it
// can. Returns lines, each a list of runs.
export function wrapRuns(list, width) {
  const lines = [[]];
  let len = 0;
  const push = (run, text) => { if (text) lines[lines.length - 1].push({ ...run, text }); };
  const newline = () => { lines.push([]); len = 0; };
  for (const run of list) {
    const parts = run.text.split(/(\n| +)/);
    for (const part of parts) {
      if (part === '') continue;
      if (part === '\n') { newline(); continue; }
      if (/^ +$/.test(part)) {
        if (len === 0) continue; // no spaces at the start of a line
        if (len + part.length > width) { newline(); continue; }
        push(run, part); len += part.length; continue;
      }
      let word = part;
      if (len + word.length > width && len > 0) {
        // Drop the trailing space of the full line before breaking.
        const last = lines[lines.length - 1];
        const tail = last[last.length - 1];
        if (tail && /^ +$/.test(tail.text)) last.pop(); else if (tail) tail.text = tail.text.replace(/ +$/, '');
        newline();
      }
      while (word.length > width) { push(run, word.slice(0, width - len)); word = word.slice(width - len); newline(); }
      push(run, word); len += word.length;
    }
  }
  const same = (a, b) => !!a.b === !!b.b && !!a.i === !!b.i && !!a.u === !!b.u;
  return lines.map((l) => {
    const last = l[l.length - 1];
    if (last) last.text = last.text.replace(/ +$/, '');
    const merged = [];
    for (const r of l) {
      if (!r.text) continue;
      const prev = merged[merged.length - 1];
      if (prev && same(prev, r)) prev.text += r.text; else merged.push({ ...r });
    }
    return merged;
  });
}

const wrap = (text, kind) => wrapRuns(runs(text), LAYOUT[kind].width).map((r) => ({ kind, runs: r }));

// Turns elements into blocks of lines ready to place on pages.
export function blocks(elements, { sceneNumbers = false } = {}) {
  const out = [];
  for (const el of elements) {
    switch (el.type) {
      case 'scene': {
        const number = sceneNumbers ? (el.number || String(el.index + 1)) : null;
        out.push({ type: 'scene', lines: wrap(el.text, 'scene').map((l, i) => (i === 0 && number ? { ...l, number } : l)), keepWithNext: true, scene: el.index, line: el.line });
        break;
      }
      case 'action': out.push({ type: 'action', lines: wrap(el.text, 'action').map((l) => (el.centered ? { ...l, kind: 'centered' } : l)), line: el.line }); break;
      case 'centered': out.push({ type: 'centered', lines: wrap(el.text, 'centered'), line: el.line }); break;
      case 'lyrics': out.push({ type: 'lyrics', lines: wrap(el.text, 'lyrics'), line: el.line }); break;
      case 'transition': out.push({ type: 'transition', lines: wrap(el.text, 'transition'), line: el.line }); break;
      case 'page_break': out.push({ type: 'page_break' }); break;
      case 'dialogue': {
        const name = el.character + (el.extension ? ` (${el.extension})` : '');
        const body = [];
        for (const part of el.lines) {
          const kind = part.type === 'parenthetical' ? 'parenthetical' : 'dialogue';
          const ls = part.text === '' ? [{ kind, runs: [] }] : wrap(part.text, kind);
          body.push(...ls);
        }
        out.push({ type: 'dialogue', character: name, head: wrap(name, 'character'), lines: body, line: el.line });
        break;
      }
      default: break; // sections, synopses and notes aren't printed
    }
  }
  return out;
}

// Places blocks onto pages. Dialogue that runs over a page ends with (MORE)
// and carries on under the name with (CONT'D). Scene headings never sit alone
// at the bottom of a page.
// Whether a block can begin in the lines left on a page: whole, or split in
// a way the rules allow.
function canStart(blk, room) {
  if (room <= 0) return false;
  if (blk.type === 'dialogue') {
    const all = blk.head.length + blk.lines.length;
    if (all <= room) return true;
    let fit = room - blk.head.length - 1;
    while (fit > 0 && blk.lines[fit - 1].kind === 'parenthetical') fit--;
    return fit >= 2 && blk.lines.length - fit >= 1;
  }
  if (blk.lines.length <= room) return true;
  return blk.type === 'action' && room >= 2 && blk.lines.length - room >= 2;
}

export function paginate(list, { paper = 'letter' } = {}) {
  const max = PAPER[paper].lines;
  const pages = [[]];
  let used = 0;
  const page = () => pages[pages.length - 1];
  const newPage = () => { if (page().length) { pages.push([]); used = 0; } };
  const blank = () => ({ kind: 'blank', runs: [] });
  const place = (lines, meta = {}) => {
    if (used > 0) { page().push(blank()); used++; }
    lines.forEach((l, i) => page().push(i === 0 ? { ...l, ...meta } : l));
    used += lines.length;
  };
  const room = () => max - used - (used > 0 ? 1 : 0);

  for (let b = 0; b < list.length; b++) {
    const blk = list[b];
    if (blk.type === 'page_break') { newPage(); continue; }
    if (blk.type === 'dialogue') {
      const all = [...blk.head, ...blk.lines];
      if (all.length <= room()) { place(all, { line: blk.line }); continue; }
      // Split: keep the name and at least two lines here, and at least one there.
      let fit = room() - blk.head.length - 1;
      while (fit > 0 && blk.lines[fit - 1].kind === 'parenthetical') fit--;
      if (fit >= 2 && blk.lines.length - fit >= 1) {
        place([...blk.head, ...blk.lines.slice(0, fit), { kind: 'character', runs: [{ text: '(MORE)' }] }], { line: blk.line });
        newPage();
        let rest = blk.lines.slice(fit);
        const cont = wrapRuns([{ text: `${blk.character} (CONT'D)` }], LAYOUT.character.width).map((r) => ({ kind: 'character', runs: r }));
        // Very long speeches can run over more than one page.
        while (cont.length + rest.length > max) {
          const n = max - cont.length - 1;
          place([...cont, ...rest.slice(0, n), { kind: 'character', runs: [{ text: '(MORE)' }] }]);
          newPage(); rest = rest.slice(n);
        }
        place([...cont, ...rest]);
        continue;
      }
      newPage();
      place(all, { line: blk.line });
      continue;
    }
    if (blk.keepWithNext && used > 0) {
      const next = list[b + 1];
      const after = room() - blk.lines.length - 1;
      if (blk.lines.length > room() || (next && next.type !== 'page_break' && !canStart(next, after))) newPage();
    }
    if (blk.lines.length <= room()) { place(blk.lines, { line: blk.line, scene: blk.scene }); continue; }
    if (blk.type === 'action' && room() >= 2 && blk.lines.length - room() >= 2) {
      const n = room();
      place(blk.lines.slice(0, n), { line: blk.line });
      let rest = blk.lines.slice(n);
      while (rest.length) { newPage(); const take = rest.slice(0, max); place(take); rest = rest.slice(max); }
      continue;
    }
    newPage();
    let rest = blk.lines;
    place(rest.slice(0, max), { line: blk.line, scene: blk.scene });
    rest = rest.slice(max);
    while (rest.length) { newPage(); place(rest.slice(0, max)); rest = rest.slice(max); }
  }
  return pages.filter((p, i) => p.length || i === 0);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function runHTML(r) {
  let h = esc(r.text);
  if (r.u) h = `<u>${h}</u>`;
  if (r.i) h = `<em>${h}</em>`;
  if (r.b) h = `<strong>${h}</strong>`;
  return h;
}

export function lineHTML(l) {
  const attrs = [`class="l ${l.kind}"`];
  if (l.line) attrs.push(`data-line="${l.line}"`);
  if (l.scene !== undefined) attrs.push(`data-scene="${l.scene}"`);
  const num = l.number ? `<span class="sn sn-l">${esc(l.number)}</span><span class="sn sn-r">${esc(l.number)}</span>` : '';
  return `<div ${attrs.join(' ')}>${num}${l.runs.map(runHTML).join('')}</div>`;
}

export function titlePageHTML(title) {
  if (!title) return '';
  const f = (k) => (title[k] ? title[k].split('\n').map((x) => runs(x).map(runHTML).join('')).join('<br>') : '');
  const main = ['title', 'credit', 'author', 'authors', 'source'].filter((k) => title[k])
    .map((k) => `<div class="tp-${k === 'authors' ? 'author' : k}">${f(k)}</div>`).join('');
  return `<section class="page title-page"><div class="tp-main">${main}</div>`
    + `<div class="tp-left">${f('contact')}</div><div class="tp-right">${[f('draft date'), f('notes'), f('copyright')].filter(Boolean).join('<br><br>')}</div></section>`;
}

// The whole script as HTML pages: a title page if there is one, then the
// numbered pages.
export function toPages(parsed, { paper = 'letter', sceneNumbers = false } = {}) {
  const pages = paginate(blocks(parsed.elements, { sceneNumbers }), { paper });
  return { count: pages.length, pages };
}

export function toHTML(parsed, opts = {}) {
  const { pages } = toPages(parsed, opts);
  const body = pages.map((p, i) => `<section class="page" data-page="${i + 1}">${i ? `<div class="pnum">${i + 1}.</div>` : ''}${p.map(lineHTML).join('')}</section>`).join('');
  return titlePageHTML(parsed.title) + body;
}
