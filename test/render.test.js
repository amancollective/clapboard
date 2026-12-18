import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../app/lib/fountain.js';
import { toPages, toHTML, wrapRuns, PAPER } from '../app/lib/render.js';

const text = (line) => line.runs.map((r) => r.text).join('');

test('wraps words to the column width', () => {
  const lines = wrapRuns([{ text: 'one two three four five six seven' }], 10);
  assert.ok(lines.every((l) => text({ runs: l }).length <= 10));
  assert.equal(lines.map((l) => text({ runs: l })).join(' '), 'one two three four five six seven');
});

test('no page runs past the line count, and no scene heading is left at the bottom', () => {
  let src = '';
  for (let i = 1; i <= 30; i++) src += `INT. ROOM ${i} - DAY\n\n${'Something happens here that takes a little while to describe in full. '.repeat(i % 4 + 1)}\n\nMARA\nA line of dialogue for scene ${i}.\n\n`;
  for (const paper of ['letter', 'a4']) {
    const { pages } = toPages(parse(src), { paper });
    assert.ok(pages.length >= 4, `only ${pages.length} pages`);
    for (const p of pages) {
      assert.ok(p.length <= PAPER[paper].lines, `page too long: ${p.length}`);
      const last = p.filter((l) => l.kind !== 'blank').at(-1);
      assert.notEqual(last.kind, 'scene');
    }
  }
});

test('long speeches split with (MORE) and (CONT\'D)', () => {
  const speech = Array.from({ length: 80 }, (_, i) => `This is sentence number ${i + 1} of a very long speech.`).join(' ');
  const src = `INT. HALL - DAY\n\n${'Setup. '.repeat(200)}\n\nMARA\n${speech}\n`;
  const { pages } = toPages(parse(src));
  const all = pages.map((p) => p.map(text));
  const more = all.findIndex((p) => p.includes('(MORE)'));
  assert.ok(more >= 0);
  assert.equal(all[more + 1][0], "MARA (CONT'D)");
  for (const p of pages) assert.ok(p.length <= PAPER.letter.lines);
});

test('HTML has a title page, page numbers from page 2, and escapes text', () => {
  const html = toHTML(parse('Title: <b>Hi</b>\n\nINT. A - DAY #4#\n\nOne.\n\n===\n\nTwo.\n'), { sceneNumbers: true });
  assert.match(html, /class="page title-page"/);
  assert.match(html, /&lt;b&gt;Hi&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>Hi/);
  assert.match(html, /<div class="pnum">2\.<\/div>/);
  assert.doesNotMatch(html, /<div class="pnum">1\.<\/div>/);
  assert.match(html, /class="sn sn-l">4</);
});
