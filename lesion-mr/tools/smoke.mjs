// Browser smoke test, including the headset mode in Meta's WebXR emulator (IWER).
// Run with: npm run test:browser
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export default async function ({ open, out }) {
  const errors = [];
  const watch = (page) => page.on('pageerror', (e) => errors.push(e.message));

  // ---- page: every case, plane, phase and view mode ----
  const d = await open({ width: 1440, height: 900 });
  watch(d);
  const run = (f, a) => d.evaluate(([f, a]) => new Function('M', 'a', f)(window.__lesionMR, a), [f, a]);
  await d.waitForFunction(() => window.__lesionMR.regionsReady(), null, { timeout: 90000 });
  const total = await run('return M.three.scene ? document.querySelectorAll("#caseList button").length : 0');
  assert.equal(total, 7);
  for (let i = 0; i < total; i++) {
    await run('return M.actions.setCase(a)', i);
    assert.equal(await run('return M.state.caseIdx'), i);
    if (await run('return M.caseInfo().lesions.length')) {
      const info = await run('const c = M.caseInfo(); return { d: c.main.dia.d, r: c.main.r, ml: c.totalMl, near: c.near.d, skin: c.skinD.d }');
      assert.ok(info.d > info.r * 1.6 && info.d < info.r * 2.5, `case ${i + 1}: diameter ${info.d}`);
      assert.ok(info.ml > 0.5 && info.skin > 5 && info.near >= 0, `case ${i + 1}: measurements`);
    } else {
      const st = await run('return M.caseInfo().stats');
      assert.ok(st.lv > 80 && st.rv > 80 && st.ctr < 0.5, `case ${i + 1}: heart statistics`);
      assert.equal(await d.locator('#meas dt').count(), 6);
    }
    for (const plane of ['axial', 'coronal', 'sagittal']) for (let ph = 0; ph < 4; ph++) { await run('M.actions.setPlane(a)', plane); await run('M.actions.setPhase(a)', ph); }
    for (const mode of ['overview', 'organs', 'glass', 'skeleton']) await run('M.actions.setMode(a)', mode);
  }
  await run('M.actions.setOpt("clip", true); M.actions.setLang("zh"); M.actions.stepSlice(5); M.actions.play()');
  await d.waitForTimeout(400);
  const before = await run('return M.state.slice[M.state.plane]');
  await d.waitForTimeout(400);
  assert.notEqual(await run('return M.state.slice[M.state.plane]'), before, 'cine playback advances');
  await run('M.actions.stop()');
  await d.screenshot({ path: `${out}/smoke_page.png` });

  // ---- guided tour on the page: each step completes when the action is done ----
  await run('M.actions.setOpt("clip", false); M.actions.setLang("en"); return M.actions.setCase(0)');
  await d.click('#btnGuide');
  assert.ok(await d.locator('#guide').isVisible(), 'guide card shown');
  const step = async (i, f) => {
    assert.equal(await run('return M.guide.state.index'), i);
    await run(f);
    await d.waitForFunction((n) => { const g = window.__lesionMR.guide.state; return g.finished || g.index > n; }, i, { timeout: 6000 });
  };
  await step(0, 'const { THREE, camera, controls } = M.three; camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.9); controls.update()');
  await step(1, 'M.three.camera.position.multiplyScalar(0.7); M.three.controls.update()');
  assert.ok(await d.locator('#modeSeg.guide-target').count(), 'the control of the current step is highlighted');
  await step(2, 'M.actions.setMode("organs")');
  await step(3, 'M.actions.stepSlice(10)');
  await step(4, 'M.actions.setPlane("coronal")');
  await step(5, 'M.actions.setPhase(0)');
  await step(6, 'M.actions.setOpt("clip", true)');
  await step(7, 'return M.actions.setCase(2)');
  assert.ok(await run('return M.guide.state.finished'), 'guide finished');
  await d.screenshot({ path: `${out}/smoke_guide.png` });
  await d.click('#guideEnd');
  assert.ok(!(await d.locator('#guide').isVisible()));

  // ---- headset mode in the emulator ----
  const iwer = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
  const init = iwer + ';(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.__xrDevice = d; })();';
  const p = await open({ width: 1280, height: 900, init });
  watch(p);
  const ev = (fn, arg) => p.evaluate(fn, arg);
  await p.waitForFunction(() => window.__lesionMR.xr.support.ar === true, null, { timeout: 5000 });
  await p.click('#btnMR');
  await p.waitForFunction(() => window.__lesionMR.three.renderer.xr.isPresenting, null, { timeout: 10000 });
  await p.waitForTimeout(600);
  assert.equal(await ev(() => window.__lesionMR.three.renderer.xr.getSession().environmentBlendMode), 'alpha-blend', 'passthrough session');
  await ev(() => {
    const M = window.__lesionMR, { THREE } = M.three, dbg = M.xr.debug, dev = window.__xrDevice;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__aim = (hand, target, from) => {
      const c = dev.controllers[hand], q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, target, new THREE.Vector3(0, 1, 0)));
      c.position.set(from.x, from.y, from.z); c.quaternion.set(q.x, q.y, q.z, q.w);
    };
    window.__press = async (hand, match) => {
      const b = dbg.buttons().find((q) => q.label.includes(match)); if (!b) return false;
      const g = dbg.con.mesh.geometry.parameters;
      dbg.con.mesh.updateWorldMatrix(true, false);
      const pt = dbg.con.mesh.localToWorld(new THREE.Vector3(((b.x + b.w / 2) / dbg.con.w - 0.5) * g.width, (0.5 - (b.y + b.h / 2) / dbg.con.h) * g.height, 0));
      window.__aim(hand, pt, new THREE.Vector3(hand === 'right' ? 0.2 : -0.2, 1.25, -0.1));
      await sleep(200); dev.controllers[hand].updateButtonValue('trigger', 1); await sleep(150); dev.controllers[hand].updateButtonValue('trigger', 0); await sleep(150);
      return true;
    };
    window.__holder = () => { const v = M.three.holder.getWorldPosition(new THREE.Vector3()); return [v.x, v.y, v.z, M.three.holder.scale.x]; };
    window.__sleep = sleep;
  });
  const st = () => ev(() => { const s = window.__lesionMR.state; return { c: s.caseIdx, mode: s.mode, plane: s.plane, phase: s.phase, slice: s.slice[s.plane], lang: s.lang, clip: s.clip }; });
  const press = async (hand, label) => assert.ok(await ev(([h, l]) => window.__press(h, l), [hand, label]), `button "${label}" exists`);

  assert.ok(await ev(() => window.__lesionMR.guide.state.active && window.__lesionMR.xr.debug.tip.mesh.visible), 'the guide starts by itself in the headset');
  await p.waitForFunction(() => window.__lesionMR.regionsReady(), null, { timeout: 90000 });
  await press('left', 'Previous'); await p.waitForFunction(() => window.__lesionMR.state.caseIdx === 6, null, { timeout: 8000 });
  await p.screenshot({ path: `${out}/smoke_mr_heart.png` });
  await press('left', 'Next'); await p.waitForFunction(() => window.__lesionMR.state.caseIdx === 0, null, { timeout: 8000 });
  await press('right', 'Next'); assert.equal((await st()).c, 1);
  await press('right', 'Organs'); assert.equal((await st()).mode, 'organs');
  await press('left', 'Coronal'); assert.equal((await st()).plane, 'coronal');
  await press('right', 'ART'); assert.equal((await st()).phase, 1);
  const s0 = (await st()).slice; await press('right', '+10'); assert.equal((await st()).slice, s0 + 10);
  await press('left', 'Cut'); assert.equal((await st()).clip, true);
  await press('left', 'Cut'); await press('right', 'Glass'); await press('right', 'Axial');

  // one hand: aim at the model, hold the trigger, move 20 cm to the right
  const h0 = await ev(() => window.__holder());
  await ev(async () => {
    const { THREE, holder } = window.__lesionMR.three, dev = window.__xrDevice;
    window.__aim('right', holder.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(0.2, 1.3, -0.1)); await window.__sleep(200);
    dev.controllers.right.updateButtonValue('trigger', 1); await window.__sleep(150);
    dev.controllers.right.position.x += 0.2; await window.__sleep(250);
  });
  const h1 = await ev(() => window.__holder());
  assert.ok(Math.abs(h1[0] - h0[0] - 0.2) < 0.02, `one-hand move: ${h0} -> ${h1}`);
  // two hands: the other hand grips, hands move apart, the model grows
  await ev(async () => {
    const dev = window.__xrDevice;
    dev.controllers.left.position.set(-0.2, 1.3, -0.3); await window.__sleep(150);
    dev.controllers.left.updateButtonValue('squeeze', 1); await window.__sleep(150);
    dev.controllers.left.position.x -= 0.3; await window.__sleep(250);
    dev.controllers.left.updateButtonValue('squeeze', 0); dev.controllers.right.updateButtonValue('trigger', 0); await window.__sleep(150);
  });
  const h2 = await ev(() => window.__holder());
  assert.ok(h2[3] > 1.2, `two-hand resize: scale ${h2[3]}`);

  const s1 = (await st()).slice;
  await ev(async () => { const c = window.__xrDevice.controllers.right; c.updateAxes('thumbstick', 0, -1); await window.__sleep(500); c.updateAxes('thumbstick', 0, 0); });
  assert.ok((await st()).slice > s1, 'thumbstick scrolls slices');

  await press('right', 'Recenter');
  const h3 = await ev(() => window.__holder());
  assert.ok(Math.abs(h3[0]) < 0.02 && Math.abs(h3[2] + 0.95) < 0.02, `recenter: ${h3}`);
  await press('right', '中文'); assert.equal((await st()).lang, 'zh');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/smoke_mr.png` });
  await press('right', '離開');
  await p.waitForFunction(() => !window.__lesionMR.three.renderer.xr.isPresenting, null, { timeout: 5000 });
  await p.waitForTimeout(300);
  const h4 = await ev(() => window.__holder());
  assert.deepEqual(h4.map((n) => +n.toFixed(3)), [0, 0, 0, 1], 'scene restored after leaving MR');

  assert.deepEqual(errors, [], 'no page errors');
  console.log('browser smoke test passed');
}
