// Synthetic abdominal CT phantom.
// Everything here is generated from simple geometric shapes. No patient data is involved.
// Patient coordinates in mm: x = right -> left, y = anterior -> posterior, z = inferior -> superior.

export const VOX = 2; // isotropic voxel size, mm
export const NX = 176, NY = 128, NZ = 125;
export const W = NX * VOX, D = NY * VOX, H = NZ * VOX;
const CX = W / 2, CY = D / 2;

export const L = {
  AIR: 0, SUBQ: 1, MUSCLE: 2, FAT: 3, BOWEL: 4, STOMACH: 5, SPLEEN: 6, KIDNEY: 7, LIVER: 8, GB: 9,
  LUNG: 10, HEART: 11, PV: 12, HV: 13, IVC: 14, AORTA: 15, CORT: 16, CANC: 17, CANAL: 18, PANC: 19,
  LES_A: 20, LES_B: 21, LES_C: 22, GAS: 23, SINUS: 24, PELVIS: 25, DISC: 26, STGAS: 27,
};
export const NLABEL = 32;
export const MASK_LIVER = 1, MASK_KIDNEY = 2;
export const PHASES = ['nc', 'art', 'pv', 'del'];

// Attenuation in HU for each tissue: [non-contrast, arterial, portal venous, delayed]
export const BASE_HU = {
  [L.AIR]: [-1000, -1000, -1000, -1000],
  [L.SUBQ]: [-105, -105, -105, -105],
  [L.MUSCLE]: [50, 54, 62, 62],
  [L.FAT]: [-95, -95, -95, -95],
  [L.BOWEL]: [32, 48, 74, 68],
  [L.STOMACH]: [6, 6, 6, 6],
  [L.SPLEEN]: [48, 112, 124, 100],
  [L.KIDNEY]: [32, 160, 190, 170],
  [L.LIVER]: [58, 72, 115, 95],
  [L.GB]: [8, 8, 8, 8],
  [L.LUNG]: [-860, -860, -860, -860],
  [L.HEART]: [42, 280, 170, 130],
  [L.PV]: [42, 78, 185, 135],
  [L.HV]: [42, 58, 165, 130],
  [L.IVC]: [42, 70, 160, 130],
  [L.AORTA]: [42, 330, 175, 135],
  [L.CORT]: [900, 900, 900, 900],
  [L.CANC]: [260, 262, 266, 266],
  [L.CANAL]: [25, 25, 25, 25],
  [L.PANC]: [45, 112, 100, 85],
  [L.LES_A]: [40, 40, 40, 40],
  [L.LES_B]: [40, 40, 40, 40],
  [L.LES_C]: [40, 40, 40, 40],
  [L.GAS]: [-950, -950, -950, -950],
  [L.SINUS]: [-90, -90, -90, -90],
  [L.PELVIS]: [6, 6, 20, 620],
  [L.DISC]: [85, 85, 88, 88],
  [L.STGAS]: [-950, -950, -950, -950],
};

// Image noise multiplier per tissue (applied to a unit noise field with SD of about 9 HU)
const NOISE = (() => {
  const a = new Float32Array(NLABEL).fill(1);
  a[L.AIR] = 0.35; a[L.GAS] = 0.35; a[L.STGAS] = 0.35; a[L.LUNG] = 1.6;
  a[L.SUBQ] = 0.85; a[L.FAT] = 0.85; a[L.SINUS] = 0.85;
  a[L.CORT] = 3; a[L.CANC] = 3.5;
  return a;
})();
export const noiseScale = NOISE;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clampi = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const allow = (...labels) => { const a = new Uint8Array(NLABEL); for (const l of labels) a[l] = 1; return a; };

// Smooth pseudo-random field in about [-1, 1]; freq in rad/mm
export function makeWobble(rng, freq) {
  const p = Array.from({ length: 6 }, () => rng() * 6.2832);
  return (x, y, z) =>
    (Math.sin(x * freq + p[0]) * Math.cos(y * freq * 1.3 + p[1]) +
      Math.sin(y * freq * 0.9 + p[2]) * Math.cos(z * freq * 1.1 + p[3]) +
      Math.sin(z * freq * 1.4 + p[4]) * Math.cos(x * freq * 0.7 + p[5])) / 3;
}

