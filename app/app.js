import { parse } from './lib/fountain.js';
import { toHTML, toPages } from './lib/render.js';
import { sceneKeys, orphans, newShot, shotNumber, progress, shotListCSV, SIZES, MOVES, ANGLES } from './lib/shots.js';
import { newProject, sampleProject, updateScript, validate, pack, unpack } from './lib/project.js';
import { toFDX, fileName } from './lib/export.js';
import * as db from './lib/db.js';

// Like replaceChildren, but skips null and false, which replaceChildren would show as text.
const fillIn = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}

const settings = Object.assign({ paper: 'letter', sceneNumbers: false }, JSON.parse(localStorage.getItem('clapboard.settings') || '{}'));
const saveSettings = () => localStorage.setItem('clapboard.settings', JSON.stringify(settings));

let project = null;
let parsed = null;
let view = 'write';
const frameURLs = new Map();
const STARTER = 'Title: Untitled\nCredit: Written by\nAuthor:\n\nFADE IN:\n\nINT. LOCATION - DAY\n\n';

// ---------- Saving ----------

let saveTimer = null;
function status(msg) { $('#save-status').textContent = msg; }
function queueSave() {
  status('Saving…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
}
async function saveNow() {
  clearTimeout(saveTimer);
  try {
    await db.putProject(project);
    localStorage.setItem('clapboard.last', project.id);
    status('Saved in this browser');
  } catch {
    status('Couldn’t save. The browser’s storage may be full: save a project file from Export.');
  }
}
window.addEventListener('beforeunload', () => { if (saveTimer) saveNow(); });

// ---------- Projects ----------

async function refreshPicker() {
  const all = (await db.listProjects()).sort((a, b) => (a.updated < b.updated ? 1 : -1));
  fillIn($('#project-pick'), ...all.map((p) => h('option', { value: p.id, selected: p.id === project?.id }, p.title || 'Untitled')));
  return all;
}

async function load(p) {
  if (saveTimer) await saveNow();
  for (const url of frameURLs.values()) URL.revokeObjectURL(url);
  frameURLs.clear();
  project = validate(p);
  parsed = parse(project.script);
  $('#editor').value = project.script;
  localStorage.setItem('clapboard.last', project.id);
  await refreshPicker();
  render();
}

$('#project-pick').addEventListener('change', async (e) => load(await db.getProject(e.target.value)));
$('#new-project').addEventListener('click', async () => {
  if (saveTimer) await saveNow();
  const p = updateScript(newProject('Untitled'), STARTER);
  await db.putProject(p);
  await load(p);
  show('write');
  const ed = $('#editor');
  const at = ed.value.indexOf('Untitled');
  ed.focus(); ed.setSelectionRange(at, at + 8);
});

// ---------- Navigation ----------

function show(name) {
  view = name;
  for (const b of $$('.tabs button')) { if (b.dataset.view === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  for (const s of $$('.view')) s.hidden = s.id !== `view-${name}`;
  render();
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

function render() {
  if (!project) return;
  if (view === 'write') { renderScenes(); renderPreview(); }
  if (view === 'board') renderBoard();
  if (view === 'export') renderExport();
}

// ---------- Write ----------

const editor = $('#editor');
let typing = null;
editor.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => {
    const before = project.title;
    project = updateScript(project, editor.value);
    parsed = parse(project.script);
    queueSave();
    renderScenes(); renderPreview();
    if (project.title !== before) refreshPicker();
  }, 250);
});

function lineStart(text, line) {
  let at = 0;
  for (let i = 1; i < line; i++) { const n = text.indexOf('\n', at); if (n === -1) return text.length; at = n + 1; }
  return at;
}
function jumpTo(line) {
  const at = lineStart(editor.value, line);
  editor.focus();
  editor.setSelectionRange(at, at);
  // Scroll the line into view: work out its position from the line height.
  const lh = parseFloat(getComputedStyle(editor).lineHeight) || 24;
  editor.scrollTop = Math.max(0, (line - 4) * lh);
}

function renderScenes() {
  const keys = sceneKeys(parsed.scenes);
  fillIn($('#scene-list'), ...(parsed.scenes.length ? parsed.scenes.map((s, i) => {
    const n = (project.shots[keys[i]] || []).length;
    return h('li', {}, h('button', { type: 'button', onclick: () => jumpTo(s.line) },
      h('span', { class: 'num' }, s.number || String(i + 1)), s.heading,
      n ? h('span', { class: 'shots' }, `${n} shot${n === 1 ? '' : 's'}`) : null));
  }) : [h('li', { class: 'muted small' }, 'Scenes appear here as you write them.')]));
}

function renderPreview() {
  const pv = $('#preview');
  pv.classList.toggle('a4', settings.paper === 'a4');
  pv.innerHTML = toHTML(parsed, settings);
  const width = (settings.paper === 'a4' ? 8.27 : 8.5) * 96;
  const z = Math.min(1, (pv.clientWidth - 32) / width);
  for (const p of $$('.page', pv)) p.style.zoom = z > 0 ? String(z) : '0.6';
}
$('#preview').addEventListener('click', (e) => {
  const l = e.target.closest('[data-line]');
  if (l) jumpTo(Number(l.dataset.line));
});
window.addEventListener('resize', () => { if (view === 'write') renderPreview(); });

const INSERTS = {
  scene: ['\n\nINT. ', 'LOCATION', ' - DAY\n\n'],
  character: ['\n\n', 'NAME', '\n'],
  parenthetical: ['\n(', 'quietly', ')\n'],
  transition: ['\n\n', 'CUT TO:', '\n\n'],
};
$$('[data-insert]').forEach((b) => b.addEventListener('click', () => {
  const [pre, word, post] = INSERTS[b.dataset.insert];
  const s = editor.selectionStart, e = editor.selectionEnd;
  const before = editor.value.slice(0, s).replace(/\n*$/, '');
  const lead = before ? pre : pre.replace(/^\n+/, '');
  editor.setRangeText(lead + word + post, before.length, e, 'end');
  const at = before.length + lead.length;
  editor.focus();
  editor.setSelectionRange(at, at + word.length);
  editor.dispatchEvent(new Event('input'));
}));

// ---------- Frames ----------

async function frameURL(id) {
  if (frameURLs.has(id)) return frameURLs.get(id);
  const blob = await db.getFrame(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  frameURLs.set(id, url);
  return url;
}

// Shrinks a picture to at most 1600 pixels wide so storyboards stay light.
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
}

async function setFrame(shot, blob) {
  if (shot.frame) { await db.deleteFrame(shot.frame); frameURLs.delete(shot.frame); }
  shot.frame = blob ? await db.putFrame(blob) : null;
  project.updated = new Date().toISOString();
  await saveNow();
  renderBoard();
}

const picker = h('input', { type: 'file', accept: 'image/*', hidden: true });
document.body.append(picker);
let pickFor = null;
picker.addEventListener('change', async () => {
  const f = picker.files[0]; picker.value = '';
  if (f && pickFor) await setFrame(pickFor, await shrinkImage(f));
});

let activeShot = null;
document.addEventListener('paste', async (e) => {
  if (view !== 'board' || !activeShot) return;
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (!item) return;
  e.preventDefault();
  await setFrame(activeShot, await shrinkImage(item.getAsFile()));
});

// ---------- Board ----------

function findShot(id) {
  for (const list of Object.values(project.shots)) { const s = list.find((x) => x.id === id); if (s) return { list, shot: s }; }
  return null;
}

function shotCard(shot, scene, i, key) {
  const frame = h('div', { class: `frame${shot.frame ? ' has' : ''}` });
  const actions = h('div', { class: 'frame-actions' },
    h('button', { type: 'button', class: 'btn small ghost', onclick: () => { pickFor = shot; picker.click(); } }, shot.frame ? 'Replace' : 'Add picture'),
    h('button', { type: 'button', class: 'btn small ghost', onclick: () => openSketch(shot) }, 'Draw'),
    shot.frame ? h('button', { type: 'button', class: 'btn small ghost', onclick: () => setFrame(shot, null) }, 'Remove') : null);
  frame.append(actions);
  if (shot.frame) frameURL(shot.frame).then((url) => { if (url) frame.prepend(h('img', { src: url, alt: `Frame for shot ${shotNumber(scene, i)}` })); });
  else frame.prepend(h('p', { class: 'muted small' }, 'Drop, paste or draw a frame'));
  frame.addEventListener('dragover', (e) => { e.preventDefault(); frame.classList.add('over'); });
  frame.addEventListener('dragleave', () => frame.classList.remove('over'));
  frame.addEventListener('drop', async (e) => {
    e.preventDefault(); frame.classList.remove('over');
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
    if (f) await setFrame(shot, await shrinkImage(f));
  });

  const field = (label, name, options) => h('label', {}, label, options
    ? h('select', { 'data-f': name }, options.map((o) => h('option', { value: o, selected: shot[name] === o }, o || '—')))
    : h('input', { 'data-f': name, value: shot[name], placeholder: name === 'lens' ? '35mm' : '' }));
  const list = project.shots[key];
  const card = h('article', { class: `shot${shot.done ? ' done' : ''}`, 'aria-label': `Shot ${shotNumber(scene, i)}` },
    frame,
    h('div', { class: 'shot-body' },
      h('div', { class: 'shot-top' },
        h('span', { class: 'shot-no' }, shotNumber(scene, i)),
        h('div', { class: 'shot-tools' },
          h('button', { type: 'button', title: 'Move earlier', 'aria-label': 'Move earlier', disabled: i === 0, onclick: () => move(list, i, -1) }, '←'),
          h('button', { type: 'button', title: 'Move later', 'aria-label': 'Move later', disabled: i === list.length - 1, onclick: () => move(list, i, 1) }, '→'),
          h('button', { type: 'button', title: 'Delete shot', 'aria-label': 'Delete shot', onclick: () => removeShot(list, i) }, '✕'))),
      h('label', {}, 'What we see', h('textarea', { 'data-f': 'description', rows: '2' }, shot.description)),
      h('div', { class: 'shot-fields' }, field('Size', 'size', SIZES), field('Angle', 'angle', ANGLES), field('Movement', 'move', MOVES), field('Lens', 'lens')),
      h('label', {}, 'Notes', h('textarea', { 'data-f': 'notes', rows: '1' }, shot.notes)),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', 'data-f': 'done', checked: shot.done }), 'Ready')));
  card.addEventListener('focusin', () => { activeShot = shot; });
  card.addEventListener('change', (e) => {
    const f = e.target.dataset.f; if (!f) return;
    shot[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    card.classList.toggle('done', shot.done);
    project.updated = new Date().toISOString();
    queueSave(); renderSummary();
  });
  return card;
}

function move(list, i, d) { [list[i], list[i + d]] = [list[i + d], list[i]]; queueSave(); renderBoard(); }
async function removeShot(list, i) {
  const [s] = list.splice(i, 1);
  if (s.frame) { await db.deleteFrame(s.frame); frameURLs.delete(s.frame); }
  queueSave(); renderBoard();
}

function renderSummary() {
  const keys = sceneKeys(parsed.scenes);
  const p = progress(keys, project.shots);
  $('#board-summary').textContent = parsed.scenes.length
    ? `${p.scenes} scene${p.scenes === 1 ? '' : 's'}, ${p.total} shot${p.total === 1 ? '' : 's'}. ${p.framed} with a frame, ${p.done} ready.${p.total - p.framed ? ` ${p.total - p.framed} still need a frame.` : ''}`
    : 'Write a scene heading, like INT. KITCHEN - NIGHT, and its shots go here.';
}

function renderBoard() {
  const keys = sceneKeys(parsed.scenes);
  renderSummary();
  const lost = orphans(keys, project.shots);
  const out = [];
  if (lost.length) {
    out.push(h('div', { class: 'orphans' },
      h('h2', {}, 'Shots whose scene is no longer in the script'),
      h('p', { class: 'muted small' }, 'Their scene heading changed or was removed. Move them to a scene, or delete them.'),
      lost.map((o) => h('div', { class: 'row' }, h('strong', {}, `${o.heading}: ${o.shots.length} shot${o.shots.length === 1 ? '' : 's'}`),
        parsed.scenes.length ? h('label', {}, 'Move to', h('select', { onchange: (e) => {
          if (!e.target.value) return;
          project.shots[e.target.value] = [...(project.shots[e.target.value] || []), ...o.shots];
          delete project.shots[o.key]; queueSave(); renderBoard();
        } }, h('option', { value: '' }, 'Choose a scene'), parsed.scenes.map((s, i) => h('option', { value: keys[i] }, `${s.number || i + 1}. ${s.heading}`)))) : null,
        h('button', { type: 'button', class: 'link', onclick: async () => {
          for (const s of o.shots) if (s.frame) await db.deleteFrame(s.frame);
          delete project.shots[o.key]; queueSave(); renderBoard();
        } }, 'Delete them')))));
  }
  parsed.scenes.forEach((scene, si) => {
    const key = keys[si];
    const list = project.shots[key] || (project.shots[key] = []);
    out.push(h('section', { class: 'scene-block', 'aria-label': scene.heading },
      h('div', { class: 'scene-title' }, h('span', { class: 'num' }, scene.number || String(si + 1)), h('h2', {}, scene.heading),
        h('span', { class: 'muted small' }, `${list.length} shot${list.length === 1 ? '' : 's'}`)),
      h('div', { class: 'shots-grid' }, list.map((s, i) => shotCard(s, scene, i, key)),
        h('button', { type: 'button', class: 'add-shot', onclick: () => { list.push(newShot()); queueSave(); renderBoard(); } }, '+ Add shot'))));
  });
  // Drop empty lists so the project file stays tidy.
  for (const k of Object.keys(project.shots)) if (!project.shots[k].length) delete project.shots[k];
  fillIn($('#board'), ...out);
}

// ---------- Sketch ----------

const canvas = $('#canvas');
const ctx = canvas.getContext('2d');
let sketchFor = null, drawing = false, erasing = false;
const undoStack = [];
function blankCanvas() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
function openSketch(shot) {
  sketchFor = shot; undoStack.length = 0; blankCanvas();
  if (shot.frame) frameURL(shot.frame).then((url) => { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height); img.src = url; });
  $('#sketch').showModal();
}
const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height]; };
canvas.addEventListener('pointerdown', (e) => {
  drawing = true; canvas.setPointerCapture(e.pointerId);
  undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); if (undoStack.length > 25) undoStack.shift();
  const [x, y] = pos(e);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = erasing ? '#fff' : '#111'; ctx.lineWidth = Number($('#pen').value) * (erasing ? 4 : 1);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.1, y); ctx.stroke();
});
canvas.addEventListener('pointermove', (e) => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); });
canvas.addEventListener('pointerup', () => { drawing = false; });
$('#eraser').addEventListener('click', (e) => { erasing = !erasing; e.target.setAttribute('aria-pressed', String(erasing)); });
$('#undo').addEventListener('click', () => { const s = undoStack.pop(); if (s) ctx.putImageData(s, 0, 0); });
$('#clear').addEventListener('click', () => { undoStack.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); blankCanvas(); });
$('#sketch-cancel').addEventListener('click', () => $('#sketch').close());
$('#sketch-save').addEventListener('click', () => { if (!sketchFor) return $('#sketch').close(); canvas.toBlob(async (b) => { $('#sketch').close(); await setFrame(sketchFor, b); }, 'image/png'); });

