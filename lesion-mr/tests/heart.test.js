import test from 'node:test';
import assert from 'node:assert/strict';
import { NX, NY, NZ, VOX, huTable } from '../src/phantom.js';
import { buildChest, C } from '../src/heart.js';
import { extractSurface, meshVolume } from '../src/surfacenets.js';
import { CASES } from '../src/cases.js';

const chest = buildChest();
const at = (x, y, z) => chest.labels[Math.floor(x / VOX) + NX * (Math.floor(y / VOX) + NY * Math.floor(z / VOX))];
const lut = (...ls) => { const a = new Uint8Array(32); for (const l of ls) a[l] = 1; return a; };

test('chest phantom has a heart of plausible size', () => {
  const s = chest.stats;
  assert.ok(s.lv > 80 && s.lv < 160, `LV ${s.lv} mL`);
  assert.ok(s.rv > 80 && s.rv < 180, `RV ${s.rv} mL`);
  assert.ok(s.la > 35 && s.la < 90, `LA ${s.la} mL`);
  assert.ok(s.ra > 35 && s.ra < 90, `RA ${s.ra} mL`);
  assert.ok(s.aorta > 26 && s.aorta < 38, `ascending aorta ${s.aorta} mm`);
  assert.ok(s.ctr > 0.38 && s.ctr < 0.5, `heart to chest width ${s.ctr}`);
});

test('chambers and great vessels are where anatomy puts them', () => {
  const L = chest.landmarks;
  assert.equal(at(...L.lv), C.LVB); assert.equal(at(...L.rv), C.RVB); assert.equal(at(...L.ra), C.RAB); assert.equal(at(...L.la), C.LAB);
  assert.equal(at(...L.aorta), C.AO); assert.equal(at(...L.pa), C.PA); assert.equal(at(...L.svc), C.VEIN);
  assert.ok(L.rv[1] < L.lv[1] && L.lv[1] < L.la[1], 'RV is anterior to LV, LA is the most posterior');
  assert.ok(L.ra[0] < L.rv[0] && L.rv[0] < L.lv[0], 'RA on the patient right, LV on the left');
  assert.ok(L.pa[1] < L.aorta[1] && L.pa[0] > L.aorta[0], 'pulmonary trunk is in front of and left of the ascending aorta');
  // the LV cavity is wrapped in myocardium; the septum separates it from the RV
  assert.equal(at(206, 112, 112), C.LVB);
  let sawWall = false;
  for (let x = 206; x > 150; x -= 2) { const l = at(x, 96, 110); if (l === C.MYO) sawWall = true; if (l === C.RVB) { assert.ok(sawWall, 'septum between LV and RV'); break; } }
});

test('coronary arteries lie on the heart surface as continuous vessels', () => {
  assert.ok(chest.stats.coronaryVoxels > 1000, `coronary voxels ${chest.stats.coronaryVoxels}`);
  for (const k of ['lad', 'lcx', 'rca']) assert.equal(at(...chest.landmarks[k]), C.COR, `${k} landmark is on the artery`);
  // every coronary voxel touches fat, never floats in lung
  const n = NX * NY * NZ; let inLung = 0;
  for (let p = NX * NY; p < n - NX * NY; p++) {
    if (chest.labels[p] !== C.COR) continue;
    const nb = [p - 1, p + 1, p - NX, p + NX, p - NX * NY, p + NX * NY].map((q) => chest.labels[q]);
    if (nb.includes(C.LUNG) && !nb.includes(C.FAT) && !nb.includes(C.COR)) inLung++;
  }
  assert.ok(inLung < 5, `${inLung} coronary voxels float in lung`);
  const surf = extractSurface({ labels: chest.labels, lut: lut(C.COR), smooth: 3 });
  assert.ok(surf.indices.length / 3 > 2000 && meshVolume(surf.positions, surf.indices) > 0);
});

test('heart case: left heart is bright in the arterial phase, both sides alike later', () => {
  const def = CASES.find((c) => c.region === 'chest'), hu = huTable(def, chest.baseHU);
  assert.equal(def.kind, 'anatomy'); assert.equal(def.lesions.length, 0);
  assert.ok(hu[C.LVB * 4 + 1] - hu[C.RVB * 4 + 1] > 200, 'arterial: LV much brighter than RV');
  assert.ok(Math.abs(hu[C.LVB * 4 + 2] - hu[C.RVB * 4 + 2]) < 20, 'venous: both sides alike');
  assert.ok(hu[C.MYO * 4 + 1] < hu[C.LVB * 4 + 1] - 200, 'myocardium darker than the cavity');
});
