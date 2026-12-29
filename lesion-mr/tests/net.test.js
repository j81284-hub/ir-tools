import test from 'node:test';
import assert from 'node:assert/strict';
import { createNet } from '../src/net.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timing = { hello: 30, heartbeat: 25, timeout: 150, modelMs: 5 };
function makeBus() {
  const members = new Set();
  return (room, onMessage) => {
    const m = { onMessage }; members.add(m);
    return Promise.resolve({
      kind: 'test',
      send: (o) => { const text = JSON.stringify(o); for (const x of members) if (x !== m) setTimeout(() => x.onMessage(JSON.parse(text)), 1); },
      close: () => members.delete(m),
    });
  };
}
const all = [];
test.afterEach(async () => { for (const c of all.splice(0)) await c.net.leave(); });
function client(bus, start = {}) {
  const c = { view: { caseIdx: 0, mode: 'glass', vis: {}, clip: false, slice3d: true, outline: true, labels: true, plane: 'axial', slice: { axial: 60, coronal: 60, sagittal: 60 }, phase: 2, win: 'abd', ...start }, model: { p: [0, 0, 0], q: [0, 0, 0, 1], s: 1 }, pointers: new Map() };
  c.net = createNet({
    getView: () => c.view,
    applyView: (patch) => { Object.assign(c.view, JSON.parse(JSON.stringify(patch))); },
    getModel: () => c.model, applyModel: (m) => { c.model = m; },
    onPointers: (id, rays) => (rays ? c.pointers.set(id, rays) : c.pointers.delete(id)),
    info: () => ({ mr: false, aligned: false }),
  }, { transport: async (...args) => (c.tx = await bus(...args)), timing });
  c.set = (patch) => { Object.assign(c.view, patch); c.net.publish(); };
  all.push(c);
  return c;
}

test('first in the room presents; later joiners take over the presenter state and follow it', async () => {
  const bus = makeBus(), a = client(bus, { caseIdx: 3, mode: 'organs' }), b = client(bus), c = client(bus);
  await a.net.join('r1'); await sleep(60);
  assert.ok(a.net.isHost(), 'alone in the room: presenter');
  await b.net.join('r1'); await sleep(80);
  assert.ok(!b.net.isHost() && b.net.isReady());
  assert.equal(b.view.caseIdx, 3); assert.equal(b.view.mode, 'organs');
  assert.equal(b.net.count(), 2); assert.equal(a.net.count(), 2);
  a.set({ caseIdx: 5, slice: { axial: 12, coronal: 60, sagittal: 60 } }); await sleep(20);
  assert.equal(b.view.caseIdx, 5); assert.equal(b.view.slice.axial, 12);
  a.model = { p: [0.1, 0, 0], q: [0, 0.7071, 0, 0.7071], s: 1.5 }; a.net.publishModel(true); await sleep(20);
  assert.deepEqual(b.model.p, [0.1, 0, 0]); assert.equal(b.model.s, 1.5);
  await c.net.join('r1'); await sleep(80);
  assert.equal(c.view.caseIdx, 5); assert.equal(c.model.s, 1.5, 'late joiner gets the model pose too');
});

test('followers cannot drive the room unless the presenter opens control', async () => {
  const bus = makeBus(), a = client(bus), b = client(bus);
  await a.net.join('r2'); await sleep(60); await b.net.join('r2'); await sleep(80);
  assert.equal(b.net.can('view'), false); assert.equal(b.net.can('slice'), false);
  b.set({ mode: 'skeleton' }); await sleep(20);
  assert.equal(a.view.mode, 'glass', 'presenter ignores a follower');
  b.view.mode = 'glass';
  a.net.setConfig({ open: true }); await sleep(20);
  assert.equal(b.net.can('view'), true);
  b.set({ mode: 'overview' }); await sleep(20);
  assert.equal(a.view.mode, 'overview');
});

test('the presenter can stop syncing CT slices; followers then scroll on their own', async () => {
  const bus = makeBus(), a = client(bus), b = client(bus);
  await a.net.join('r3'); await sleep(60); await b.net.join('r3'); await sleep(80);
  a.net.setConfig({ sliceSync: false }); await sleep(20);
  assert.equal(b.net.can('slice'), true); assert.equal(b.net.can('view'), false);
  a.set({ slice: { axial: 99, coronal: 60, sagittal: 60 }, phase: 0, mode: 'organs' }); await sleep(20);
  assert.equal(b.view.mode, 'organs', 'view still follows');
  assert.equal(b.view.slice.axial, 60); assert.equal(b.view.phase, 2, 'slices and phase do not');
  a.net.setConfig({ sliceSync: true }); await sleep(20);
  assert.equal(b.view.slice.axial, 99, 'switching it back on brings everyone to the presenter slice');
});

test('presenter role: hand-over on request, and to someone else when the presenter leaves', async () => {
  const bus = makeBus(), a = client(bus), b = client(bus), c = client(bus);
  await a.net.join('r4'); await sleep(60); await b.net.join('r4'); await c.net.join('r4'); await sleep(100);
  b.view.caseIdx = 2; b.net.claimHost(); await sleep(30);
  assert.ok(b.net.isHost() && !a.net.isHost());
  assert.equal(a.view.caseIdx, 2, 'the new presenter state is pushed to everyone'); assert.equal(c.view.caseIdx, 2);
  await b.net.leave(); await sleep(120);
  assert.equal([a, c].filter((x) => x.net.isHost()).length, 1, 'exactly one of the remaining two presents');
  assert.equal(a.net.count(), 2);
});

test('two people joining an empty room at the same moment end up with one presenter', async () => {
  const bus = makeBus(), a = client(bus), b = client(bus);
  await Promise.all([a.net.join('r5'), b.net.join('r5')]); await sleep(300);
  assert.equal([a, b].filter((x) => x.net.isHost()).length, 1);
  assert.equal(a.net.state.host, b.net.state.host);
});

test('a client that disappears without saying goodbye is dropped after the timeout', async () => {
  const bus = makeBus(), a = client(bus), b = client(bus);
  await a.net.join('r6'); await sleep(60); await b.net.join('r6'); await sleep(80);
  b.net.publishPointers([[0, 0, 0, 0, 0, -1, 1], null]); await sleep(20);
  assert.equal(a.pointers.size, 1, 'pointer rays reach the others');
  b.tx.send = () => {}; // the connection dies silently
  await b.net.leave();
  assert.equal(a.net.count(), 2, 'still listed until the timeout');
  await sleep(260);
  assert.equal(a.net.count(), 1); assert.equal(a.pointers.size, 0, 'and the pointer goes with them');
});
