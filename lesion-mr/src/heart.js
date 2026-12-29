// Synthetic chest CT phantom with a normal heart: four chambers, great vessels, coronary arteries.
// Built from simple shapes, like the abdomen phantom. No patient data is involved.
import {
  VOX, NX, NY, NZ, W, D, H, NLABEL, BASE_HU, mulberry32, paint, ellipsoid, vessel, allow,
  paintBodyWall, paintParaspinal, paintSpine, paintRibs, makeNoise,
} from './phantom.js';

const CX = W / 2, CY = D / 2;

// Labels of the chest phantom. Numbers shared with the abdomen keep the same tissue; 20-22 stay reserved for lesions.
export const C = {
  AIR: 0, SUBQ: 1, MUSCLE: 2, FAT: 3, MYO: 4, STOMACH: 5, SPLEEN: 6, LVB: 7, LIVER: 8, RVB: 9, LUNG: 10, LAB: 11, RAB: 12,
  PA: 13, VEIN: 14, AO: 15, CORT: 16, CANC: 17, CANAL: 18, PVN: 19, AIRWAY: 23, COR: 24, DISC: 26, STGAS: 27,
};

// [non-contrast, arterial (timed for the coronaries), venous, delayed]
export const CHEST_HU = {
  ...BASE_HU,
  [C.MYO]: [45, 96, 112, 96],
  [C.LVB]: [40, 380, 190, 140],
  [C.LAB]: [40, 370, 188, 140],
  [C.PVN]: [40, 360, 186, 138],
  [C.AO]: [40, 385, 190, 140],
  [C.COR]: [40, 370, 186, 138],
  [C.RVB]: [40, 118, 182, 136],
  [C.RAB]: [40, 112, 180, 136],
  [C.PA]: [40, 122, 184, 136],
  [C.VEIN]: [40, 92, 172, 134],
  [C.AIRWAY]: [-960, -960, -960, -960],
};

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };

// Prolate spheroid with a tilted long axis; cutMin trims it at the base (distance along the axis from the centre).
function spheroid(labels, c, a, ra, rb, label, allowLut, cutMin = -Infinity) {
  const R = Math.max(ra, rb) + VOX;
  return paint(labels, [c[0] - R, c[0] + R, c[1] - R, c[1] + R, c[2] - R, c[2] + R], allowLut, (x, y, z) => {
    const dx = x - c[0], dy = y - c[1], dz = z - c[2];
    const t = dx * a[0] + dy * a[1] + dz * a[2];
    if (t < cutMin) return -1;
    return (t * t) / (ra * ra) + (dx * dx + dy * dy + dz * dz - t * t) / (rb * rb) < 1 ? label : -1;
  });
}

// Geometry (mm). The long axes point from the base toward the apex: left, anterior, inferior.
const LV = { c: [206, 112, 112], a: norm([0.62, -0.45, -0.64]), ra: 44, rb: 25, wall: 10 };
const RV = { c: [170, 80, 108], a: norm([0.55, -0.25, -0.8]), ra: 44, rb: 26, wall: 4 };
const RA = { c: [138, 110, 124], r: [22, 26, 30] };
const LA = { c: [182, 142, 150], r: [34, 18, 24] };

export const CHEST_LANDMARKS = {
  lv: [214, 104, 104], rv: [168, 76, 110], ra: RA.c, la: LA.c,
  aorta: [168, 112, 182], pa: [199, 95, 172], svc: [139, 111, 212], ivc: [143, 122, 70],
  focus: [186, 108, 122],
};

const diaphragm = (x, y) => {
  const gy = Math.exp(-((y - CY) * (y - CY)) / 9800), xr = x - (CX - 72), xl = x - (CX + 78);
  return 18 + (52 * Math.exp(-(xr * xr) / 7200) + 40 * Math.exp(-(xl * xl) / 7200)) * gy;
};

