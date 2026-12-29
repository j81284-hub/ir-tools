import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuide, STEPS } from '../src/guide.js';
import { STR } from '../src/i18n.js';

const base = () => ({ mr: false, az: 0, pol: 1.2, dist: 1, hp: [0, 0, 0], hq: [0, 0, 0, 1], hs: 1, mode: 'glass', slice: 60, plane: 'axial', phase: 2, clip: false, caseIdx: 0 });

test('every step has text for the page and for the headset', () => {
  for (const s of STEPS) for (const where of ['page', 'mr']) {
    const entry = STR[`gd_${s.id}_${where}`];
    assert.ok(entry && entry.en && entry.zh, `gd_${s.id}_${where}`);
  }
});

test('steps complete when the viewer does the thing, in order, then the guide finishes and closes', () => {
  const snap = base(), events = [];
  const g = createGuide({ snapshot: () => ({ ...snap, hp: [...snap.hp], hq: [...snap.hq] }), onChange: (k) => events.push(k), holdMs: 100, closeMs: 500 });
  g.start();
  let now = 0;
  const expectStep = (id) => assert.equal(g.step().id, id);
  const finish = () => { g.tick(now += 10); assert.ok(g.state.doneAt, 'marked done'); g.tick(now += 150); };
  expectStep('turn'); g.tick(now += 10); assert.equal(g.state.doneAt, 0, 'nothing done yet');
  snap.az = 0.8; finish();
  expectStep('size'); snap.dist = 0.7; finish();
  expectStep('mode'); snap.mode = 'organs'; finish();
  expectStep('slice'); snap.slice = 64; g.tick(now += 10); assert.equal(g.state.doneAt, 0, 'four slices are not enough'); snap.slice = 70; finish();
  expectStep('plane'); snap.plane = 'coronal'; finish();
  expectStep('phase'); snap.phase = 1; finish();
  expectStep('cut'); snap.clip = true; finish();
  expectStep('case'); snap.caseIdx = 3; finish();
  assert.ok(g.state.finished);
  g.tick(now += 600);
  assert.equal(g.state.active, false, 'closes by itself');
  assert.deepEqual([...new Set(events)].sort(), ['done', 'finished', 'step', 'stop']);
});

test('headset gestures: moving or turning the model, resizing with two hands, skipping', () => {
  const snap = { ...base(), mr: true };
  const g = createGuide({ snapshot: () => ({ ...snap, hp: [...snap.hp], hq: [...snap.hq] }), onChange: () => {}, holdMs: 0 });
  g.start();
  snap.az = 2; g.tick(1); assert.equal(g.state.doneAt, 0, 'page camera does not count in the headset');
  snap.hp = [0.12, 0, 0]; g.tick(2); g.tick(3);
  assert.equal(g.step().id, 'size'); snap.hs = 1.3; g.tick(4); g.tick(5);
  assert.equal(g.step().id, 'mode'); g.skip(6);
  assert.equal(g.step().id, 'slice');
  g.stop(); assert.equal(g.state.active, false);
});