// ---------- Export ----------

function renderExport() {
  $('#paper').value = settings.paper;
  $('#scene-numbers').checked = settings.sceneNumbers;
  const { count } = toPages(parsed, settings);
  $('#page-count').textContent = `${count} page${count === 1 ? '' : 's'}${parsed.title ? ', plus the title page' : ''}. About ${count} minute${count === 1 ? '' : 's'} of screen time.`;
}
$('#paper').addEventListener('change', (e) => { settings.paper = e.target.value; saveSettings(); setPaper(); renderExport(); });
$('#scene-numbers').addEventListener('change', (e) => { settings.sceneNumbers = e.target.checked; saveSettings(); renderExport(); });
function setPaper() {
  $('#paper-letter').media = settings.paper === 'letter' ? 'print' : 'not all';
  $('#paper-a4').media = settings.paper === 'a4' ? 'print' : 'not all';
}

function download(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function printWith(html, cls = '') {
  const area = $('#print-area');
  area.className = cls;
  area.innerHTML = '';
  area.append(...html);
  await Promise.all($$('img', area).map((i) => i.decode?.().catch(() => {})));
  window.print();
}
window.addEventListener('afterprint', () => { $('#print-area').innerHTML = ''; });

$('#print-script').addEventListener('click', () => {
  const wrap = h('div'); wrap.innerHTML = toHTML(parsed, settings);
  printWith([...wrap.children], settings.paper === 'a4' ? 'a4' : '');
});
$('#print-board').addEventListener('click', async () => {
  const keys = sceneKeys(parsed.scenes);
  const parts = [h('h1', {}, project.title || 'Storyboard')];
  for (const [si, scene] of parsed.scenes.entries()) {
    const list = project.shots[keys[si]] || [];
    if (!list.length) continue;
    parts.push(h('h2', {}, `${scene.number || si + 1}. ${scene.heading}`));
    const figs = [];
    for (const [i, s] of list.entries()) {
      const url = s.frame ? await frameURL(s.frame) : null;
      figs.push(h('figure', {}, h('div', { class: 'pframe' }, url ? h('img', { src: url, alt: '' }) : ''),
        h('figcaption', {}, h('strong', {}, `${shotNumber(scene, i)} `), [s.size, s.angle, s.move, s.lens].filter(Boolean).join(', '), s.description ? h('br') : null, s.description)));
    }
    parts.push(h('div', { class: 'board-print' }, figs));
  }
  printWith([h('div', { class: 'print-sheet' }, parts)]);
});
$('#print-shots').addEventListener('click', () => {
  const keys = sceneKeys(parsed.scenes);
  const rows = [];
  parsed.scenes.forEach((scene, si) => (project.shots[keys[si]] || []).forEach((s, i) => rows.push(h('tr', {},
    [shotNumber(scene, i), scene.heading, s.size, s.angle, s.move, s.lens, s.description, s.done ? '✓' : ''].map((c) => h('td', {}, c))))));
  printWith([h('div', { class: 'print-sheet' }, h('h1', {}, `${project.title || 'Untitled'}: shot list`),
    h('table', { class: 'shot-print' }, h('thead', {}, h('tr', {}, ['Shot', 'Scene', 'Size', 'Angle', 'Movement', 'Lens', 'What we see', 'Ready'].map((c) => h('th', {}, c)))), h('tbody', {}, rows)))]);
});

$('#dl-fountain').addEventListener('click', () => download(fileName(project.title, 'fountain'), project.script, 'text/plain'));
$('#dl-fdx').addEventListener('click', () => download(fileName(project.title, 'fdx'), toFDX(parsed), 'application/xml'));
$('#dl-csv').addEventListener('click', () => download(fileName(`${project.title} shots`, 'csv'), shotListCSV(parsed.scenes, project.shots), 'text/csv'));

$('#save-file').addEventListener('click', async () => {
  await saveNow();
  const frames = {};
  for (const s of Object.values(project.shots).flat()) {
    if (s.frame && !frames[s.frame]) { const b = await db.getFrame(s.frame); if (b) frames[s.frame] = await db.blobToDataURL(b); }
  }
  download(fileName(project.title, 'clapboard'), pack(project, frames), 'application/json');
  $('#file-status').textContent = 'Project file saved to your downloads.';
});
$('#open-file-btn').addEventListener('click', () => $('#open-file').click());
$('#open-file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const text = await f.text();
  try {
    let p;
    if (/\.(fountain|txt|spmd)$/i.test(f.name) || !text.trim().startsWith('{')) {
      p = updateScript(newProject(f.name.replace(/\.[^.]+$/, '')), text);
    } else {
      const { project: incoming, frames } = unpack(text);
      const existing = await db.getProject(incoming.id);
      p = existing ? { ...incoming, id: newProject().id, title: `${incoming.title} (copy)` } : incoming;
      for (const [id, url] of Object.entries(frames)) await db.putFrame(db.dataURLToBlob(url), id);
    }
    await db.putProject(p);
    await load(p);
    $('#file-status').textContent = `Opened ${f.name}.`;
  } catch (err) {
    $('#file-status').textContent = err.message;
  }
});

