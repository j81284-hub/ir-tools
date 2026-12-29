// Surface reconstruction from a label volume: naive surface nets followed by Taubin smoothing.
import { NX, NY, NZ, VOX } from './phantom.js';

/**
 * Extract the surface of all voxels whose label is selected by `lut`
 * (and, if maskBit is set, whose mask has that bit).
 * bbox is in mm [x0, x1, y0, y1, z0, z1]; sphere = { c: [x, y, z], r } keeps only voxels inside it;
 * stride > 1 samples a coarser grid.
 * Returns { positions: Float32Array (mm, patient coords), indices: Uint32Array }.
 */
export function extractSurface({ labels, mask, lut, maskBit = 0, bbox, sphere, stride = 1, smooth = 6 }) {
  const cl = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  let i0 = 0, i1 = NX - 1, j0 = 0, j1 = NY - 1, k0 = 0, k1 = NZ - 1;
  if (bbox) {
    i0 = cl(Math.floor(bbox[0] / VOX) - 1, 0, NX - 1); i1 = cl(Math.ceil(bbox[1] / VOX) + 1, 0, NX - 1);
    j0 = cl(Math.floor(bbox[2] / VOX) - 1, 0, NY - 1); j1 = cl(Math.ceil(bbox[3] / VOX) + 1, 0, NY - 1);
    k0 = cl(Math.floor(bbox[4] / VOX) - 1, 0, NZ - 1); k1 = cl(Math.ceil(bbox[5] / VOX) + 1, 0, NZ - 1);
  }
  const sx = Math.floor((i1 - i0) / stride) + 1, sy = Math.floor((j1 - j0) / stride) + 1, sz = Math.floor((k1 - k0) / stride) + 1;
  // Field padded by one empty sample on every side so surfaces close at the volume edge
  const fx = sx + 2, fy = sy + 2, fz = sz + 2;
  const f = new Uint8Array(fx * fy * fz);
  for (let c = 0; c < sz; c++) {
    const k = k0 + c * stride;
    for (let b = 0; b < sy; b++) {
      const j = j0 + b * stride, row = NX * (j + NY * k), frow = 1 + fx * (b + 1 + fy * (c + 1));
      for (let a = 0; a < sx; a++) {
        const p = row + i0 + a * stride;
        if (!lut[labels[p]] || (maskBit && !(mask[p] & maskBit))) continue;
        if (sphere) {
          const dx = (i0 + a * stride + 0.5) * VOX - sphere.c[0], dy = (j + 0.5) * VOX - sphere.c[1], dz = (k + 0.5) * VOX - sphere.c[2];
          if (dx * dx + dy * dy + dz * dz > sphere.r * sphere.r) continue;
        }
        f[frow + a] = 1;
      }
    }
  }

  const cell = new Int32Array(fx * fy * fz).fill(-1);
  const pos = [];
  const idx = [];
  const sxy = fx * fy;
  const corner = [0, 1, fx, fx + 1, sxy, sxy + 1, sxy + fx, sxy + fx + 1];
  // Cube edges as pairs of corner numbers (corner number bits: x=1, y=2, z=4)
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < fz - 1; z++) {
    for (let y = 0; y < fy - 1; y++) {
      for (let x = 0; x < fx - 1; x++) {
        const o = x + fx * y + sxy * z;
        let m = 0;
        for (let g = 0; g < 8; g++) if (f[o + corner[g]]) m |= 1 << g;
        if (m === 0 || m === 255) continue;
        let ax = 0, ay = 0, az = 0, cnt = 0;
        for (let e = 0; e < 12; e++) {
          const a = E[e][0], b = E[e][1];
          if (((m >> a) & 1) === ((m >> b) & 1)) continue;
          ax += ((a & 1) + (b & 1)) * 0.5; ay += (((a >> 1) & 1) + ((b >> 1) & 1)) * 0.5; az += (((a >> 2) & 1) + ((b >> 2) & 1)) * 0.5;
          cnt++;
        }
        cell[o] = pos.length / 3;
        pos.push(x + ax / cnt, y + ay / cnt, z + az / cnt);
      }
    }
  }
  const step = [1, fx, sxy];
  for (let z = 0; z < fz - 1; z++) {
    for (let y = 0; y < fy - 1; y++) {
      for (let x = 0; x < fx - 1; x++) {
        const o = x + fx * y + sxy * z;
        if (cell[o] < 0) continue;
        const xyz = [x, y, z], v0 = f[o];
        for (let a = 0; a < 3; a++) {
          if (v0 === f[o + step[a]]) continue;
          const u = (a + 1) % 3, v = (a + 2) % 3;
          if (xyz[u] === 0 || xyz[v] === 0) continue;
          const du = step[u], dv = step[v];
          const q0 = cell[o], q1 = cell[o - du], q2 = cell[o - du - dv], q3 = cell[o - dv];
          if (v0) idx.push(q0, q1, q2, q0, q2, q3);
          else idx.push(q0, q3, q2, q0, q2, q1);
        }
      }
    }
  }

  const positions = new Float32Array(pos.length);
  for (let p = 0; p < pos.length; p += 3) {
    positions[p] = ((pos[p] - 1) * stride + i0 + 0.5) * VOX;
    positions[p + 1] = ((pos[p + 1] - 1) * stride + j0 + 0.5) * VOX;
    positions[p + 2] = ((pos[p + 2] - 1) * stride + k0 + 0.5) * VOX;
  }
  const indices = new Uint32Array(idx);
  if (smooth > 0) taubin(positions, indices, smooth);
  return { positions, indices };
}

