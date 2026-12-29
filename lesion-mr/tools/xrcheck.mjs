// Headset emulation check (Meta IWER): node tools/shot.mjs <out> tools/xrcheck.mjs
import { readFile } from 'node:fs/promises';
export default async function ({ open, out }) {
  const iwer = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
  const init = iwer + `;(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.__xrDevice = d; })();`;
  const p = await open({ width: 1280, height: 900, init });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  console.log('support', JSON.stringify(await ev(() => window.__lesionMR.xr.support)));
  await p.click('#btnMR');
  await p.waitForFunction(() => window.__lesionMR.three.renderer.xr.isPresenting, null, { timeout: 10000 });
  await p.waitForTimeout(800);
  console.log('session mode', await ev(() => window.__lesionMR.three.renderer.xr.getSession().environmentBlendMode));
  await p.screenshot({ path: `${out}/xr_1_start.png` });

  // helpers running in the page
  await ev(() => {
    const M = window.__lesionMR, { THREE } = M.three, dbg = M.xr.debug, dev = window.__xrDevice;
    window.__aim = (hand, target, from) => {
      const c = dev.controllers[hand], m = new THREE.Matrix4().lookAt(from, target, new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m);
      c.position.set(from.x, from.y, from.z); c.quaternion.set(q.x, q.y, q.z, q.w);
    };
    window.__buttonPoint = (match) => {
      const b = dbg.buttons().find((q) => q.label.includes(match)); if (!b) return null;
      const g = dbg.con.mesh.geometry.parameters, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      dbg.con.mesh.updateWorldMatrix(true, false);
      return dbg.con.mesh.localToWorld(new THREE.Vector3((cx / dbg.con.w - 0.5) * g.width, (0.5 - cy / dbg.con.h) * g.height, 0));
    };
    window.__press = async (hand, match) => {
      const pt = window.__buttonPoint(match); if (!pt) return 'no button ' + match;
      window.__aim(hand, pt, new THREE.Vector3(hand === 'right' ? 0.2 : -0.2, 1.25, -0.1));
      await new Promise((r) => setTimeout(r, 250));
      dev.controllers[hand].updateButtonValue('trigger', 1); await new Promise((r) => setTimeout(r, 200));
      dev.controllers[hand].updateButtonValue('trigger', 0); await new Promise((r) => setTimeout(r, 200));
      return 'ok';
    };
  });
  const st = () => ev(() => { const s = window.__lesionMR.state; return { c: s.caseIdx, mode: s.mode, plane: s.plane, phase: s.phase, slice: s.slice[s.plane], lang: s.lang, clip: s.clip }; });
  console.log('before', JSON.stringify(await st()));
  for (const b of ['Next', 'Organs', 'Coronal', 'ART', '+10', 'Cut']) console.log('press', b, await ev((m) => window.__press('right', m), b), JSON.stringify(await st()));
  await p.screenshot({ path: `${out}/xr_2_buttons.png` });
  console.log('press', await ev(() => window.__press('left', 'Cut')), await ev(() => window.__press('left', 'Glass')), await ev(() => window.__press('left', 'Axial')));

  // one-hand grab: aim at the model, hold, move 20 cm to the right
  const hp = () => ev(() => { const { THREE, holder } = window.__lesionMR.three; const v = holder.getWorldPosition(new THREE.Vector3()); return [v.x, v.y, v.z, holder.scale.x].map((n) => +n.toFixed(3)); });
  console.log('holder before grab', JSON.stringify(await hp()));
  await ev(async () => {
    const { THREE, holder } = window.__lesionMR.three, dev = window.__xrDevice, c = holder.getWorldPosition(new THREE.Vector3());
    window.__aim('right', c, new THREE.Vector3(0.2, 1.3, -0.1)); await new Promise((r) => setTimeout(r, 250));
    dev.controllers.right.updateButtonValue('trigger', 1); await new Promise((r) => setTimeout(r, 200));
    dev.controllers.right.position.x += 0.2; await new Promise((r) => setTimeout(r, 300));
  });
  console.log('holder during grab', JSON.stringify(await hp()));
  // two-hand: second hand grabs with squeeze, hands move apart -> scale up
  await ev(async () => {
    const dev = window.__xrDevice;
    dev.controllers.left.position.set(-0.2, 1.3, -0.3); await new Promise((r) => setTimeout(r, 200));
    dev.controllers.left.updateButtonValue('squeeze', 1); await new Promise((r) => setTimeout(r, 200));
    dev.controllers.left.position.x -= 0.3; await new Promise((r) => setTimeout(r, 300));
  });
  console.log('holder two-hand', JSON.stringify(await hp()));
  await p.screenshot({ path: `${out}/xr_3_grab.png` });
  await ev(async () => { const dev = window.__xrDevice; dev.controllers.left.updateButtonValue('squeeze', 0); dev.controllers.right.updateButtonValue('trigger', 0); await new Promise((r) => setTimeout(r, 200)); });

  // thumbstick scrolls slices
  const s0 = (await st()).slice;
  await ev(async () => { const c = window.__xrDevice.controllers.right; c.updateAxes('thumbstick', 0, -1); await new Promise((r) => setTimeout(r, 600)); c.updateAxes('thumbstick', 0, 0); });
  console.log('thumbstick slice', s0, '->', (await st()).slice);

  console.log('recenter', await ev(() => window.__press('right', 'Recenter')), JSON.stringify(await hp()));
  console.log('lang', await ev(() => window.__press('right', '中文')), JSON.stringify(await st()));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/xr_4_zh.png` });
  console.log('exit', await ev(() => window.__press('right', '離開')));
  await p.waitForTimeout(600);
  console.log('presenting after exit', await ev(() => window.__lesionMR.three.renderer.xr.isPresenting), JSON.stringify(await hp()));
  await p.screenshot({ path: `${out}/xr_5_after.png` });
}
