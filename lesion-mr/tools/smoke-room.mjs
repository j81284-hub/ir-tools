// Multi-user smoke test: two pages in one room, then two emulated headsets that align on the same two marks.
// Run with: npm run test:browser
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export default async function ({ open, out }) {
  const errors = [];
  const room = 'T' + Math.floor(1000 + Math.random() * 9000);
  const helper = (page) => {
    page.on('pageerror', (e) => errors.push(e.message));
    return (f, a) => page.evaluate(([f, a]) => new Function('M', 'a', f)(window.__lesionMR, a), [f, a]);
  };
  const until = (page, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout });
  const view = 'const s = M.state; return { c: s.caseIdx, mode: s.mode, plane: s.plane, slice: s.slice[s.plane], phase: s.phase }';

  // ---- two pages ----
  const A = await open({ width: 1280, height: 800 }), B = await open({ width: 1280, height: 800 });
  const a = helper(A), b = helper(B);
  await a('return M.actions.setCase(3)');
  await a('return M.actions.joinRoom(a)', room);
  await until(A, () => window.__lesionMR.net.isHost());
  assert.equal(await a('return M.net.state.kind'), 'lan', 'connected through the room server');
  await b('return M.actions.joinRoom(a)', room);
  await until(B, () => window.__lesionMR.net.isReady() && window.__lesionMR.net.count() === 2);
  assert.equal(await b('return M.net.isHost()'), false);
  await until(B, () => window.__lesionMR.state.caseIdx === 3);
  assert.ok((await B.locator('#netPill').textContent()).includes(room));

  await a('M.actions.setMode("organs"); M.actions.setPlane("coronal"); M.actions.stepSlice(7); M.actions.setPhase(0)');
  await until(B, (v) => { const s = window.__lesionMR.state; return s.mode === v.mode && s.plane === v.plane && s.slice[s.plane] === v.slice && s.phase === v.phase; }, await a(view));
  await a('return M.actions.setCase(6)'); // the heart case lives in the other phantom
  await until(B, () => window.__lesionMR.state.caseIdx === 6, null, 60000);
  assert.deepEqual(await b(view), await a(view));

  await b('M.actions.setMode("skeleton")');
  assert.equal(await b('return M.state.mode'), 'organs', 'a follower cannot change the shared view');
  assert.ok(await B.locator('#notice').isVisible(), 'and is told why');
  await a('M.net.setConfig({ open: true })');
  await until(B, () => window.__lesionMR.net.can('view'));
  await b('M.actions.setMode("skeleton")');
  await until(A, () => window.__lesionMR.state.mode === 'skeleton');

  await a('M.net.setConfig({ open: false, sliceSync: false })');
  await until(B, () => !window.__lesionMR.net.state.sliceSync);
  const before = await b('return M.state.slice[M.state.plane]');
  await a('M.actions.stepSlice(-9)'); await B.waitForTimeout(400);
  assert.equal(await b('return M.state.slice[M.state.plane]'), before, 'slices are no longer pushed');
  await b('M.actions.stepSlice(3)');
  assert.equal(await b('return M.state.slice[M.state.plane]'), before + 3, 'the follower scrolls alone');
  await B.locator('#tabs button').last().click().catch(() => {});
  await A.screenshot({ path: `${out}/room_presenter.png` }); await B.screenshot({ path: `${out}/room_follower.png` });

  await a('return M.actions.leaveRoom()');
  await until(B, () => window.__lesionMR.net.isHost(), null, 12000);
  await b('return M.actions.leaveRoom()');
  await A.close(); await B.close();

  // ---- two headsets, each with its own tracking origin, aligned on the same two marks ----
  const iwer = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
  const init = iwer + ';(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.__xrDevice = d; })();';
  const X = await open({ width: 1100, height: 800, init }), Y = await open({ width: 1100, height: 800, init });
  const x = helper(X), y = helper(Y);
  // Y's tracking frame is X's frame turned by phi about the vertical axis and shifted by t
  const phi = 0.6, t = [0.4, 0.02, -0.3];
  const toY = (p) => [p[0] * Math.cos(phi) + p[2] * Math.sin(phi) + t[0], p[1] + t[1], -p[0] * Math.sin(phi) + p[2] * Math.cos(phi) + t[2]];
  const markA = [-0.25, 0.8, -0.7], markB = [0.25, 0.8, -0.7];
  const setup = (page) => page.evaluate(() => {
    const M = window.__lesionMR, { THREE } = M.three, dbg = M.xr.debug, dev = window.__xrDevice;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const aim = (hand, target, from) => {
      const c = dev.controllers[hand], q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, target, new THREE.Vector3(0, 1, 0)));
      c.position.set(from.x, from.y, from.z); c.quaternion.set(q.x, q.y, q.z, q.w);
    };
    const tap = async (hand) => { dev.controllers[hand].updateButtonValue('trigger', 1); await sleep(150); dev.controllers[hand].updateButtonValue('trigger', 0); await sleep(150); };
    window.__press = async (hand, match) => {
      const bt = dbg.buttons().find((q) => q.label.includes(match)); if (!bt) return false;
      const g = dbg.con.mesh.geometry.parameters;
      dbg.con.mesh.updateWorldMatrix(true, false);
      const pt = dbg.con.mesh.localToWorld(new THREE.Vector3(((bt.x + bt.w / 2) / dbg.con.w - 0.5) * g.width, (0.5 - (bt.y + bt.h / 2) / dbg.con.h) * g.height, 0));
      aim(hand, pt, new THREE.Vector3(hand === 'right' ? 0.2 : -0.2, 1.25, -0.1)); await sleep(200); await tap(hand);
      return true;
    };
    window.__align = async (pa, pb) => {
      if (!(await window.__press('right', 'Align'))) return 'no align button';
      const c = dev.controllers.right;
      c.position.set(pa[0], pa[1], pa[2]); await sleep(200); await tap('right');
      c.position.set(pb[0], pb[1], pb[2]); await sleep(200); await tap('right');
      return M.xr.isAligned();
    };
    window.__grabMove = async (delta, turn) => {
      const c = dev.controllers.right, centre = M.three.holder.getWorldPosition(new THREE.Vector3());
      aim('right', centre, new THREE.Vector3(centre.x + 0.1, centre.y + 0.2, centre.z + 0.6)); await sleep(200);
      c.updateButtonValue('trigger', 1); await sleep(200);
      c.position.set(c.position.x + delta[0], c.position.y + delta[1], c.position.z + delta[2]);
      const q = new THREE.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn));
      c.quaternion.set(q.x, q.y, q.z, q.w); await sleep(300);
      c.updateButtonValue('trigger', 0); await sleep(300);
    };
    window.__pose = () => {
      const h = M.three.holder; h.updateWorldMatrix(true, false);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); h.matrixWorld.decompose(p, q, s);
      return { p: p.toArray(), q: q.toArray(), s: s.x };
    };
  });
  await x('return M.actions.joinRoom(a)', room + 'x');
  await until(X, () => window.__lesionMR.net.isHost());
  await y('return M.actions.joinRoom(a)', room + 'x');
  await until(Y, () => window.__lesionMR.net.isReady() && window.__lesionMR.net.count() === 2);
  for (const page of [X, Y]) { await page.click('#btnMR'); await until(page, () => window.__lesionMR.three.renderer.xr.isPresenting, null, 10000); await page.waitForTimeout(500); await setup(page); }

  assert.equal(await X.evaluate(([pa, pb]) => window.__align(pa, pb), [markA, markB]), true, 'presenter aligned');
  assert.equal(await Y.evaluate(([pa, pb]) => window.__align(pa, pb), [toY(markA), toY(markB)]), true, 'second headset aligned');
  await X.evaluate(() => window.__grabMove([0.12, 0.05, -0.04], 0.5));
  await Y.waitForTimeout(500);
  const px = await X.evaluate(() => window.__pose()), py = await Y.evaluate(() => window.__pose());
  const expectP = toY(px.p), half = phi / 2;
  // rotation about the vertical axis by phi, applied before the presenter's orientation
  const qr = [0, Math.sin(half), 0, Math.cos(half)], [ax, ay, az, aw] = qr, [bx, by, bz, bw] = px.q;
  const expectQ = [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
  const dp = Math.hypot(py.p[0] - expectP[0], py.p[1] - expectP[1], py.p[2] - expectP[2]);
  const dq = 2 * Math.acos(Math.min(1, Math.abs(py.q[0] * expectQ[0] + py.q[1] * expectQ[1] + py.q[2] * expectQ[2] + py.q[3] * expectQ[3])));
  console.log(`alignment check: position error ${(dp * 1000).toFixed(2)} mm, rotation error ${(dq * 180 / Math.PI).toFixed(3)} deg, moved ${Math.hypot(px.p[0], px.p[2] + 0.7).toFixed(3)} m from the marks`);
  assert.ok(Math.hypot(px.p[0], px.p[1] - 1.1, px.p[2] + 0.7) > 0.05, 'the presenter really moved the model');
  assert.ok(dp < 0.003, `same physical position in both headsets (off by ${dp} m)`);
  assert.ok(dq < 0.01, `same physical orientation in both headsets (off by ${dq} rad)`);
  assert.ok(Math.abs(px.s - py.s) < 1e-3, 'same size');
  assert.ok(await y('return M.xr.debug.remoteCount()') >= 1, 'the follower sees the presenter pointer');

  // a follower cannot move the shared model
  await Y.evaluate(() => window.__grabMove([0.2, 0, 0], 0));
  const py2 = await Y.evaluate(() => window.__pose());
  assert.ok(Math.hypot(py2.p[0] - py.p[0], py2.p[2] - py.p[2]) < 1e-3, 'follower grab is refused');
  await X.screenshot({ path: `${out}/room_mr_presenter.png` }); await Y.screenshot({ path: `${out}/room_mr_follower.png` });

  assert.deepEqual(errors, [], 'no page errors');
  console.log('multi-user smoke test passed');
}
