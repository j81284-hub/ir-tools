// Picture of MR mode from the emulator, on a plain backdrop: node tools/shot.mjs <out> tools/mrshot.mjs
import { readFile } from 'node:fs/promises';
export default async function ({ open, out }) {
  const iwer = await readFile(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url), 'utf8');
  const init = iwer + ';(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.__xrDevice = d; })();';
  const p = await open({ width: 1600, height: 1000, scale: 2, init });
  await p.waitForFunction(() => window.__lesionMR.xr.support.ar === true);
  await p.waitForFunction(() => window.__lesionMR.regionsReady(), null, { timeout: 90000 });
  await p.evaluate(() => { window.__lesionMR.actions.setLang('zh'); return window.__lesionMR.actions.setCase(6); });
  await p.click('#btnMR');
  await p.waitForFunction(() => window.__lesionMR.three.renderer.xr.isPresenting);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const { THREE } = window.__lesionMR.three, d = window.__xrDevice;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0));
    d.position.set(0, 1.62, 0.28); d.quaternion.set(q.x, q.y, q.z, q.w);
    d.controllers.right.position.set(0.25, 1.15, -0.25); d.controllers.left.position.set(-0.3, 0.9, 0.2);
    const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0.35, 0));
    d.controllers.right.quaternion.set(q2.x, q2.y, q2.z, q2.w);
    for (const e of document.querySelectorAll('.bar,.col,.tabs,.stage-top,.stage-bottom,.hint')) e.style.visibility = 'hidden';
    document.body.style.background = 'linear-gradient(#9aa2a9 0%, #b4bac0 58%, #7d8389 58%, #6a7076 100%)';
    document.querySelector('.stage').style.background = 'transparent';
    document.querySelector('.layout').style.background = 'transparent';
  });
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/mr-emulator-view.png`, clip: { x: 380, y: 210, width: 840, height: 590 } });
}
