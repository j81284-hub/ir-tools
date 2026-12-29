import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBase, buildCase, huTable, L, NX, NY, NZ, VOX, MASK_LIVER, isLesion } from '../src/phantom.js';
import { extractSurface, meshVolume } from '../src/surfacenets.js';
import { maxDiameter, minDistance, voxelsToMl } from '../src/measure.js';
import { renderSlice, PLANES, voxelIndex } from '../src/slices.js';
import { CASES as ALL_CASES } from '../src/cases.js';

const CASES = ALL_CASES.filter((c) => (c.region || 'abdomen') === 'abdomen');

const base = buildBase();
const lut = (...ls) => { const a = new Uint8Array(32); for (const l of ls) a[l] = 1; return a; };
const count = (labels, l) => { let n = 0; for (let i = 0; i < labels.length; i++) if (labels[i] === l) n++; return n; };

test('base anatomy contains every organ at a plausible size', () => {
  assert.equal(base.labels.length, NX * NY * NZ);
  const ml = (l) => voxelsToMl(count(base.labels, l), VOX);
  assert.ok(ml(L.LIVER) > 1000 && ml(L.LIVER) < 2600, `liver ${ml(L.LIVER)} mL`);
  assert.ok(ml(L.SPLEEN) > 120 && ml(L.SPLEEN) < 450, `spleen ${ml(L.SPLEEN)} mL`);
  assert.ok(ml(L.KIDNEY) > 150 && ml(L.KIDNEY) < 500, `kidneys ${ml(L.KIDNEY)} mL`);
  for (const l of [L.PV, L.HV, L.IVC, L.AORTA, L.CORT, L.LUNG, L.HEART, L.GB, L.PANC, L.STOMACH]) assert.ok(count(base.labels, l) > 200, `label ${l}`);
  assert.equal(count(base.labels, L.LES_A), 0);
});

test('the phantom is deterministic', () => {
  const again = buildBase();
  assert.deepEqual(again.labels.subarray(500000, 500400), base.labels.subarray(500000, 500400));
});

test('every case paints lesions of the intended size inside the target organ', () => {
  for (const def of CASES) {
    const vol = buildCase(base, def);
    assert.equal(vol.lesions.length, def.lesions.length);
    vol.lesions.forEach((les) => {
      const sphere = (4 / 3) * Math.PI * les.r ** 3 / 1000, ml = voxelsToMl(les.voxels, VOX);
      assert.ok(ml > sphere * 0.55 && ml < sphere * 1.45, `${def.short}: ${ml.toFixed(1)} mL vs sphere ${sphere.toFixed(1)} mL`);
    });
    if (def.organ === 'liver') {
      for (let p = 0; p < vol.labels.length; p++) if (isLesion(vol.labels[p])) assert.ok(vol.mask[p] & MASK_LIVER, `${def.short} lesion outside liver`);
    }
    // vessels are never overwritten by a lesion
    for (const l of [L.PV, L.HV, L.IVC, L.AORTA]) assert.equal(count(vol.labels, l), count(base.labels, l));
  }
});

test('lesion surface is closed, faces outward and matches the voxel volume and diameter', () => {
  for (const def of CASES) {
    const vol = buildCase(base, def), les = vol.lesions[0];
    const surf = extractSurface({ labels: vol.labels, lut: lut(L.LES_A, L.LES_B, L.LES_C), bbox: les.bbox, sphere: { c: les.c, r: les.r * 1.2 + 2 } });
    const mv = meshVolume(surf.positions, surf.indices) / 1000, vv = voxelsToMl(les.voxels, VOX);
    assert.ok(mv > 0, 'outward-facing');
    assert.ok(Math.abs(mv - vv) / vv < 0.12, `${def.short}: mesh ${mv.toFixed(2)} mL vs voxels ${vv.toFixed(2)} mL`);
    const d = maxDiameter(surf.positions).d;
    assert.ok(d > les.r * 1.6 && d < les.r * 2.5, `${def.short}: diameter ${d.toFixed(1)} mm for radius ${les.r}`);
  }
});

test('enhancement pattern of each case reads as described', () => {
  const hu = (def, label, phase) => huTable(def)[label * 4 + phase];
  const [hcc, hem, met, cca, cyst, rcc] = CASES;
  assert.ok(hu(hcc, L.LES_A, 1) > hu(hcc, L.LIVER, 1) + 30, 'HCC arterial hyperenhancement');
  assert.ok(hu(hcc, L.LES_A, 2) < hu(hcc, L.LIVER, 2) - 10 && hu(hcc, L.LES_A, 3) < hu(hcc, L.LIVER, 3) - 10, 'HCC washout');
  assert.ok(hu(hcc, L.LES_B, 3) > hu(hcc, L.LIVER, 3) + 20, 'HCC capsule');
  for (let p = 1; p < 4; p++) assert.ok(Math.abs(hu(hem, L.LES_B, p) - hu(hem, L.AORTA, p)) < 90, 'hemangioma follows blood pool');
  assert.ok(hu(hem, L.LES_A, 1) < 60 && hu(hem, L.LES_A, 3) > 110, 'hemangioma fill-in');
  assert.ok(hu(met, L.LES_A, 2) < hu(met, L.LIVER, 2) - 40, 'metastasis hypovascular');
  assert.ok(hu(cca, L.LES_A, 3) > hu(cca, L.LIVER, 3) + 15 && hu(cca, L.LES_A, 1) < hu(cca, L.LIVER, 1), 'iCCA delayed central enhancement');
  for (let p = 1; p < 4; p++) assert.ok(Math.abs(hu(cyst, L.LES_A, p) - hu(cyst, L.LES_A, 0)) < 5, 'cyst does not enhance');
  assert.ok(hu(rcc, L.LES_B, 1) - hu(rcc, L.LES_B, 0) > 100 && hu(rcc, L.LES_B, 2) < hu(rcc, L.KIDNEY, 2), 'RCC enhancement then washout');
});

test('slices render in radiological orientation', () => {
  const def = CASES[0], vol = buildCase(base, def), hu = huTable(def);
  for (const plane of ['axial', 'coronal', 'sagittal']) {
    const { w, h, n } = PLANES[plane], rgba = new Uint8ClampedArray(w * h * 4);
    renderSlice(vol, hu, 2, plane, Math.floor(n / 2), { c: 40, w: 400 }, rgba, true);
    let sum = 0; for (let i = 0; i < rgba.length; i += 4) sum += rgba[i];
    assert.ok(sum / (w * h) > 20 && sum / (w * h) < 200, `${plane} mean grey`);
  }
  // Axial: the liver (patient right) is on the left of the image, the spine is near the bottom
  const k = 80;
  assert.equal(vol.labels[voxelIndex('axial', k, 40, 60)], L.LIVER);
  assert.ok([L.CORT, L.CANC, L.DISC].includes(vol.labels[voxelIndex('axial', k, NX / 2, 93)]));
  // Coronal and sagittal: superior is at the top (lung above, bowel below)
  assert.equal(vol.labels[voxelIndex('coronal', 60, 40, 3)], L.LUNG);
});

test('distance helpers', () => {
  const a = new Float32Array([0, 0, 0, 10, 0, 0, 0, 5, 0]), b = new Float32Array([30, 0, 0, 40, 0, 0]);
  assert.equal(maxDiameter(a).d.toFixed(2), Math.hypot(10, 5).toFixed(2));
  assert.equal(minDistance(a, b).d, 20);
});
