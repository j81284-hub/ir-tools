// Guided tour of the controls. Each step is finished by doing the thing it describes; the step watches for the change.
// The same steps serve the page and the headset; the text and the checks differ where the gestures differ.

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const quatAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const resized = (r) => r > 1.18 || r < 0.85;

// tab: phone tab that holds the control; dom: elements to highlight on the page; xr: console button keys to highlight in the headset
export const STEPS = [
  { id: 'turn', dom: [], xr: [], check: (s, b) => (s.mr ? dist3(s.hp, b.hp) > 0.08 || quatAngle(s.hq, b.hq) > 0.35 : Math.abs(angDiff(s.az, b.az)) > 0.5 || Math.abs(s.pol - b.pol) > 0.3) },
  { id: 'size', dom: [], xr: ['size:'], check: (s, b) => (s.mr ? resized(s.hs / b.hs) : resized(s.dist / b.dist)) },
  { id: 'mode', dom: ['#modeSeg'], xr: ['mode:'], check: (s, b) => s.mode !== b.mode },
  { id: 'slice', tab: 'ct', dom: ['#ctWrap', '#sliceRange'], xr: ['slice:'], check: (s, b) => s.plane === b.plane && Math.abs(s.slice - b.slice) >= 8 },
  { id: 'plane', tab: 'ct', dom: ['#planeSeg'], xr: ['plane:'], check: (s, b) => s.plane !== b.plane },
  { id: 'phase', tab: 'ct', dom: ['#phaseSeg'], xr: ['phase:'], check: (s, b) => s.phase !== b.phase },
  { id: 'cut', tab: 'display', dom: ['label[for="opt_clip"]'], xr: ['opt:clip'], check: (s, b) => s.clip !== b.clip },
  { id: 'case', dom: ['#nextCase', '#prevCase'], xr: ['case:'], check: (s, b) => s.caseIdx !== b.caseIdx },
];

/**
 * snapshot() returns { mr, az, pol, dist, hp, hq, hs, mode, slice, plane, phase, clip, caseIdx }.
 * onChange(kind) is called with 'step', 'done', 'finished' or 'stop'.
 */
export function createGuide({ snapshot, onChange, holdMs = 900, closeMs = 7000 }) {
  const g = { active: false, index: 0, base: null, doneAt: 0, finished: false, finishedAt: 0 };
  const begin = (i) => { g.index = i; g.base = snapshot(); g.doneAt = 0; onChange('step'); };
  const next = (now) => {
    if (g.index + 1 >= STEPS.length) { g.finished = true; g.finishedAt = now; g.doneAt = 0; onChange('finished'); }
    else begin(g.index + 1);
  };
  return {
    state: g, steps: STEPS,
    step: () => STEPS[g.index],
    start() { g.active = true; g.finished = false; begin(0); },
    stop() { if (!g.active) return; g.active = false; g.finished = false; onChange('stop'); },
    skip(now = 0) { if (g.active && !g.finished) next(now); },
    /** Take a fresh baseline, for example when the viewer moves between the page and the headset. */
    rebase() { if (g.active && !g.finished && !g.doneAt) g.base = snapshot(); },
    tick(now) {
      if (!g.active) return;
      if (g.finished) { if (now - g.finishedAt >= closeMs) this.stop(); return; }
      if (g.doneAt) { if (now - g.doneAt >= holdMs) next(now); return; }
      if (STEPS[g.index].check(snapshot(), g.base)) { g.doneAt = now; onChange('done'); }
    },
  };
}
