import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../app/lib/fountain.js';
import { sceneKeys, reconcile, orphans, newShot, shotNumber, shotLetter, progress, shotListCSV } from '../app/lib/shots.js';

const scenes = (...h) => parse(h.map((x) => `${x}\n\nAction.\n`).join('\n')).scenes;

test('scene keys tell repeated headings apart', () => {
  assert.deepEqual(sceneKeys(scenes('INT. A - DAY', 'INT. B - DAY', 'INT. A - DAY')), ['INT. A - DAY#1', 'INT. B - DAY#1', 'INT. A - DAY#2']);
});

test('renaming a scene keeps its shots', () => {
  const s = { 'INT. A - DAY#1': [newShot()], 'INT. B - DAY#1': [newShot(), newShot()] };
  const { shots, moved } = reconcile(['INT. A - DAY#1', 'INT. B - DAY#1'], ['INT. A - NIGHT#1', 'INT. B - DAY#1'], s);
  assert.equal(shots['INT. A - NIGHT#1'].length, 1);
  assert.equal(shots['INT. B - DAY#1'].length, 2);
  assert.deepEqual(moved, [{ from: 'INT. A - DAY#1', to: 'INT. A - NIGHT#1' }]);
});

test('a deleted scene leaves its shots as orphans, never lost', () => {
  const s = { 'INT. A - DAY#1': [newShot()], 'INT. B - DAY#1': [newShot()] };
  const next = ['INT. B - DAY#1'];
  const { shots } = reconcile(['INT. A - DAY#1', 'INT. B - DAY#1'], next, s);
  const lost = orphans(next, shots);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].heading, 'INT. A - DAY');
});

test('shot numbers follow the scene number', () => {
  const [a] = scenes('INT. A - DAY #7#');
  assert.equal(shotNumber(a, 0), '7A');
  assert.equal(shotLetter(25), 'Z');
  assert.equal(shotLetter(26), 'AA');
});

test('progress counts ready shots and frames', () => {
  const keys = ['K#1'];
  const p = progress(keys, { 'K#1': [newShot({ done: true, frame: 'f' }), newShot()] });
  assert.equal(p.total ?? p.shots, 2);
});

test('CSV quotes commas and stops spreadsheet formulas', () => {
  const sc = scenes('INT. A, B - DAY');
  const csv = shotListCSV(sc, { [sceneKeys(sc)[0]]: [newShot({ description: '=HYPERLINK("x")', notes: 'say "hi"' })] });
  const row = csv.split('\r\n')[1];
  assert.match(row, /"INT\. A, B - DAY"/);
  assert.match(row, /"'=HYPERLINK\(""x""\)"/);
  assert.match(row, /"say ""hi"""/);
});
