// Developer tool: render phantom slices to PNG files for a quick visual check.
// Usage: node tools/preview.mjs <outDir>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { buildBase, buildCase, huTable, NZ, NY, NX } from '../src/phantom.js';
import { renderSlice, PLANES } from '../src/slices.js';
import { CASES } from '../src/cases.js';

const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP_PATH || 'sharp');
const out = process.argv[2] || '/tmp/preview';
mkdirSync(out, { recursive: true });

const t0 = performance.now();
const base = buildBase();
console.log('base built in', Math.round(performance.now() - t0), 'ms');

async function save(vol, hu, phase, plane, index, win, name) {
  const { w, h } = PLANES[plane];
  const rgba = new Uint8ClampedArray(w * h * 4);
  renderSlice(vol, hu, phase, plane, index, win, rgba, true);
  await sharp(Buffer.from(rgba.buffer), { raw: { width: w, height: h, channels: 4 } }).resize(w * 3, h * 3, { kernel: 'cubic' }).png().toFile(`${out}/${name}.png`);
}

const abd = { c: 40, w: 400 };
for (const def of CASES) {
  const vol = buildCase(base, def), hu = huTable(def), c = def.lesions[0].c;
  const k = Math.round(c[2] / 2), j = Math.round(c[1] / 2), i = Math.round(c[0] / 2);
  for (let ph = 0; ph < 4; ph++) await save(vol, hu, ph, 'axial', k, abd, `c${def.id}_ax_p${ph}`);
  await save(vol, hu, 2, 'coronal', j, abd, `c${def.id}_cor`);
  await save(vol, hu, 2, 'sagittal', i, abd, `c${def.id}_sag`);
  console.log(def.short, vol.lesions.map((l) => l.voxels));
}
const hu0 = huTable(null);
for (const k of [20, 45, 60, 75, 95, 110, 120]) await save(base, hu0, 2, 'axial', k, abd, `base_ax_${k}`);
await save(base, hu0, 2, 'coronal', 60, abd, 'base_cor_60');
await save(base, hu0, 2, 'coronal', 88, abd, 'base_cor_88');
await save(base, hu0, 2, 'sagittal', 52, abd, 'base_sag_52');
await save(base, hu0, 2, 'sagittal', 88, abd, 'base_sag_88');
console.log('done', NX, NY, NZ);