// Paint voxels inside a bounding box (mm). fn returns the label to write, or -1 to skip.
export function paint(labels, bb, allowLut, fn) {
  const i0 = clampi(Math.floor(bb[0] / VOX), 0, NX - 1), i1 = clampi(Math.ceil(bb[1] / VOX), 0, NX - 1);
  const j0 = clampi(Math.floor(bb[2] / VOX), 0, NY - 1), j1 = clampi(Math.ceil(bb[3] / VOX), 0, NY - 1);
  const k0 = clampi(Math.floor(bb[4] / VOX), 0, NZ - 1), k1 = clampi(Math.ceil(bb[5] / VOX), 0, NZ - 1);
  let count = 0;
  for (let k = k0; k <= k1; k++) {
    const z = (k + 0.5) * VOX;
    for (let j = j0; j <= j1; j++) {
      const y = (j + 0.5) * VOX, row = NX * (j + NY * k);
      for (let i = i0; i <= i1; i++) {
        if (!allowLut[labels[row + i]]) continue;
        const v = fn((i + 0.5) * VOX, y, z);
        if (v >= 0) { labels[row + i] = v; count++; }
      }
    }
  }
  return count;
}

export function ellipsoid(labels, c, r, label, allowLut, wob, amp = 0) {
  const pad = 1 + amp + 0.05;
  const bb = [c[0] - r[0] * pad, c[0] + r[0] * pad, c[1] - r[1] * pad, c[1] + r[1] * pad, c[2] - r[2] * pad, c[2] + r[2] * pad];
  return paint(labels, bb, allowLut, (x, y, z) => {
    const dx = (x - c[0]) / r[0], dy = (y - c[1]) / r[1], dz = (z - c[2]) / r[2];
    const q = dx * dx + dy * dy + dz * dz;
    const lim = wob ? 1 + amp * wob(x, y, z) : 1;
    return q < lim * lim ? label : -1;
  });
}

export function tube(labels, a, b, ra, rb, label, allowLut) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-6;
  const r = Math.max(ra, rb);
  const bb = [Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r,
    Math.min(a[2], b[2]) - r, Math.max(a[2], b[2]) + r];
  return paint(labels, bb, allowLut, (x, y, z) => {
    let t = ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / dd;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + d[0] * t - x, py = a[1] + d[1] * t - y, pz = a[2] + d[2] * t - z;
    const rr = ra + (rb - ra) * t;
    return px * px + py * py + pz * pz < rr * rr ? label : -1;
  });
}

// Polyline vessel: pts = [[x,y,z], ...], radii = one radius per point
export function vessel(labels, pts, radii, label, allowLut) {
  for (let i = 0; i < pts.length - 1; i++) tube(labels, pts[i], pts[i + 1], radii[i], radii[i + 1], label, allowLut);
}

const SE_N = 2.6, BODY_A = 168, BODY_B = 120;
export const se = (dx, dy, a, b) => Math.pow(Math.abs(dx) / a, SE_N) + Math.pow(Math.abs(dy) / b, SE_N);


// ---------- building blocks shared by the abdomen and chest phantoms ----------

/** Skin and subcutaneous fat, muscle ring and the fat-filled cavity, the same at every level. */
export function paintBodyWall(labels) {
  for (let j = 0; j < NY; j++) {
    const dy = (j + 0.5) * VOX - CY;
    for (let i = 0; i < NX; i++) {
      const dx = (i + 0.5) * VOX - CX;
      let cls = L.AIR;
      if (se(dx, dy, BODY_A, BODY_B) < 1) {
        cls = L.SUBQ;
        if (se(dx, dy, BODY_A - 17, BODY_B - 17) < 1) cls = se(dx, dy, BODY_A - 30, BODY_B - 30) < 1 ? L.FAT : L.MUSCLE;
      }
      if (cls !== L.AIR) for (let k = 0; k < NZ; k++) labels[i + NX * (j + NY * k)] = cls;
    }
  }
}

