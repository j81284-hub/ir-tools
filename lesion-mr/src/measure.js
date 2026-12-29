// Measurements on reconstructed surfaces. Positions are flat arrays of mm coordinates.

/** Longest distance between two surface points. Returns { d, a, b }. */
export function maxDiameter(positions, maxPoints = 1500) {
  const n = positions.length / 3, step = Math.max(1, Math.ceil(n / maxPoints));
  let best = 0, bi = 0, bj = 0;
  for (let i = 0; i < n; i += step) {
    const ax = positions[i * 3], ay = positions[i * 3 + 1], az = positions[i * 3 + 2];
    for (let j = i + step; j < n; j += step) {
      const dx = positions[j * 3] - ax, dy = positions[j * 3 + 1] - ay, dz = positions[j * 3 + 2] - az;
      const d = dx * dx + dy * dy + dz * dz;
      if (d > best) { best = d; bi = i; bj = j; }
    }
  }
  const pt = (i) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  return { d: Math.sqrt(best), a: pt(bi), b: pt(bj) };
}

/** Shortest distance between two surfaces. Returns { d, a, b }. */
export function minDistance(pa, pb, maxA = 1200, maxB = 6000) {
  const na = pa.length / 3, nb = pb.length / 3;
  const sa = Math.max(1, Math.ceil(na / maxA)), sb = Math.max(1, Math.ceil(nb / maxB));
  let best = Infinity, bi = 0, bj = 0;
  for (let i = 0; i < na; i += sa) {
    const ax = pa[i * 3], ay = pa[i * 3 + 1], az = pa[i * 3 + 2];
    for (let j = 0; j < nb; j += sb) {
      const dx = pb[j * 3] - ax, dy = pb[j * 3 + 1] - ay, dz = pb[j * 3 + 2] - az;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; bi = i; bj = j; }
    }
  }
  return {
    d: Math.sqrt(best),
    a: [pa[bi * 3], pa[bi * 3 + 1], pa[bi * 3 + 2]],
    b: [pb[bj * 3], pb[bj * 3 + 1], pb[bj * 3 + 2]],
  };
}

export const voxelsToMl = (count, voxMm) => (count * voxMm * voxMm * voxMm) / 1000;
