// Scenario screenshots used during development: node tools/shot.mjs <out> tools/checks.mjs
export default async function ({ open, out }) {
  const d = await open({ width: 1440, height: 900 });
  const act = (fn, arg) => d.evaluate(([f, a]) => { const A = window.__lesionMR.actions; return new Function('A', 'a', f)(A, a); }, [fn, arg]);
  await d.screenshot({ path: `${out}/d1_glass.png` });
  for (const m of ['overview', 'organs', 'skeleton']) { await act('A.setMode(a)', m); await d.waitForTimeout(150); await d.screenshot({ path: `${out}/d1_${m}.png`, clip: { x: 300, y: 48, width: 770, height: 852 } }); }
  await act('A.setMode("glass")');
  for (let i = 1; i < 6; i++) {
    await act('A.setCase(a)', i); await act('A.setPhase(1)'); await d.waitForTimeout(200);
    await d.screenshot({ path: `${out}/d${i + 1}_case.png` });
  }
  await act('A.setCase(3)'); await act('A.setPlane("coronal")'); await act('A.setOpt("clip", true)'); await act('A.setMode("organs")'); await act('A.setPhase(3)');
  await d.waitForTimeout(200); await d.screenshot({ path: `${out}/d_clip_coronal.png` });
  await act('A.setOpt("clip", false)'); await act('A.setPlane("sagittal")'); await act('A.setLang("zh")');
  await d.evaluate(() => document.querySelector('.col-left').scrollTo(0, 9999));
  await d.waitForTimeout(200); await d.screenshot({ path: `${out}/d_zh_sagittal.png` });
  const info = await d.evaluate(() => { const c = window.__lesionMR.caseInfo(); return { main: c.main.dia.d, near: c.near.d, nearName: c.near.def.key, skin: c.skinD.d, ml: c.totalMl }; });
  console.log('case 4 measurements', JSON.stringify(info));

  const tri = await d.evaluate(() => { let n = 0; window.__lesionMR.three.scene.traverse((o) => { if (o.isMesh && o.geometry.index) n += o.geometry.index.count / 3; }); return n; });
  console.log('triangles in scene', Math.round(tri));
  const m = await open({ width: 390, height: 844, scale: 2, mobile: true });
  await m.screenshot({ path: `${out}/m_ct.png` });
  for (const [i, name] of [[1, 'info'], [2, 'display'], [3, 'cases']]) {
    await m.locator('#tabs button').nth(i).click(); await m.waitForTimeout(150); await m.screenshot({ path: `${out}/m_${name}.png` });
  }
  const times = await m.evaluate(() => { const t0 = performance.now(); window.__lesionMR.actions.setCase(2); return performance.now() - t0; });
  console.log('case switch ms', Math.round(times));
}