export function paintParaspinal(labels) {
  const inBody8 = (x, y) => se(x - CX, y - CY, BODY_A - 8, BODY_B - 8) < 1;
  for (const s of [-1, 1]) {
    paint(labels, [CX + s * 38 - 34, CX + s * 38 + 34, CY + 62, CY + 110, 0, H], allow(L.FAT, L.SUBQ), (x, y) => {
      const dx = (x - (CX + s * 38)) / 32, dy = (y - (CY + 86)) / 22;
      return dx * dx + dy * dy < 1 && inBody8(x, y) ? L.MUSCLE : -1;
    });
  }
}

/** Vertebral bodies, discs, canal and posterior elements. */
export function paintSpine(labels) {
  const notAir = new Uint8Array(NLABEL).fill(1); notAir[L.AIR] = 0;
  paint(labels, [CX - 36, CX + 36, CY + 34, CY + 116, 0, H], notAir, (x, y, z) => {
    const dx = x - CX, zz = z % 34, disc = zz < 6;
    const dyb = y - (CY + 58), rb2 = dx * dx + dyb * dyb;
    if (rb2 < 21 * 21) {
      if (disc) return L.DISC;
      return rb2 > 18.4 * 18.4 || zz < 8 || zz > 32 ? L.CORT : L.CANC;
    }
    const dyc = y - (CY + 88), rc2 = dx * dx + dyc * dyc;
    if (rc2 < 8 * 8) return L.CANAL;
    if (zz > 9 && zz < 31) {
      if (rc2 < 13 * 13 && y > CY + 78) return L.CORT; // laminae
      const ax = Math.abs(dx);
      if (ax > 8 && ax < 15 && y > CY + 72 && y < CY + 84) return L.CORT; // pedicles
      if (ax < 3.5 && y >= CY + 100 && y < CY + 113) return L.CORT; // spinous process
      if (zz > 14 && zz < 26 && ax >= 13 && ax < 34 && y > CY + 80 && y < CY + 87) return L.CORT; // transverse processes
    }
    return -1;
  });
}

/** Ribs in the chest wall. full = every level (chest); otherwise they stop at the costal margin (abdomen). */
export function paintRibs(labels, full) {
  paint(labels, [0, W, 0, D, full ? 0 : 80, H], allow(L.MUSCLE, L.SUBQ, L.FAT, L.LUNG), (x, y, z) => {
    const dx = x - CX, dy = y - CY;
    if (Math.abs(se(dx, dy, BODY_A - 23.5, BODY_B - 23.5) - 1) > 0.07) return -1;
    if (Math.abs(dx) < 26 && dy > 0) return -1; // spine region
    if (full && Math.abs(dx) < 20 && dy < 0) return -1; // sternum region
    const zz = z - 0.42 * dy;
    if (((zz % 26) + 26) % 26 > 10) return -1;
    if (full) return L.CORT;
    const zA = 212 - 130 * Math.pow(Math.min(1, Math.abs(dx) / 140), 1.2);
    const t = Math.min(1, Math.max(0, (dy + 20) / 40));
    return z > zA + (85 - zA) * t ? L.CORT : -1;
  });
}

/** Gaussian image noise (SD about 9 HU), stored as Int8. */
export function makeNoise(rng, noise) {
  const n = noise.length;
  for (let p = 0; p < n; p += 2) {
    const u = Math.sqrt(-2 * Math.log(rng() + 1e-9)), v = 6.2832 * rng();
    noise[p] = clampi(Math.round(u * Math.cos(v) * 9), -40, 40);
    if (p + 1 < n) noise[p + 1] = clampi(Math.round(u * Math.sin(v) * 9), -40, 40);
  }
}

// Landmarks used by both the phantom and the 3D labels
export const LANDMARKS = {
  hilum: [148, 120, 150],
  pvMain: [163, 126, 130],
  rhv: [86, 137, 185],
  mhv: [125, 86, 171],
  lhv: [193, 88, 190],
  ivc: [156, 150, 60],
  aorta: [190, 152, 40],
};