/** Taubin smoothing: removes the voxel staircase without shrinking the shape much. */
export function taubin(positions, indices, iterations = 6, lambda = 0.5, mu = -0.53) {
  const nv = positions.length / 3;
  const deg = new Uint32Array(nv + 1);
  const edges = new Set();
  const addEdge = (a, b) => { const key = a < b ? a * 4294967296 + b : b * 4294967296 + a; if (!edges.has(key)) { edges.add(key); deg[a]++; deg[b]++; } };
  for (let t = 0; t < indices.length; t += 3) { const a = indices[t], b = indices[t + 1], c = indices[t + 2]; addEdge(a, b); addEdge(b, c); addEdge(c, a); }
  const start = new Uint32Array(nv + 1);
  for (let i = 0; i < nv; i++) start[i + 1] = start[i] + deg[i];
  const fill = start.slice(0, nv), nb = new Uint32Array(start[nv]);
  for (const key of edges) { const a = Math.floor(key / 4294967296), b = key % 4294967296; nb[fill[a]++] = b; nb[fill[b]++] = a; }
  const tmp = new Float32Array(positions.length);
  const pass = (w) => {
    for (let i = 0; i < nv; i++) {
      const s = start[i], e = start[i + 1], n = e - s, o = i * 3;
      if (n === 0) { tmp[o] = positions[o]; tmp[o + 1] = positions[o + 1]; tmp[o + 2] = positions[o + 2]; continue; }
      let ax = 0, ay = 0, az = 0;
      for (let q = s; q < e; q++) { const j = nb[q] * 3; ax += positions[j]; ay += positions[j + 1]; az += positions[j + 2]; }
      tmp[o] = positions[o] + w * (ax / n - positions[o]);
      tmp[o + 1] = positions[o + 1] + w * (ay / n - positions[o + 1]);
      tmp[o + 2] = positions[o + 2] + w * (az / n - positions[o + 2]);
    }
    positions.set(tmp);
  };
  for (let it = 0; it < iterations; it++) { pass(lambda); pass(mu); }
}

/** Signed volume of a closed triangle mesh in mm^3 (positive when normals face outward). */
export function meshVolume(positions, indices) {
  let v = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    v += positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  return v / 6;
}
