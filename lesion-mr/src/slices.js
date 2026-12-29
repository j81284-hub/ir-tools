// CT slice rendering from the label volume: HU lookup, noise, light blur, window, optional lesion outline.
import { NX, NY, NZ, noiseScale, isLesion } from './phantom.js';

export const PLANES = {
  axial: { w: NX, h: NY, n: NZ },
  coronal: { w: NX, h: NZ, n: NY },
  sagittal: { w: NY, h: NZ, n: NX },
};

const scratch = {};
function buffers(plane) {
  if (!scratch[plane]) {
    const { w, h } = PLANES[plane];
    scratch[plane] = { hu: new Float32Array(w * h), lab: new Uint8Array(w * h) };
  }
  return scratch[plane];
}

/** Voxel index of pixel (px, py) on a slice. */
export function voxelIndex(plane, index, px, py) {
  if (plane === 'axial') return px + NX * (py + NY * index);
  if (plane === 'coronal') return px + NX * (index + NY * (NZ - 1 - py));
  return index + NX * (px + NY * (NZ - 1 - py));
}

/**
 * Render one slice into an RGBA buffer of size w*h*4.
 * phase is 0..3; win = { c, w } in HU; outline draws the lesion contour.
 */
export function renderSlice(vol, hu, phase, plane, index, win, rgba, outline = false) {
  const { w, h } = PLANES[plane];
  const { hu: f, lab } = buffers(plane);
  const { labels, noise } = vol;
  for (let py = 0, p = 0; py < h; py++) {
    for (let px = 0; px < w; px++, p++) {
      const v = voxelIndex(plane, index, px, py), l = labels[v];
      lab[p] = l;
      f[p] = hu[l * 4 + phase] + noise[v] * noiseScale[l];
    }
  }
  const lo = win.c - win.w / 2, sc = 255 / win.w;
  for (let py = 0, p = 0; py < h; py++) {
    for (let px = 0; px < w; px++, p++) {
      const l = px > 0 ? f[p - 1] : f[p], r = px < w - 1 ? f[p + 1] : f[p];
      const u = py > 0 ? f[p - w] : f[p], d = py < h - 1 ? f[p + w] : f[p];
      let g = ((f[p] * 4 + l + r + u + d) / 8 - lo) * sc;
      g = g < 0 ? 0 : g > 255 ? 255 : g;
      const o = p * 4;
      rgba[o] = rgba[o + 1] = rgba[o + 2] = g; rgba[o + 3] = lab[p] === 0 ? 0 : 255; // air outside the body stays transparent
      if (outline && isLesion(lab[p])) {
        const edge = (px > 0 && !isLesion(lab[p - 1])) || (px < w - 1 && !isLesion(lab[p + 1])) ||
          (py > 0 && !isLesion(lab[p - w])) || (py < h - 1 && !isLesion(lab[p + w]));
        if (edge) { rgba[o] = 240; rgba[o + 1] = 181; rgba[o + 2] = 74; }
      }
    }
  }
}

/** Mean HU of one label in one phase, taken from the lookup table. */
export const meanHU = (hu, label, phase) => hu[label * 4 + phase];
