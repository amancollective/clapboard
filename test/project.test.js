import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleProject, newProject, updateScript, validate, pack, unpack } from '../app/lib/project.js';
import { toFDX, fileName } from '../app/lib/export.js';
import { parse } from '../app/lib/fountain.js';

test('the sample project has shots on its scenes', () => {
  const p = sampleProject();
  assert.equal(p.title, 'The Last Bus');
  assert.ok(Object.values(p.shots).flat().length >= 3);
});

test('editing the script picks up the title and keeps shots', () => {
  const p = sampleProject();
  const before = Object.values(p.shots).flat().length;
  const q = updateScript(p, p.script.replace('Title: The Last Bus', 'Title: _Night Route_'));
  assert.equal(q.title, 'Night Route');
  assert.equal(Object.values(q.shots).flat().length, before);
});

test('pack and unpack round-trip, keeping only frames in use', () => {
  const p = sampleProject();
  const first = Object.values(p.shots).flat()[0];
  first.frame = 'f1';
  const file = pack(p, { f1: 'data:image/png;base64,iVBORw0KGgo=', unused: 'data:image/png;base64,AAAA' });
  const { project, frames } = unpack(file);
  assert.equal(project.script, p.script);
  assert.deepEqual(Object.keys(frames), ['f1']);
});

test('unpack refuses junk and non-image frames', () => {
  assert.throws(() => unpack('not json'), /isn’t a Clapboard project/);
  assert.throws(() => unpack('{"a":1}'), /isn’t a Clapboard project/);
  assert.throws(() => unpack(JSON.stringify({ ...newProject(), version: 99 })), /newer Clapboard/);
  const { frames } = unpack(JSON.stringify({ ...newProject('x', 'Hi'), frames: { a: 'data:text/html;base64,PHA+', b: 'javascript:alert(1)' } }));
  assert.deepEqual(frames, {});
});

test('validate trims odd fields from a project file', () => {
  const p = validate({ script: 'Hi', title: 5, shots: { K: [{ size: 'Wide', evil: () => 1, done: 'yes' }, null], bad: 'x' } });
  assert.equal(p.title, 'Untitled');
  assert.equal(p.shots.K.length, 1);
  assert.equal(p.shots.K[0].done, true);
  assert.equal('evil' in p.shots.K[0], false);
});

test('Final Draft export has the right paragraph types and escapes text', () => {
  const fdx = toFDX(parse('Title: A & B\n\nINT. CAFE - DAY #3#\n\nShe <waits>.\n\nMARA (O.S.)\n(softly)\nHi.\n\nCUT TO:\n'));
  for (const t of ['Scene Heading" Number="3"', 'Action', 'Character', 'Parenthetical', 'Dialogue', 'Transition']) assert.ok(fdx.includes(`Type="${t}`), t);
  assert.match(fdx, /She &lt;waits&gt;\./);
  assert.match(fdx, /MARA \(O\.S\.\)/);
  assert.match(fdx, /<TitlePage>/);
});

test('file names are safe', () => {
  assert.equal(fileName('**The Last Bus!**', 'fdx'), 'the-last-bus.fdx');
  assert.equal(fileName('', 'fountain'), 'untitled.fountain');
});