$('#delete').addEventListener('click', () => { $('#delete-q').textContent = `Delete “${project.title}”?`; $('#delete').hidden = true; $('#delete-confirm').hidden = false; });
$('#delete-no').addEventListener('click', () => { $('#delete').hidden = false; $('#delete-confirm').hidden = true; });
$('#delete-yes').addEventListener('click', async () => {
  clearTimeout(saveTimer); saveTimer = null;
  await db.deleteProject(project);
  $('#delete').hidden = false; $('#delete-confirm').hidden = true;
  const rest = (await db.listProjects()).sort((a, b) => (a.updated < b.updated ? 1 : -1));
  let next = rest[0];
  if (!next) { next = updateScript(newProject('Untitled'), STARTER); await db.putProject(next); }
  await load(next);
  show('write');
});

// ---------- Start ----------

(async () => {
  setPaper();
  let all = [];
  try { all = await db.listProjects(); } catch {
    status('This browser can’t store projects here (private browsing may block it). Save a project file before you close the tab.');
  }
  let first = all.find((p) => p.id === localStorage.getItem('clapboard.last')) || all.sort((a, b) => (a.updated < b.updated ? 1 : -1))[0];
  if (!first) { first = sampleProject(); try { await db.putProject(first); } catch {} }
  await load(first);
  show('write');
})();