/** Build the chest phantom. Returns the same shape of object as the abdomen base, plus heart landmarks and statistics. */
export function buildChest(seed = 11) {
  const n = NX * NY * NZ;
  const labels = new Uint8Array(n), mask = new Uint8Array(n), noise = new Int8Array(n);
  const rng = mulberry32(seed);
  const at = (x, y, z) => {
    const i = Math.floor(x / VOX), j = Math.floor(y / VOX), k = Math.floor(z / VOX);
    return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? 0 : labels[i + NX * (j + NY * k)];
  };

  paintBodyWall(labels);
  paintParaspinal(labels);
  paintSpine(labels);

  // Sternum
  paint(labels, [CX - 20, CX + 20, 20, 40, 56, 216], allow(C.MUSCLE, C.SUBQ, C.FAT), (x, y, z) => {
    const dx = Math.abs(x - CX), w = z > 182 ? 17 : 12;
    if (dx > w || y < 24 || y > 36) return -1;
    return dx > w - 2.5 || y < 26.5 || y > 33.5 ? C.CORT : C.CANC;
  });

  // Upper abdomen under the diaphragm: liver, stomach, spleen
  const below = (label, c, r) => paint(labels, [c[0] - r[0], c[0] + r[0], c[1] - r[1], c[1] + r[1], 0, 80], allow(C.FAT), (x, y, z) => {
    if (z > diaphragm(x, y) - 3) return -1;
    const dx = (x - c[0]) / r[0], dy = (y - c[1]) / r[1], dz = (z - c[2]) / r[2];
    return dx * dx + dy * dy + dz * dz < 1 ? label : -1;
  });
  below(C.LIVER, [112, 120, -12], [96, 96, 90]);
  below(C.STOMACH, [236, 100, -4], [40, 34, 60]);
  below(C.SPLEEN, [286, 172, -6], [32, 48, 62]);
  ellipsoid(labels, [236, 92, 40], [22, 14, 10], C.STGAS, allow(C.STOMACH));

  // Lungs: everything above the diaphragm outside a thin mediastinum
  for (let k = 0; k < NZ; k++) {
    const z = (k + 0.5) * VOX;
    for (let j = 0; j < NY; j++) {
      const y = (j + 0.5) * VOX;
      for (let i = 0; i < NX; i++) {
        const p = i + NX * (j + NY * k);
        if (labels[p] !== C.FAT) continue;
        const x = (i + 0.5) * VOX;
        if (Math.abs(x - CX) >= 14 && z > diaphragm(x, y)) labels[p] = C.LUNG;
      }
    }
  }

  // Heart. Later shapes overwrite earlier ones only where their allow list says so.
  const soft = allow(C.FAT, C.LUNG);
  ellipsoid(labels, RA.c, RA.r, C.RAB, soft);
  ellipsoid(labels, [146, 84, 150], [12, 10, 10], C.RAB, soft); // right atrial appendage
  ellipsoid(labels, LA.c, LA.r, C.LAB, soft);
  ellipsoid(labels, [222, 118, 152], [12, 9, 9], C.LAB, soft); // left atrial appendage
  spheroid(labels, RV.c, RV.a, RV.ra + RV.wall, RV.rb + RV.wall, C.MYO, allow(C.FAT, C.LUNG, C.RAB));
  spheroid(labels, RV.c, RV.a, RV.ra, RV.rb, C.RVB, allow(C.MYO));
  vessel(labels, [[182, 76, 128], [192, 82, 150]], [13, 13], C.RVB, allow(C.FAT, C.LUNG, C.MYO)); // outflow tract
  spheroid(labels, LV.c, LV.a, LV.ra + LV.wall, LV.rb + LV.wall, C.MYO, allow(C.FAT, C.LUNG, C.RVB, C.RAB, C.LAB, C.MYO), -34);
  spheroid(labels, LV.c, LV.a, LV.ra, LV.rb, C.LVB, allow(C.MYO), -30);

  // Great vessels
  vessel(labels, [[184, 120, 134], [172, 112, 160], [166, 112, 190], [172, 114, 210], [186, 126, 222], [202, 150, 218], [206, 166, 200], [206, 168, 0]],
    [15, 15, 15, 15, 14, 13, 12, 12], C.AO, allow(C.FAT, C.LUNG, C.MYO, C.LAB, C.RAB, C.LIVER, C.STOMACH));
  vessel(labels, [[176, 118, 230], [160, 116, 250]], [6, 6], C.AO, soft); // brachiocephalic trunk
  vessel(labels, [[188, 128, 232], [190, 126, 250]], [4.5, 4.5], C.AO, soft); // left common carotid
  vessel(labels, [[198, 144, 230], [208, 146, 250]], [5, 5], C.AO, soft); // left subclavian
  vessel(labels, [[192, 82, 150], [200, 98, 176], [200, 118, 184]], [13, 13, 12], C.PA, soft); // pulmonary trunk
  vessel(labels, [[200, 118, 184], [186, 138, 180], [150, 140, 176], [116, 142, 172]], [10, 9, 9, 8], C.PA, soft); // right pulmonary artery
  vessel(labels, [[200, 118, 184], [224, 140, 188], [244, 150, 180]], [10, 9, 8], C.PA, soft); // left pulmonary artery
  vessel(labels, [[140, 112, 250], [138, 110, 158]], [10, 10], C.VEIN, soft); // superior vena cava
  vessel(labels, [[146, 128, 0], [142, 120, 98]], [12, 12], C.VEIN, allow(C.FAT, C.LUNG, C.LIVER)); // inferior vena cava
  for (const pts of [[[112, 136, 170], [152, 142, 158]], [[110, 154, 138], [152, 146, 144]], [[250, 134, 168], [212, 140, 158]], [[250, 156, 140], [212, 148, 144]]])
    vessel(labels, pts, [6, 7], C.PVN, soft); // four pulmonary veins

  // Trachea and main bronchi
  vessel(labels, [[166, 148, 250], [166, 148, 196]], [9, 9], C.AIRWAY, soft);
  vessel(labels, [[166, 148, 196], [138, 156, 182]], [6.5, 6], C.AIRWAY, soft);
  vessel(labels, [[166, 148, 196], [204, 152, 178]], [6.5, 6], C.AIRWAY, soft);

  // Epicardial fat: a 6 mm layer of fat between the heart and the lungs
  const heartLut = allow(C.MYO, C.LVB, C.RVB, C.RAB, C.LAB);
  let front = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (heartLut[labels[p]]) front[p] = 1;
  const step = [1, NX, NX * NY];
  for (let it = 0; it < 3; it++) {
    const next = front.slice();
    for (let p = step[2]; p < n - step[2]; p++) {
      if (front[p]) continue;
      if (front[p - 1] || front[p + 1] || front[p - NX] || front[p + NX] || front[p - step[2]] || front[p + step[2]]) {
        next[p] = 1;
        if (labels[p] === C.LUNG) labels[p] = C.FAT;
      }
    }
    front = next;
  }

  // Coronary arteries: rough waypoints are snapped onto the outer surface of the heart, then drawn in the fat layer.
  // They are drawn thicker than in life so they stay visible at this voxel size.
  const core = [186, 104, 116], surface = allow(C.MYO, C.LVB, C.RVB, C.RAB, C.LAB, C.AO);
  const snap = (g) => {
    const d = norm([g[0] - core[0], g[1] - core[1], g[2] - core[2]]);
    let last = 0;
    for (let r = 0; r < 130; r++) if (surface[at(core[0] + d[0] * r, core[1] + d[1] * r, core[2] + d[2] * r)]) last = r;
    return [core[0] + d[0] * (last + 3.5), core[1] + d[1] * (last + 3.5), core[2] + d[2] * (last + 3.5)];
  };
  const route = (guesses) => {
    let pts = [];
    for (let s = 0; s < guesses.length - 1; s++) {
      const a = guesses[s], b = guesses[s + 1], steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 6));
      for (let q = 0; q < steps; q++) pts.push(snap([a[0] + ((b[0] - a[0]) * q) / steps, a[1] + ((b[1] - a[1]) * q) / steps, a[2] + ((b[2] - a[2]) * q) / steps]));
    }
    pts.push(snap(guesses[guesses.length - 1]));
    for (let pass = 0; pass < 2; pass++) pts = pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : [0, 1, 2].map((c) => (pts[i - 1][c] + 2 * p[c] + pts[i + 1][c]) / 4)));
    return pts;
  };
  const corAllow = allow(C.FAT, C.LUNG);
  const draw = (pts, r0, r1) => vessel(labels, pts, pts.map((_, i) => r0 + ((r1 - r0) * i) / (pts.length - 1)), C.COR, corAllow);
  const lad = route([[188, 110, 146], [202, 96, 144], [208, 84, 128], [216, 80, 110], [228, 82, 94], [238, 88, 82]]);
  const lcx = route([[192, 112, 147], [214, 116, 146], [232, 128, 138], [238, 146, 124], [226, 156, 106]]);
  const rca = route([[170, 100, 146], [154, 88, 138], [142, 86, 118], [144, 96, 96], [158, 112, 80], [184, 120, 74], [208, 112, 72]]);
  const diag = route([[210, 84, 124], [230, 92, 112], [242, 102, 98]]);
  draw(lad, 3.4, 2.7); draw(lcx, 3.3, 2.7); draw(rca, 3.4, 2.7); draw(diag, 2.9, 2.6);

  paintRibs(labels, true);
  makeNoise(rng, noise);

  // Statistics measured on the finished volume
  const count = new Uint32Array(NLABEL);
  let heartMin = NX, heartMax = 0, lungMin = NX, lungMax = 0;
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const l = labels[i + NX * (j + NY * k)];
    count[l]++;
    if (heartLut[l]) { if (i < heartMin) heartMin = i; if (i > heartMax) heartMax = i; }
    else if (l === C.LUNG) { if (i < lungMin) lungMin = i; if (i > lungMax) lungMax = i; }
  }
  const ml = (l) => (count[l] * VOX * VOX * VOX) / 1000;
  let aoArea = 0;
  const kAo = Math.round(178 / VOX);
  for (let j = 0; j < Math.round(134 / VOX); j++) for (let i = 0; i < NX; i++) if (labels[i + NX * (j + NY * kAo)] === C.AO) aoArea += VOX * VOX;
  const stats = {
    lv: ml(C.LVB), rv: ml(C.RVB), la: ml(C.LAB), ra: ml(C.RAB), myo: ml(C.MYO),
    aorta: 2 * Math.sqrt(aoArea / Math.PI),
    ctr: ((heartMax - heartMin + 1) * VOX) / ((lungMax - lungMin + 1) * VOX),
    coronaryVoxels: count[C.COR],
  };
  const mid = (pts) => pts[Math.floor(pts.length / 2)];
  const landmarks = { ...CHEST_LANDMARKS, lad: mid(lad), lcx: mid(lcx), rca: rca[Math.floor(rca.length * 0.3)] };
  return { labels, mask, noise, baseHU: CHEST_HU, landmarks, stats };
}