/** Build the lesion-free anatomy. Takes a few hundred milliseconds. */
export function buildBase(seed = 7) {
  const n = NX * NY * NZ;
  const labels = new Uint8Array(n), mask = new Uint8Array(n), noise = new Int8Array(n);
  const rng = mulberry32(seed);

  paintBodyWall(labels);

  // 2. Paraspinal and psoas muscles
  paintParaspinal(labels);
  for (const s of [-1, 1]) {
    paint(labels, [CX + s * 30 - 18, CX + s * 30 + 18, CY + 30, CY + 70, 0, 150], allow(L.FAT), (x, y, z) => {
      const sc = Math.min(1, Math.max(0.35, (150 - z) / 60));
      const dx = (x - (CX + s * 30)) / (15 * sc), dy = (y - (CY + 50)) / (17 * sc);
      return dx * dx + dy * dy < 1 ? L.MUSCLE : -1;
    });
  }

  paintSpine(labels);

  // 4. Kidneys with sinus fat and collecting system
  const wobK = makeWobble(rng, 0.06);
  for (const kc of [[114, 178, 95], [240, 178, 105]]) {
    const s = Math.sign(kc[0] - CX);
    ellipsoid(labels, kc, [24, 22, 50], L.KIDNEY, allow(L.FAT), wobK, 0.05);
    ellipsoid(labels, [kc[0] - s * 10, kc[1] - 5, kc[2]], [12, 10, 28], L.SINUS, allow(L.KIDNEY));
    ellipsoid(labels, [kc[0] - s * 13, kc[1] - 6, kc[2]], [6, 5, 14], L.PELVIS, allow(L.SINUS));
  }
  for (let p = 0; p < n; p++) { const l = labels[p]; if (l === L.KIDNEY || l === L.SINUS || l === L.PELVIS) mask[p] |= MASK_KIDNEY; }

  // 5. Liver: right lobe plus left lobe, gently irregular
  const wobL1 = makeWobble(rng, 0.035), wobL2 = makeWobble(rng, 0.09);
  const c1 = [104, 120, 158], r1 = [82, 88, 72], c2 = [184, 76, 168], r2 = [62, 32, 38];
  paint(labels, [10, 260, 20, 220, 70, 245], allow(L.FAT), (x, y, z) => {
    const lim = 1 + 0.09 * wobL1(x, y, z) + 0.035 * wobL2(x, y, z), l2 = lim * lim;
    let dx = (x - c1[0]) / r1[0], dy = (y - c1[1]) / r1[1], dz = (z - c1[2]) / r1[2];
    if (dx * dx + dy * dy + dz * dz < l2) return L.LIVER;
    dx = (x - c2[0]) / r2[0]; dy = (y - c2[1]) / r2[1]; dz = (z - c2[2]) / r2[2];
    return dx * dx + dy * dy + dz * dz < l2 ? L.LIVER : -1;
  });
  for (let p = 0; p < n; p++) if (labels[p] === L.LIVER) mask[p] |= MASK_LIVER;

  // 6. Spleen, stomach, gallbladder, pancreas
  const wobS = makeWobble(rng, 0.05);
  ellipsoid(labels, [284, 166, 172], [30, 52, 48], L.SPLEEN, allow(L.FAT), wobS, 0.07);
  ellipsoid(labels, [231, 98, 178], [42, 30, 34], L.STOMACH, allow(L.FAT), wobS, 0.08);
  ellipsoid(labels, [231, 84, 192], [24, 11, 14], L.STGAS, allow(L.STOMACH));
  ellipsoid(labels, [136, 76, 118], [14, 13, 24], L.GB, allow(L.FAT, L.LIVER));
  vessel(labels, [[148, 130, 112], [181, 122, 120], [216, 132, 132], [258, 150, 150]], [13, 11, 10, 9], L.PANC, allow(L.FAT));

  // 7. Vessels
  const liverOrFat = allow(L.FAT, L.LIVER);
  vessel(labels, [[156, 150, 0], [156, 150, 150], [158, 142, 215], [160, 138, 250]], [11, 11, 11, 11], L.IVC, liverOrFat);
  vessel(labels, [[190, 152, 0], [190, 152, 250]], [11, 11], L.AORTA, allow(L.FAT));
  vessel(labels, [[190, 141, 138], [182, 120, 140]], [3.5, 3.5], L.AORTA, allow(L.FAT)); // coeliac stub
  vessel(labels, [[190, 141, 124], [186, 118, 95]], [3.5, 3.2], L.AORTA, allow(L.FAT)); // SMA stub
  vessel(labels, [[182, 150, 100], [126, 176, 96]], [3.2, 3], L.AORTA, allow(L.FAT)); // right renal artery
  vessel(labels, [[198, 150, 104], [228, 176, 105]], [3.2, 3], L.AORTA, allow(L.FAT)); // left renal artery
  vessel(labels, [[148, 150, 97], [128, 172, 97]], [4.5, 4.5], L.IVC, allow(L.FAT)); // right renal vein
  vessel(labels, [[165, 148, 104], [190, 136, 104], [228, 170, 106]], [4.5, 4.5, 4.5], L.IVC, allow(L.FAT)); // left renal vein

  const pvAllow = allow(L.FAT, L.LIVER, L.PANC);
  const Cf = [178, 132, 110], Hh = LANDMARKS.hilum, Rp = [106, 120, 165];
  vessel(labels, [Cf, Hh], [7.5, 7], L.PV, pvAllow); // main portal vein
  vessel(labels, [Cf, [181, 123, 40]], [5.5, 5], L.PV, pvAllow); // SMV
  vessel(labels, [Cf, [216, 142, 132], [266, 158, 155]], [4.8, 4.5, 4.2], L.PV, pvAllow); // splenic vein
  vessel(labels, [Hh, Rp], [6.5, 6], L.PV, pvAllow); // right portal vein
  vessel(labels, [Rp, [76, 88, 190], [81, 98, 212]], [4.8, 4.2, 3.5], L.PV, pvAllow); // right anterior, S8
  vessel(labels, [[91, 104, 178], [81, 73, 140]], [3.8, 3.5], L.PV, pvAllow); // S5
  vessel(labels, [Rp, [64, 153, 150], [58, 138, 115]], [4.8, 4.2, 3.5], L.PV, pvAllow); // right posterior, S6
  vessel(labels, [[64, 153, 150], [52, 150, 185]], [3.8, 3.5], L.PV, pvAllow); // S7
  vessel(labels, [Hh, [164, 83, 165], [201, 70, 172]], [5.8, 5, 4], L.PV, pvAllow); // left portal vein, umbilical portion
  vessel(labels, [[201, 70, 172], [225, 85, 185]], [3.8, 3.5], L.PV, pvAllow); // S2
  vessel(labels, [[201, 70, 172], [228, 72, 152]], [3.8, 3.5], L.PV, pvAllow); // S3
  vessel(labels, [[180, 76, 168], [165, 60, 150]], [3.8, 3.5], L.PV, pvAllow); // S4

  const V = [158, 140, 208];
  vessel(labels, [[56, 133, 170], [116, 140, 200], V], [4, 5, 5.5], L.HV, liverOrFat); // right hepatic vein
  vessel(labels, [[114, 68, 150], [136, 103, 192], V], [4, 4.8, 5.2], L.HV, liverOrFat); // middle hepatic vein
  vessel(labels, [[211, 76, 178], [174, 100, 202], V], [4, 4.6, 5], L.HV, liverOrFat); // left hepatic vein

  // 8. Heart
  ellipsoid(labels, [198, 98, 258], [56, 46, 42], L.HEART, allow(L.FAT));

  // 9. Bowel: colon and small-bowel loops in the lower abdomen
  const fatOnly = allow(L.FAT);
  vessel(labels, [[66, 118, 0], [66, 116, 86]], [19, 17], L.BOWEL, fatOnly);
  vessel(labels, [[66, 112, 4], [66, 110, 78]], [9, 8], L.GAS, allow(L.BOWEL));
  vessel(labels, [[291, 128, 0], [293, 124, 118]], [15, 14], L.BOWEL, fatOnly);
  for (let b = 0; b < 30; b++) {
    const c = [CX + (rng() * 2 - 1) * 92, CY - 75 + rng() * 90, 8 + rng() * 92];
    const r = [13 + rng() * 8, 12 + rng() * 6, 13 + rng() * 9];
    ellipsoid(labels, c, r, L.BOWEL, fatOnly);
    if (rng() < 0.35) ellipsoid(labels, [c[0], c[1] - r[1] * 0.3, c[2]], [r[0] * 0.5, r[1] * 0.4, r[2] * 0.5], L.GAS, allow(L.BOWEL));
  }

  // 10. Lungs above the diaphragm
  for (let k = Math.floor(170 / VOX); k < NZ; k++) {
    const z = (k + 0.5) * VOX;
    for (let j = 0; j < NY; j++) {
      const y = (j + 0.5) * VOX, gy = Math.exp(-((y - CY) * (y - CY)) / 9800);
      for (let i = 0; i < NX; i++) {
        const p = i + NX * (j + NY * k);
        if (labels[p] !== L.FAT) continue;
        const x = (i + 0.5) * VOX;
        if (Math.abs(x - CX) < 30 && y > CY - 70) continue; // mediastinum
        const xr = x - (CX - 72), xl = x - (CX + 75);
        const zd = 180 + (50 * Math.exp(-(xr * xr) / 7200) + 42 * Math.exp(-(xl * xl) / 7200)) * gy;
        if (z > zd) labels[p] = L.LUNG;
      }
    }
  }

  paintRibs(labels, false);

  makeNoise(rng, noise);
  return { labels, mask, noise, baseHU: BASE_HU };
}

