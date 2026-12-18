import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, runs, plain } from '../app/lib/fountain.js';

const types = (src) => parse(src).elements.map((e) => e.type);

test('reads a title page and keeps line numbers', () => {
  const p = parse('Title: **The Last Bus**\nAuthor: Sam Lee\nDraft date: 1 May\n\nINT. KITCHEN - DAY\n\nTea brews.\n');
  assert.equal(p.title.title, '**The Last Bus**');
  assert.equal(p.title.author, 'Sam Lee');
  assert.equal(p.title['draft date'], '1 May');
  assert.equal(p.scenes.length, 1);
  assert.equal(p.scenes[0].heading, 'INT. KITCHEN - DAY');
  assert.equal(p.scenes[0].line, 5);
});

test('spots scene headings, forced headings and scene numbers', () => {
  const p = parse('EXT. PARK - DAY\n\nBirds.\n\n.FLASHBACK\n\nI/E. CAR - NIGHT #12A#\n\nRain.\n');
  assert.deepEqual(p.scenes.map((s) => s.heading), ['EXT. PARK - DAY', 'FLASHBACK', 'I/E. CAR - NIGHT']);
  assert.equal(p.scenes[2].number, '12A');
});

test('a line starting with INT needs a blank line before it to be a scene', () => {
  assert.deepEqual(types('He walks in.\nINT. HALL - DAY\n'), ['action']);
});

test('reads dialogue with parentheticals, extensions and dual dialogue', () => {
  const p = parse('MARA (V.O.)\n(quietly)\nOne coffee.\nBlack.\n\nJO ^\nSame.\n');
  const [a, b] = p.elements;
  assert.equal(a.type, 'dialogue');
  assert.equal(a.character, 'MARA');
  assert.equal(a.extension, 'V.O.');
  assert.deepEqual(a.lines.map((l) => l.type), ['parenthetical', 'dialogue']);
  assert.equal(a.lines[1].text, 'One coffee.\nBlack.');
  assert.equal(a.dualLeft, true);
  assert.equal(b.dual, true);
});

test('a name in capitals with nothing after it is action, not dialogue', () => {
  assert.deepEqual(types('BANG\n\nThe door shuts.\n'), ['action', 'action']);
});

test('reads transitions, centered text, sections, notes and page breaks', () => {
  const t = types('CUT TO:\n\n> THE END <\n\n# Act one\n\n= A synopsis\n\n[[a note]]\n\n===\n\n>FADE OUT.\n');
  assert.deepEqual(t, ['transition', 'centered', 'section', 'synopsis', 'note', 'page_break', 'transition']);
});

test('boneyard text is left out without moving later lines', () => {
  const p = parse('/* cut\nthis\nbit */\n\nINT. ROOM - DAY\n');
  assert.equal(p.scenes[0].line, 5);
  assert.equal(p.elements.filter((e) => e.type === 'action').length, 0);
});

test('emphasis: bold, italic, underline, escapes and stray stars', () => {
  assert.deepEqual(runs('a **b** *c* _d_'), [{ text: 'a ' }, { text: 'b', b: true }, { text: ' ' }, { text: 'c', i: true }, { text: ' ' }, { text: 'd', u: true }]);
  assert.equal(plain('2 * 3 \\*g'), '2 * 3 *g');
  assert.equal(plain('***both***'), 'both');
  assert.equal(runs('***both***')[0].b && runs('***both***')[0].i, true);
});