const FIB = (() => {
  const out = [];
  for (let i = 0; i < 9; i++) {
    const zc = 1 - (2 * (i + 0.5)) / 9, rr = Math.sqrt(1 - zc * zc), th = i * 2.39996;
    out.push([rr * Math.cos(th) * 0.78, rr * Math.sin(th) * 0.78, zc * 0.78]);
  }
  return out;
})();

function paintLesion(labels, les, allowLut, rng) {
  const c = les.c, r = les.r, amp = les.amp ?? 0.08;
  const wob = makeWobble(rng, 2.4 / r), wob2 = makeWobble(rng, 3.3 / r);
  const pad = r * (1 + amp) + VOX;
  const bb = [c[0] - pad, c[0] + pad, c[1] - pad, c[1] + pad, c[2] - pad, c[2] + pad];
  const th = les.th ?? 0.7;
  const n = paint(labels, bb, allowLut, (x, y, z) => {
    const dx = (x - c[0]) / r, dy = (y - c[1]) / r, dz = (z - c[2]) / r;
    const lim = 1 + amp * wob(x, y, z);
    const t = Math.sqrt(dx * dx + dy * dy + dz * dz) / lim;
    if (t >= 1) return -1;
    switch (les.pattern) {
      case 'shell': return t > th ? L.LES_B : L.LES_A;
      case 'necrosis': return t < 0.5 + 0.22 * wob2(x, y, z) ? L.LES_A : L.LES_B;
      case 'hemangioma': {
        const ux = dx / lim, uy = dy / lim, uz = dz / lim;
        for (const f of FIB) {
          const ex = ux - f[0], ey = uy - f[1], ez = uz - f[2];
          if (ex * ex + ey * ey + ez * ez < 0.085) return L.LES_B;
        }
        return t < 0.5 ? L.LES_A : L.LES_C;
      }
      default: return L.LES_A;
    }
  });
  return { ...les, voxels: n, bbox: bb };
}

/** Copy the base anatomy and add the lesions of one case. */
export function buildCase(base, def, seed = 101) {
  const labels = base.labels.slice();
  const rng = mulberry32(seed + def.id * 17);
  const allowLut = allow(...(def.overwrite || [L.LIVER]));
  const lesions = def.lesions.map((les) => paintLesion(labels, les, allowLut, rng));
  return { labels, mask: base.mask, noise: base.noise, lesions };
}

/** HU lookup table for a case: Int16Array indexed by label * 4 + phase. */
export function huTable(def, baseHU = BASE_HU) {
  const t = new Int16Array(NLABEL * 4);
  for (let l = 0; l < NLABEL; l++) {
    const src = (def && def.hu && def.hu[l]) || baseHU[l] || [0, 0, 0, 0];
    for (let p = 0; p < 4; p++) t[l * 4 + p] = src[p];
  }
  return t;
}

export const isLesion = (l) => l >= L.LES_A && l <= L.LES_C;
