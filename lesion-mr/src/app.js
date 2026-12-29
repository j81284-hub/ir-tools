// Lesion MR teaching prototype: 3D scene, CT viewer, page interface, guided tour and multi-user wiring.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildBase, buildCase, huTable, L, NLABEL, W, D, H, VOX, MASK_LIVER, MASK_KIDNEY, LANDMARKS, PHASES } from './phantom.js';
import { buildChest, C } from './heart.js';
import { extractSurface } from './surfacenets.js';
import { renderSlice, PLANES } from './slices.js';
import { maxDiameter, minDistance, voxelsToMl } from './measure.js';
import { CASES } from './cases.js';
import { t } from './i18n.js';
import { createGuide } from './guide.js';
import { createNet } from './net.js';
import { setupXR } from './xr.js';

const $ = (id) => document.getElementById(id);
const lut = (...ls) => { const a = new Uint8Array(NLABEL); for (const l of ls) a[l] = 1; return a; };
const nonAir = (() => { const a = new Uint8Array(NLABEL).fill(1); a[L.AIR] = 0; return a; })();
const lesionLut = lut(L.LES_A, L.LES_B, L.LES_C);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } } };

// ---------- anatomical regions: how each phantom is turned into meshes, switches and labels ----------
const REGIONS = {
  abdomen: {
    build: buildBase,
    meshes: [
      { key: 'liver', group: 'liver', color: 0xc26a58, lut: lut(L.LIVER, L.PV, L.HV), maskBit: MASK_LIVER, stride: 2 },
      { key: 'pv', group: 'pv', color: 0x8f7cf2, lut: lut(L.PV), smooth: 4, name: { en: 'portal vein', zh: '門靜脈 (portal vein)' } },
      { key: 'hv', group: 'veins', color: 0x3f8fe6, lut: lut(L.HV), smooth: 4, name: { en: 'hepatic vein', zh: '肝靜脈 (hepatic vein)' } },
      { key: 'ivc', group: 'veins', color: 0x356fd0, lut: lut(L.IVC), smooth: 4, name: { en: 'IVC or renal vein', zh: '下腔靜脈或腎靜脈 (IVC / renal vein)' } },
      { key: 'aorta', group: 'artery', color: 0xe2473f, lut: lut(L.AORTA), smooth: 4, name: { en: 'aorta or its branch', zh: '主動脈或其分支 (aorta)' } },
      { key: 'kidney', group: 'kidney', color: 0xb9694b, lut: lut(L.KIDNEY, L.SINUS, L.PELVIS), maskBit: MASK_KIDNEY },
      { key: 'spleen', group: 'spleen', color: 0x8c5a9c, lut: lut(L.SPLEEN) },
      { key: 'gb', group: 'organs', color: 0x5fae6a, lut: lut(L.GB) },
      { key: 'panc', group: 'organs', color: 0xd9b36a, lut: lut(L.PANC) },
      { key: 'stomach', group: 'organs', color: 0xd79a9a, lut: lut(L.STOMACH, L.STGAS) },
      { key: 'heart', group: 'thorax', color: 0xc65a5a, lut: lut(L.HEART) },
      { key: 'lungs', group: 'thorax', color: 0x9fb4c8, lut: lut(L.LUNG), stride: 2, alpha: 0.4 },
      { key: 'bowel', group: 'bowel', color: 0xcf9d8b, lut: lut(L.BOWEL, L.GAS), stride: 2 },
      { key: 'bone', group: 'bone', color: 0xe9e2d0, lut: lut(L.CORT, L.CANC, L.DISC) },
      { key: 'skin', group: 'skin', color: 0xd9b8a0, lut: nonAir, stride: 3, smooth: 3 },
    ],
    groups: [['lesion', 0xffcf4a], ['liver', 0xc26a58], ['kidney', 0xb9694b], ['pv', 0x8f7cf2], ['veins', 0x3f8fe6], ['artery', 0xe2473f],
      ['spleen', 0x8c5a9c], ['organs', 0x5fae6a], ['thorax', 0xc65a5a], ['bowel', 0xcf9d8b], ['bone', 0xe9e2d0], ['skin', 0xd9b8a0]],
    modes: {
      overview: { lesion: 1, liver: 1, kidney: 1, pv: 1, veins: 1, artery: 1, spleen: 1, organs: 1, thorax: 1, bowel: 1, bone: 1, skin: 0.16, target: 1 },
      organs: { lesion: 1, liver: 1, kidney: 1, pv: 1, veins: 1, artery: 1, spleen: 1, organs: 1, thorax: 0, bowel: 0, bone: 0, skin: 0, target: 0.45 },
      glass: { lesion: 1, liver: 0, kidney: 0, pv: 1, veins: 1, artery: 1, spleen: 0, organs: 0, thorax: 0, bowel: 0, bone: 0, skin: 0, target: 0.36 },
      skeleton: { lesion: 1, liver: 0, kidney: 0, pv: 1, veins: 1, artery: 1, spleen: 0, organs: 0, thorax: 0, bowel: 0, bone: 1, skin: 0.1, target: 0.3 },
    },
    vessels: ['pv', 'hv', 'ivc', 'aorta'],
    marks: [['hilum', 'l_pv', 'pv'], ['rhv', 'l_rhv', 'veins'], ['mhv', 'l_mhv', 'veins'], ['lhv', 'l_lhv', 'veins'], ['ivc', 'l_ivc', 'veins'], ['aorta', 'l_aorta', 'artery']],
    landmarks: () => LANDMARKS,
  },
  chest: {
    build: buildChest,
    meshes: [
      { key: 'myo', group: 'myo', color: 0xb5564b, lut: lut(C.MYO) },
      { key: 'lv', group: 'lheart', color: 0xe2493f, lut: lut(C.LVB) },
      { key: 'la', group: 'lheart', color: 0xf08a78, lut: lut(C.LAB) },
      { key: 'rv', group: 'rheart', color: 0x3f7fe0, lut: lut(C.RVB) },
      { key: 'ra', group: 'rheart', color: 0x74a8f0, lut: lut(C.RAB) },
      { key: 'ao', group: 'aortac', color: 0xd93a32, lut: lut(C.AO), smooth: 4 },
      { key: 'pa', group: 'pa', color: 0x6f6fe8, lut: lut(C.PA), smooth: 4 },
      { key: 'pvn', group: 'pvn', color: 0xf2a08f, lut: lut(C.PVN), smooth: 4 },
      { key: 'vc', group: 'cveins', color: 0x2f5fc0, lut: lut(C.VEIN), smooth: 4 },
      { key: 'cor', group: 'cor', color: 0xffcf4a, lut: lut(C.COR), smooth: 3, emissive: 0x4a3200 },
      { key: 'lungs', group: 'lungs', color: 0x9fb4c8, lut: lut(C.LUNG), stride: 2, alpha: 0.35 },
      { key: 'airway', group: 'lungs', color: 0xdcecf7, lut: lut(C.AIRWAY), smooth: 4, alpha: 0.9 },
      { key: 'bone', group: 'bone', color: 0xe9e2d0, lut: lut(C.CORT, C.CANC, C.DISC) },
      { key: 'skin', group: 'skin', color: 0xd9b8a0, lut: nonAir, stride: 3, smooth: 3 },
    ],
    groups: [['cor', 0xffcf4a], ['myo', 0xb5564b], ['lheart', 0xe2493f], ['rheart', 0x3f7fe0], ['aortac', 0xd93a32], ['pa', 0x6f6fe8],
      ['pvn', 0xf2a08f], ['cveins', 0x2f5fc0], ['lungs', 0x9fb4c8], ['bone', 0xe9e2d0], ['skin', 0xd9b8a0]],
    modes: {
      overview: { cor: 1, myo: 1, lheart: 1, rheart: 1, aortac: 1, pa: 1, pvn: 1, cveins: 1, lungs: 1, bone: 1, skin: 0.16, target: 1 },
      organs: { cor: 1, myo: 1, lheart: 1, rheart: 1, aortac: 1, pa: 1, pvn: 1, cveins: 1, lungs: 0, bone: 0, skin: 0, target: 1 },
      glass: { cor: 1, myo: 0, lheart: 1, rheart: 1, aortac: 1, pa: 1, pvn: 1, cveins: 1, lungs: 0, bone: 0, skin: 0, target: 0.3 },
      skeleton: { cor: 1, myo: 0, lheart: 1, rheart: 1, aortac: 1, pa: 1, pvn: 1, cveins: 1, lungs: 0, bone: 1, skin: 0.1, target: 0.3 },
    },
    marks: [
      ['lv', 'l_lv', 'lheart', { abs: [1, -0.35, 0.5], offset: 74 }], ['rv', 'l_rv', 'rheart', { abs: [-0.25, -1, 0.7], offset: 70 }],
      ['ra', 'l_ra', 'rheart', { abs: [-1, -0.15, 0.4], offset: 62 }], ['la', 'l_la', 'lheart', { abs: [0.9, 0.75, -0.3], offset: 84 }],
      ['aorta', 'l_ao', 'aortac', { abs: [-0.55, 1, 0.3], offset: 66 }], ['pa', 'l_pa', 'pa', { abs: [0.7, 1, 0.5], offset: 66 }],
      ['svc', 'l_svc', 'cveins', { abs: [-1, 0.45, 0.2], offset: 46 }], ['lad', 'l_lad', 'cor', { abs: [0.45, -0.35, 1], offset: 52 }],
      ['rca', 'l_rca', 'cor', { abs: [-0.9, -0.55, 0.7], offset: 50 }], ['lcx', 'l_lcx', 'cor', { abs: [1, 0.25, -0.1], offset: 56 }],
    ],
    landmarks: (base) => base.landmarks,
  },
};
const MODE_IDS = ['overview', 'organs', 'glass', 'skeleton'];
const WINDOWS = { abd: { c: 40, w: 400 }, liver: { c: 80, w: 180 }, bone: { c: 400, w: 1800 }, lung: { c: -600, w: 1500 } };
const PLANE_IDS = ['axial', 'coronal', 'sagittal'];
const OPTS = ['labels', 'slice3d', 'clip', 'outline'];
const TABS = ['ct', 'info', 'display', 'cases', 'net'];
const SERIES_COLORS = ['#f0b54a', '#e9825a', '#c9d36b'];

// ---------- state ----------
const state = {
  lang: 'en', caseIdx: 0, mode: 'glass', vis: {}, plane: 'axial', slice: { axial: 60, coronal: 60, sagittal: 60 },
  phase: 2, win: 'abd', playing: false, labels: true, slice3d: true, clip: false, outline: true, tab: 'ct',
};
const listeners = [];
const emit = (kind) => { for (const fn of listeners) fn(kind); };
const tr = (key) => t(key, state.lang);
const loc = (obj) => obj[state.lang] ?? obj.en;
const regionOf = (idx) => CASES[idx].region || 'abdomen';

// ---------- three.js scene ----------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
renderer.localClippingEnabled = true;
renderer.xr.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3442, 1.25));
const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(0.6, 1.2, 1.6); scene.add(sun);
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.6); fill.position.set(-1.5, 0.3, -1); scene.add(fill);

const stage = new THREE.Group(); scene.add(stage); // local root: the model when alone, and the headset panels
const holder = new THREE.Group(); stage.add(holder); // what gets moved, turned and resized; shared between users
const model = new THREE.Group(); model.scale.setScalar(0.001); holder.add(model); // model space is mm
const anat = new THREE.Group(), lesionGroup = new THREE.Group(), anno = new THREE.Group();
model.add(anat, lesionGroup, anno);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.minDistance = 0.2; controls.maxDistance = 3; controls.enablePan = false;
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
controls.autoRotate = !reduceMotion; controls.autoRotateSpeed = 0.7;
controls.addEventListener('start', () => { controls.autoRotate = false; });

// patient mm -> model space (x: patient left, y: superior, z: anterior)
const P = (x, y, z) => new THREE.Vector3(x - W / 2, z - H / 2, D / 2 - y);
function toGeometry(surf) {
  const src = surf.positions, out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) { out[i] = src[i] - W / 2; out[i + 1] = src[i + 2] - H / 2; out[i + 2] = D / 2 - src[i + 1]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setIndex(new THREE.BufferAttribute(surf.indices, 1));
  g.computeVertexNormals();
  return g;
}

const clipPlane = new THREE.Plane(), clipLocal = new THREE.Plane();
const anatMaterials = [];
function makeMaterial(color, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...extra });
  anatMaterials.push(m);
  return m;
}

function resetView() {
  const fov = (camera.fov * Math.PI) / 180, aspect = camera.aspect || 1;
  const dist = Math.max(0.17 / Math.tan(fov / 2), 0.19 / (Math.tan(fov / 2) * aspect)) * 1.05;
  camera.position.set(0.32, 0.22, 1).normalize().multiplyScalar(dist);
  controls.target.set(0, 0, 0); controls.update();
}
function resize() {
  if (renderer.xr.isPresenting) return;
  const r = $('stage').getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
}

// ---------- regions ----------
const built = {}; // region name -> { base, meshes: { key: { mesh, def, positions } }, group, ready, promise }
function ensureRegion(name, progress) {
  if (built[name]) return built[name].promise;
  const entry = (built[name] = { meshes: {}, group: new THREE.Group(), ready: false });
  entry.group.visible = false; anat.add(entry.group);
  entry.promise = (async () => {
    const R = REGIONS[name];
    await nextFrame();
    entry.base = R.build();
    for (let i = 0; i < R.meshes.length; i++) {
      if (progress) progress(i / R.meshes.length);
      await nextFrame();
      const def = R.meshes[i];
      const surf = extractSurface({ labels: entry.base.labels, mask: entry.base.mask, lut: def.lut, maskBit: def.maskBit, stride: def.stride ?? 1, smooth: def.smooth ?? 6 });
      const mesh = new THREE.Mesh(toGeometry(surf), makeMaterial(def.color, def.emissive ? { emissive: def.emissive, roughness: 0.45 } : {}));
      entry.group.add(mesh);
      entry.meshes[def.key] = { mesh, def, positions: surf.positions };
    }
    entry.ready = true;
    return entry;
  })();
  return entry.promise;
}

// ---------- data of the case on screen ----------
let vol = null, hu = null, caseInfo = null, cur = null; // cur = { name, R, data }
const groupOpacity = {};

function applyVisibility() {
  if (!cur) return;
  const def = CASES[state.caseIdx], mode = cur.R.modes[state.mode];
  for (const k in groupOpacity) delete groupOpacity[k];
  for (const [g] of cur.R.groups) {
    let o = g === def.organ ? mode.target : mode[g];
    const ov = state.vis[g];
    if (ov === true && o === 0) o = g === 'skin' ? 0.16 : g === def.organ ? 0.3 : 1;
    if (ov === false) o = 0;
    groupOpacity[g] = o;
  }
  const setMat = (mesh, o) => {
    mesh.visible = o > 0;
    const m = mesh.material, transparent = o < 0.999;
    if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true; }
    m.opacity = o; m.depthWrite = !transparent;
    mesh.renderOrder = transparent ? 2 : 0;
  };
  for (const k in cur.data.meshes) { const b = cur.data.meshes[k]; setMat(b.mesh, (groupOpacity[b.def.group] ?? 0) * (b.def.alpha ?? 1)); }
  for (const m of lesionGroup.children) setMat(m, groupOpacity.lesion ?? 1);
  if (cur.data.meshes.skin) cur.data.meshes.skin.mesh.renderOrder = 3;
  for (const s of anno.children) {
    const g = s.userData.group;
    s.visible = state.labels && (!g || groupOpacity[g] > 0);
  }
  sliceMesh.visible = sliceFrame.visible = state.slice3d;
}

// ---------- CT slices ----------
const sliceCanvas = {}, sliceCtx = {}, sliceImage = {}, sliceTex = {};
for (const p of PLANE_IDS) {
  const { w, h } = PLANES[p];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  sliceCanvas[p] = c; sliceCtx[p] = c.getContext('2d'); sliceImage[p] = sliceCtx[p].createImageData(w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter;
  sliceTex[p] = tx;
}
const sliceGeo = new THREE.BufferGeometry();
sliceGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
sliceGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
sliceGeo.setIndex([0, 1, 2, 0, 2, 3]);
const sliceMesh = new THREE.Mesh(sliceGeo, new THREE.MeshBasicMaterial({ map: sliceTex.axial, side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.5 }));
const frameGeo = new THREE.BufferGeometry();
frameGeo.setAttribute('position', sliceGeo.attributes.position);
const sliceFrame = new THREE.LineLoop(frameGeo, new THREE.LineBasicMaterial({ color: 0xf0b54a }));
sliceMesh.frustumCulled = sliceFrame.frustumCulled = false;
model.add(sliceMesh, sliceFrame);

const slicePosMm = () => (state.slice[state.plane] + 0.5) * VOX;
function placeSlice() {
  const s = slicePosMm(), a = sliceGeo.attributes.position;
  let pts;
  if (state.plane === 'axial') pts = [P(0, 0, s), P(W, 0, s), P(W, D, s), P(0, D, s)];
  else if (state.plane === 'coronal') pts = [P(0, s, H), P(W, s, H), P(W, s, 0), P(0, s, 0)];
  else pts = [P(s, 0, H), P(s, D, H), P(s, D, 0), P(s, 0, 0)];
  pts.forEach((v, i) => a.setXYZ(i, v.x, v.y, v.z));
  a.needsUpdate = true;
  sliceMesh.material.map = sliceTex[state.plane];
  // Clip plane in model space: keep the inferior, posterior or patient-right side
  if (state.plane === 'axial') clipLocal.set(new THREE.Vector3(0, -1, 0), s - H / 2);
  else if (state.plane === 'coronal') clipLocal.set(new THREE.Vector3(0, 0, -1), D / 2 - s);
  else clipLocal.set(new THREE.Vector3(-1, 0, 0), s - W / 2);
}
function updateSlice() {
  if (!vol) return;
  const p = state.plane;
  renderSlice(vol, hu, state.phase, p, state.slice[p], WINDOWS[state.win], sliceImage[p].data, state.outline);
  sliceCtx[p].putImageData(sliceImage[p], 0, 0);
  sliceTex[p].needsUpdate = true;
  placeSlice();
  drawDomViewer();
  const r = $('sliceRange'); r.max = PLANES[p].n - 1; r.value = state.slice[p];
  emit('slice');
}

const ORIENT = { axial: ['R', 'L', 'A', 'P'], coronal: ['R', 'L', 'S', 'I'], sagittal: ['A', 'P', 'S', 'I'] };
/** Draw the current slice with its overlays into any 2D context (page viewer and MR panel). */
function drawViewer(ctx, cw, ch) {
  const p = state.plane, { w, h, n } = PLANES[p];
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
  const sc = Math.min(cw / w, ch / h), dw = w * sc, dh = h * sc, ox = (cw - dw) / 2, oy = (ch - dh) / 2;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sliceCanvas[p], ox, oy, dw, dh);
  const fs = Math.round(cw / 34);
  ctx.font = `500 ${fs}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
  ctx.lineWidth = Math.max(3, fs / 4); ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineJoin = 'round';
  const put = (text, x, y, color, align, base) => {
    ctx.textAlign = align; ctx.textBaseline = base; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  };
  const ink = 'rgba(223,230,238,.95)', cool = 'rgba(127,178,230,.98)';
  const axis = p === 'axial' ? 'z' : p === 'coronal' ? 'y' : 'x', wn = WINDOWS[state.win], o = ORIENT[p];
  put(`${tr(p)}  ${state.slice[p] + 1}/${n}`, ox + 10, oy + 8, ink, 'left', 'top');
  put(`${axis} ${Math.round(slicePosMm())} mm`, ox + 10, oy + 8 + fs * 1.3, ink, 'left', 'top');
  put(tr(PHASES[state.phase]), ox + dw - 10, oy + 8, '#f0b54a', 'right', 'top');
  put(tr('phantom'), ox + dw - 10, oy + dh - 8, ink, 'right', 'bottom');
  put(`W ${wn.w}  L ${wn.c}`, ox + 10, oy + dh - 8, ink, 'left', 'bottom');
  put(o[0], ox + 8, oy + dh / 2, cool, 'left', 'middle'); put(o[1], ox + dw - 8, oy + dh / 2, cool, 'right', 'middle');
  put(o[2], ox + dw / 2, oy + 8 + fs * 2.8, cool, 'center', 'top'); put(o[3], ox + dw / 2, oy + dh - 8 - fs * 1.4, cool, 'center', 'bottom');
}
function drawDomViewer() {
  const c = $('ct'), { w, h } = PLANES[state.plane];
  const ch = Math.round((704 * h) / w);
  if (c.height !== ch) c.height = ch;
  drawViewer(c.getContext('2d'), c.width, c.height);
}

// ---------- labels in the 3D scene ----------
function makeLabel(text, { color = '#dfe6ee', height = 13, border = 'rgba(139,153,170,.7)' } = {}) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d'), fs = 44, pad = 18;
  const font = `600 ${fs}px "IBM Plex Sans", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif`;
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width + pad * 2); c.height = fs + pad * 2;
  ctx.font = font;
  ctx.fillStyle = 'rgba(12,17,23,.82)'; ctx.strokeStyle = border; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(2, 2, c.width - 4, c.height - 4, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, pad, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, toneMapped: false }));
  s.scale.set((height * c.width) / c.height, height, 1); s.renderOrder = 12;
  return s;
}
function makeLine(a, b, color, dashed = false) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const mat = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 4, gapSize: 3, depthTest: false })
    : new THREE.LineBasicMaterial({ color, depthTest: false });
  const l = new THREE.Line(g, mat); if (dashed) l.computeLineDistances(); l.renderOrder = 11;
  return l;
}
function addCallout(anchor, text, group, opts = {}) {
  const a = P(...anchor), side = a.x < 0 ? -1 : 1;
  const dir = opts.abs ? new THREE.Vector3(...opts.abs)
    : opts.dir ? new THREE.Vector3(opts.dir[0] * side, opts.dir[1], opts.dir[2]) : a.clone().add(new THREE.Vector3(0, 30, 40));
  if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
  dir.normalize();
  const tip = a.clone().addScaledVector(dir, opts.offset ?? 34);
  const label = makeLabel(text, opts); label.position.copy(tip).addScaledVector(dir, (opts.height ?? 13) * 0.6);
  const line = makeLine(a, tip, opts.lineColor ?? 0x8b99aa);
  label.userData.group = line.userData.group = group;
  anno.add(line, label);
}
function disposeGroup(g) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.geometry?.dispose();
    if (o.material) { o.material.map?.dispose(); o.material.dispose(); const i = anatMaterials.indexOf(o.material); if (i >= 0) anatMaterials.splice(i, 1); }
  }
}
function buildAnnotations() {
  disposeGroup(anno);
  const def = CASES[state.caseIdx], ci = caseInfo;
  ci.lesions.forEach((les, i) => {
    const name = ci.lesions.length > 1 ? `${def.short} ${i + 1}` : def.short;
    addCallout(les.c, `${name}  ${(les.dia.d / 10).toFixed(1)} cm`, 'lesion', { color: '#ffd76a', border: '#f0b54a', lineColor: 0xf0b54a, offset: les.r + 30, height: 14, dir: [0.75, 0.55, 0.45] });
  });
  if (ci.lesions.length) {
    const dl = makeLine(P(...ci.main.dia.a), P(...ci.main.dia.b), 0xffffff); dl.userData.group = 'lesion'; anno.add(dl);
    if (ci.near.d > 2.5) { const nl = makeLine(P(...ci.near.a), P(...ci.near.b), 0x7fb2e6, true); nl.userData.group = 'lesion'; anno.add(nl); }
  }
  for (const m of def.markers) addCallout(m.pos, loc(m.text), 'pv', { color: '#dfe6ee', offset: 78, height: 11, dir: [-0.35, 1, 0.35] });
  const lm = cur.R.landmarks(cur.data.base);
  for (const [key, label, g, opts] of cur.R.marks) if (lm[key]) addCallout(lm[key], tr(label), g, { height: 9.5, offset: 22, ...(opts || {}) });
}

// ---------- case loading (the region of the case must already be built) ----------
function loadCase(idx) {
  const def = CASES[idx], name = regionOf(idx), data = built[name];
  state.caseIdx = idx; state.vis = {};
  cur = { name, R: REGIONS[name], data };
  for (const n in built) built[n].group.visible = n === name;
  vol = def.lesions.length ? buildCase(data.base, def) : { labels: data.base.labels, mask: data.base.mask, noise: data.base.noise, lesions: [] };
  hu = huTable(def, data.base.baseHU);
  disposeGroup(lesionGroup);

  if (def.lesions.length) {
    const lesions = vol.lesions.map((les, i) => {
      const surf = extractSurface({ labels: vol.labels, lut: lesionLut, bbox: les.bbox, sphere: { c: les.c, r: les.r * (1 + (les.amp ?? 0.08)) + VOX }, smooth: 6 });
      lesionGroup.add(new THREE.Mesh(toGeometry(surf), makeMaterial(0xffcf4a, { emissive: 0x5a3c00, roughness: 0.45 })));
      return { ...les, index: i, surf, dia: maxDiameter(surf.positions), ml: voxelsToMl(les.voxels, VOX) };
    });
    const main = lesions.reduce((a, b) => (b.dia.d > a.dia.d ? b : a));
    let near = null;
    for (const key of cur.R.vessels) { const v = data.meshes[key], m = minDistance(main.surf.positions, v.positions); if (!near || m.d < near.d) near = { ...m, def: v.def }; }
    const skinD = minDistance(main.surf.positions, data.meshes.skin.positions, 600, 5000);
    caseInfo = { def, lesions, main, near, skinD, totalMl: lesions.reduce((s, l) => s + l.ml, 0) };
  } else {
    caseInfo = { def, lesions: [], main: { c: def.focus }, stats: data.base.stats };
  }
  buildAnnotations();
  const c = caseInfo.main.c;
  state.slice.axial = Math.round(c[2] / VOX); state.slice.coronal = Math.round(c[1] / VOX); state.slice.sagittal = Math.round(c[0] / VOX);
  applyVisibility(); applyClip(); updateSlice(); renderInfo(); renderChrome();
  emit('case');
}
async function showCase(idx) {
  const name = regionOf(idx);
  if (!built[name] || !built[name].ready) {
    const box = $('loading'), bar = $('loadBar');
    box.hidden = false; $('loadText').textContent = tr('load_mesh');
    await ensureRegion(name);
    bar.style.width = '100%'; box.hidden = true;
  }
  loadCase(idx);
}

function applyClip() {
  for (const m of anatMaterials) {
    m.clippingPlanes = state.clip ? [clipPlane] : [];
    m.side = state.clip ? THREE.DoubleSide : THREE.FrontSide;
    m.needsUpdate = true;
  }
}

// ---------- page interface ----------
function seg(id, items, current, onPick) {
  const el = $(id); el.textContent = '';
  for (const [value, label] of items) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.setAttribute('aria-pressed', String(value === current));
    b.addEventListener('click', () => onPick(value));
    el.appendChild(b);
  }
}
function renderChrome() {
  if (!cur) return;
  const def = CASES[state.caseIdx];
  document.documentElement.lang = state.lang === 'zh' ? 'zh-Hant' : 'en';
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = tr(el.dataset.i);
  $('btnLang').textContent = tr('langBtn');
  $('btnMR').textContent = tr(xr.isActive() ? 'exitMR' : 'enterMR');
  $('btnPlay').textContent = tr(state.playing ? 'pause' : 'play');
  $('btnGoto').textContent = tr(def.kind === 'anatomy' ? 'goto_heart' : 'goto');
  $('caseNo').textContent = `${state.caseIdx + 1} / ${CASES.length}`;
  $('caseName').textContent = loc(def.title);
  $('prevCase').setAttribute('aria-label', tr('prev')); $('nextCase').setAttribute('aria-label', tr('next'));
  $('btnReset').setAttribute('aria-label', tr('reset')); $('btnReset').title = tr('reset');
  seg('modeSeg', MODE_IDS.map((m) => [m, tr('m_' + m)]), state.mode, actions.setMode);
  seg('planeSeg', PLANE_IDS.map((p) => [p, tr(p)]), state.plane, actions.setPlane);
  seg('phaseSeg', PHASES.map((p, i) => [i, tr(p + '_s')]), state.phase, actions.setPhase);
  seg('winSeg', Object.keys(WINDOWS).map((w) => [w, tr('w_' + w)]), state.win, actions.setWindow);

  const list = $('caseList'); list.textContent = '';
  CASES.forEach((c, i) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.setAttribute('aria-current', String(i === state.caseIdx));
    const no = document.createElement('span'); no.className = 'no'; no.textContent = String(i + 1).padStart(2, '0');
    const body = document.createElement('span'); body.textContent = loc(c.title);
    const l2 = document.createElement('span'); l2.className = 'loc'; l2.textContent = loc(c.location); body.appendChild(l2);
    b.append(no, body); b.addEventListener('click', () => actions.setCase(i)); li.appendChild(b); list.appendChild(li);
  });

  const chips = $('chips'); chips.textContent = '';
  for (const [g, color] of cur.R.groups) {
    if (g === 'lesion' && !caseInfo.lesions.length) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
    b.setAttribute('aria-pressed', String(groupOpacity[g] > 0));
    const dot = document.createElement('i'); dot.style.background = '#' + color.toString(16).padStart(6, '0');
    b.append(dot, tr('g_' + g)); b.addEventListener('click', () => actions.toggleGroup(g)); chips.appendChild(b);
  }
  const opts = $('opts'); opts.textContent = '';
  for (const o of OPTS) {
    const lab = document.createElement('label'), cb = document.createElement('input');
    cb.type = 'checkbox'; cb.id = 'opt_' + o; cb.checked = state[o]; lab.htmlFor = cb.id;
    cb.addEventListener('change', () => { actions.setOpt(o, cb.checked); cb.checked = state[o]; });
    lab.append(cb, tr('o_' + o)); opts.appendChild(lab);
  }
  const tabs = $('tabs'); tabs.textContent = '';
  for (const id of TABS) {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(id === state.tab)); b.textContent = tr('tab_' + id);
    b.addEventListener('click', () => { state.tab = id; renderChrome(); if (id === 'ct') drawDomViewer(); });
    tabs.appendChild(b);
  }
  for (const s of document.querySelectorAll('.sec')) s.classList.toggle('active', s.dataset.tab === state.tab);
  renderNet(); renderGuide();
}

function measurements() {
  const ci = caseInfo, cm = (mm) => (mm / 10).toFixed(1) + ' cm';
  if (!ci.lesions.length) {
    const s = ci.stats, mlv = (v) => Math.round(v) + ' mL';
    return [[tr('h_lv'), mlv(s.lv)], [tr('h_rv'), mlv(s.rv)], [tr('h_la'), mlv(s.la)], [tr('h_ra'), mlv(s.ra)],
      [tr('h_ao'), Math.round(s.aorta) + ' mm'], [tr('h_ctr'), s.ctr.toFixed(2)]];
  }
  const many = ci.lesions.length > 1, rows = [];
  if (many) rows.push([tr('mCount'), String(ci.lesions.length)]);
  rows.push([tr('mDiam') + (many ? ` (${tr('largest')})` : ''), cm(ci.main.dia.d)]);
  rows.push([tr('mVol') + (many ? ` (${tr('total')})` : ''), ci.totalMl.toFixed(1) + ' mL']);
  rows.push([tr('mVessel'), ci.near.d <= 2.5 ? `${loc(ci.near.def.name)}, ${tr('contact')}` : `${loc(ci.near.def.name)}, ${Math.round(ci.near.d)} mm`]);
  rows.push([tr('mSkin'), cm(ci.skinD.d)]);
  return rows;
}
function renderInfo() {
  const def = CASES[state.caseIdx];
  $('locLine').textContent = loc(def.location);
  const ul = $('findings'); ul.textContent = '';
  for (const f of loc(def.findings)) { const li = document.createElement('li'); li.textContent = f; ul.appendChild(li); }
  $('pearl').textContent = loc(def.pearl);
  const dl = $('meas'); dl.textContent = '';
  for (const [k, v] of measurements()) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
  renderChart(def);
}
function renderChart(def) {
  const svg = $('chart'), NS = 'http://www.w3.org/2000/svg';
  svg.textContent = '';
  const series = def.components.map((c, i) => ({ name: loc(c.name), color: SERIES_COLORS[i], vals: [0, 1, 2, 3].map((p) => hu[c.label * 4 + p]) }));
  if (def.ref) series.push({ name: loc(def.ref.name), color: '#8b99aa', dash: '4 3', vals: [0, 1, 2, 3].map((p) => hu[def.ref.label * 4 + p]) });
  const max = Math.max(...series.flatMap((s) => s.vals)), top = Math.max(150, Math.ceil(max / 50) * 50);
  const x0 = 34, x1 = 268, y0 = 126, y1 = 10, X = (i) => x0 + ((x1 - x0) * i) / 3, Y = (v) => y0 - ((y0 - y1) * Math.max(0, v)) / top;
  const el = (name, attrs, text) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  for (let v = 0; v <= top; v += top > 200 ? 100 : top / 3) {
    el('line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), stroke: '#27323f', 'stroke-width': 1 });
    el('text', { x: x0 - 6, y: Y(v) + 3.5, 'text-anchor': 'end', 'font-size': 9.5, fill: '#8b99aa', 'font-family': 'IBM Plex Mono, monospace' }, Math.round(v));
  }
  PHASES.forEach((p, i) => {
    el('text', { x: X(i), y: 143, 'text-anchor': i === 0 ? 'start' : i === 3 ? 'end' : 'middle', 'font-size': 10, fill: i === state.phase ? '#f0b54a' : '#8b99aa', 'font-weight': i === state.phase ? 600 : 400 }, tr(p + '_s'));
  });
  el('line', { x1: X(state.phase), x2: X(state.phase), y1: y1, y2: y0, stroke: '#f0b54a', 'stroke-width': 1, opacity: 0.35 });
  for (const s of series) {
    el('polyline', { points: s.vals.map((v, i) => `${X(i)},${Y(v)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.dash ? 1.5 : 2.2, 'stroke-dasharray': s.dash || '', 'stroke-linejoin': 'round' });
    if (!s.dash) s.vals.forEach((v, i) => el('circle', { cx: X(i), cy: Y(v), r: 2.6, fill: s.color }));
  }
  const lg = $('legend'); lg.textContent = '';
  for (const s of series) { const sp = document.createElement('span'), sw = document.createElement('i'); sw.style.background = s.color; sp.append(sw, s.name); lg.appendChild(sp); }
}

function notice(text) {
  const n = $('notice'); n.textContent = text; n.hidden = false;
  clearTimeout(notice.timer); notice.timer = setTimeout(() => { n.hidden = true; }, 9000);
  if (xr.isActive()) xr.flash(text);
}

// ---------- multi-user room ----------
let applyChain = Promise.resolve();
async function applyView(patch) {
  if ('caseIdx' in patch && patch.caseIdx !== state.caseIdx && CASES[patch.caseIdx]) { actions.stop(true); await showCase(patch.caseIdx); }
  for (const k of ['mode', 'clip', 'slice3d', 'outline', 'labels', 'plane', 'phase', 'win']) if (k in patch && patch[k] != null) state[k] = patch[k];
  if ('vis' in patch) state.vis = patch.vis || {};
  if (patch.slice) for (const p of PLANE_IDS) if (Number.isFinite(patch.slice[p])) state.slice[p] = Math.max(0, Math.min(PLANES[p].n - 1, Math.round(patch.slice[p])));
  if (!MODE_IDS.includes(state.mode)) state.mode = 'glass';
  if (!PLANE_IDS.includes(state.plane)) state.plane = 'axial';
  if (!WINDOWS[state.win]) state.win = 'abd';
  state.phase = Math.max(0, Math.min(3, state.phase | 0));
  applyVisibility(); applyClip(); updateSlice(); renderChrome(); renderChart(CASES[state.caseIdx]); emit('ui');
}
const net = createNet({
  getView: () => ({ caseIdx: state.caseIdx, mode: state.mode, vis: state.vis, clip: state.clip, slice3d: state.slice3d, outline: state.outline, labels: state.labels, plane: state.plane, slice: { ...state.slice }, phase: state.phase, win: state.win }),
  applyView: (patch) => (applyChain = applyChain.then(() => applyView(patch)).catch((e) => console.error(e))),
  getModel: () => ({ p: holder.position.toArray(), q: holder.quaternion.toArray(), s: holder.scale.x }),
  applyModel(m) {
    if (xr.isGrabbing() || !Array.isArray(m.q) || m.q.length !== 4 || !m.q.every(Number.isFinite)) return;
    holder.quaternion.fromArray(m.q).normalize();
    if (xr.isActive()) { // on the page the view stays centred and zoom is each viewer's own
      if (Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite)) holder.position.fromArray(m.p);
      if (Number.isFinite(m.s)) holder.scale.setScalar(Math.min(4, Math.max(0.25, m.s)));
    }
  },
  onPointers: (id, rays) => xr.setRemotePointers(id, rays),
  info: () => ({ mr: xr.isActive(), aligned: xr.isAligned() }),
  onChange: () => { renderChrome(); emit('net'); },
});
const KIND_TEXT = { lan: 'n_kind_lan', claude: 'n_kind_claude', local: 'n_kind_local' };
function renderNet() {
  const s = net.state, on = s.connected;
  $('netOff').hidden = on; $('netOn').hidden = !on;
  $('btnJoin').textContent = tr(s.joining ? 'n_joining' : 'n_join'); $('btnJoin').disabled = s.joining;
  const pill = $('netPill'); pill.hidden = !on;
  if (!on) return;
  pill.textContent = `${tr('n_room')} ${s.room} · ${net.count()}`;
  $('netStatus').textContent = `${tr('n_room')} ${s.room}: ${net.count()} ${tr('n_people')}`;
  $('netRole').textContent = tr(net.isHost() ? 'n_you_present' : 'n_following');
  $('netKind').textContent = tr(KIND_TEXT[s.kind] || 'n_kind_local');
  $('btnTake').hidden = net.isHost();
  const box = $('netOpts'); box.textContent = '';
  for (const [key, label] of [['sliceSync', 'n_sync'], ['open', 'n_open']]) {
    const lab = document.createElement('label'), cb = document.createElement('input');
    cb.type = 'checkbox'; cb.id = 'net_' + key; cb.checked = !!s[key]; cb.disabled = !net.isHost(); lab.htmlFor = cb.id;
    cb.addEventListener('change', () => net.setConfig({ [key]: cb.checked }));
    lab.append(cb, tr(label)); box.appendChild(lab);
  }
}
let lockedAt = 0;
function allowed(what) {
  if (net.can(what)) return true;
  if (performance.now() - lockedAt > 2500) { lockedAt = performance.now(); notice(tr('n_locked')); }
  return false;
}

// ---------- guided tour ----------
const guide = createGuide({
  snapshot: () => ({
    mr: xr.isActive(), az: controls.getAzimuthalAngle(), pol: controls.getPolarAngle(), dist: camera.position.distanceTo(controls.target),
    hp: holder.position.toArray(), hq: holder.quaternion.toArray(), hs: holder.scale.x,
    mode: state.mode, slice: state.slice[state.plane], plane: state.plane, phase: state.phase, clip: state.clip, caseIdx: state.caseIdx,
  }),
  onChange(kind) {
    const step = guide.step();
    if (kind === 'step' && step.tab && state.tab !== step.tab) { state.tab = step.tab; renderChrome(); if (step.tab === 'ct') drawDomViewer(); }
    else renderGuide();
    emit('guide');
  },
});
function guideText() {
  const g = guide.state;
  if (g.finished) return tr('gd_finish');
  return tr(`gd_${guide.step().id}_${xr.isActive() ? 'mr' : 'page'}`);
}
function renderGuide() {
  const g = guide.state, card = $('guide');
  for (const el of document.querySelectorAll('.guide-target')) el.classList.remove('guide-target');
  card.hidden = !g.active || xr.isActive();
  if (!g.active) return;
  card.classList.toggle('done', !!g.doneAt || g.finished);
  $('guideNo').textContent = g.finished ? tr('gd_title') : `${tr('gd_title')} ${g.index + 1}/${guide.steps.length}${g.doneAt ? '  ✓ ' + tr('gd_done') : ''}`;
  $('guideText').textContent = guideText();
  const dots = $('guideDots'); dots.textContent = '';
  guide.steps.forEach((_, i) => { const d = document.createElement('i'); if (i < g.index || g.finished || (i === g.index && g.doneAt)) d.className = 'on'; dots.appendChild(d); });
  $('guideSkip').textContent = tr('gd_skip'); $('guideSkip').hidden = g.finished;
  $('guideEnd').textContent = tr(g.finished ? 'gd_close' : 'gd_end');
  if (!g.finished && !g.doneAt) for (const sel of guide.step().dom) for (const el of document.querySelectorAll(sel)) el.classList.add('guide-target');
}

// ---------- actions ----------
let playTimer = null;
const actions = {
  setCase(i) { if (!allowed('view')) return Promise.resolve(); actions.stop(true); return showCase(((i % CASES.length) + CASES.length) % CASES.length); },
  setMode(m) { if (!allowed('view')) return; state.mode = m; state.vis = {}; applyVisibility(); renderChrome(); emit('ui'); },
  toggleGroup(g) { if (!allowed('view')) return; state.vis[g] = !(groupOpacity[g] > 0); applyVisibility(); renderChrome(); emit('ui'); },
  setPlane(p) { if (!allowed('slice')) return; state.plane = p; updateSlice(); renderChrome(); emit('ui'); },
  setSlice(v) { if (!allowed('slice')) return; const n = PLANES[state.plane].n; state.slice[state.plane] = Math.max(0, Math.min(n - 1, Math.round(v))); updateSlice(); },
  stepSlice(d, wrap = false) {
    const n = PLANES[state.plane].n; let v = state.slice[state.plane] + d;
    if (wrap) v = ((v % n) + n) % n;
    actions.setSlice(v);
  },
  setPhase(p) { if (!allowed('slice')) return; state.phase = p; updateSlice(); renderChrome(); renderChart(CASES[state.caseIdx]); emit('ui'); },
  setWindow(w) { if (!allowed('slice')) return; state.win = w; updateSlice(); renderChrome(); emit('ui'); },
  gotoLesion() {
    if (!allowed('slice')) return;
    const c = caseInfo.main.c;
    state.slice.axial = Math.round(c[2] / VOX); state.slice.coronal = Math.round(c[1] / VOX); state.slice.sagittal = Math.round(c[0] / VOX);
    updateSlice();
  },
  togglePlay() { state.playing ? actions.stop() : actions.play(); },
  play() {
    if (!allowed('slice')) return;
    state.playing = true; clearInterval(playTimer);
    playTimer = setInterval(() => { if (net.can('slice')) actions.stepSlice(1, true); else actions.stop(); }, 90);
    renderChrome(); emit('ui');
  },
  stop(quiet = false) { if (!state.playing) return; state.playing = false; clearInterval(playTimer); if (!quiet) { renderChrome(); emit('ui'); } },
  setOpt(o, v) {
    if (!allowed('view')) return;
    state[o] = v;
    if (o === 'clip') applyClip();
    if (o === 'outline') updateSlice();
    applyVisibility(); renderChrome(); emit('ui');
  },
  setLang(l) { state.lang = l; buildAnnotations(); applyVisibility(); renderInfo(); renderChrome(); updateSlice(); emit('case'); },
  resetView,
  startGuide() { controls.autoRotate = false; guide.start(); },
  endGuide() { guide.stop(); },
  skipGuide() { guide.skip(performance.now()); },
  async joinRoom(code) {
    const room = String(code || '').trim().replace(/[^0-9A-Za-z]/g, '').slice(0, 8) || '1000';
    store.set('lmr-room', room); $('roomCode').value = room;
    try { await net.join(room); } catch { notice(tr('n_fail')); }
  },
  leaveRoom() { return net.leave(); },
};

function bindPage() {
  $('prevCase').addEventListener('click', () => actions.setCase(state.caseIdx - 1));
  $('nextCase').addEventListener('click', () => actions.setCase(state.caseIdx + 1));
  $('btnReset').addEventListener('click', resetView);
  $('btnLang').addEventListener('click', () => actions.setLang(state.lang === 'en' ? 'zh' : 'en'));
  $('btnGuide').addEventListener('click', () => (guide.state.active ? actions.endGuide() : actions.startGuide()));
  $('guideSkip').addEventListener('click', actions.skipGuide);
  $('guideEnd').addEventListener('click', actions.endGuide);
  $('btnPlay').addEventListener('click', actions.togglePlay);
  $('btnGoto').addEventListener('click', actions.gotoLesion);
  $('sliceRange').addEventListener('input', (e) => { actions.stop(); actions.setSlice(+e.target.value); e.target.value = state.slice[state.plane]; });
  $('roomCode').value = store.get('lmr-room') || '1000';
  $('btnJoin').addEventListener('click', () => actions.joinRoom($('roomCode').value));
  $('roomCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') actions.joinRoom($('roomCode').value); });
  $('btnLeave').addEventListener('click', actions.leaveRoom);
  $('btnTake').addEventListener('click', () => net.claimHost());
  const wrap = $('ctWrap');
  wrap.addEventListener('wheel', (e) => { e.preventDefault(); actions.stop(); actions.stepSlice(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  let drag = null;
  wrap.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, v: state.slice[state.plane] }; wrap.setPointerCapture(e.pointerId); actions.stop(); });
  wrap.addEventListener('pointermove', (e) => { if (drag) actions.setSlice(drag.v + Math.round((e.clientY - drag.y) / 4)); });
  const end = () => { drag = null; };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowUp') { actions.stepSlice(1); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { actions.stepSlice(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') actions.setCase(state.caseIdx + 1);
    else if (e.key === 'ArrowLeft') actions.setCase(state.caseIdx - 1);
  });
  window.addEventListener('pagehide', () => { net.leave(); });
  new ResizeObserver(resize).observe($('stage'));
}

// ---------- headset mode ----------
const xr = setupXR({
  THREE, renderer, scene, camera, stage, holder, controls, resize, resetView, notice,
  api: {
    state, actions, tr, loc, drawViewer, measurements, guide, guideText, net,
    onChange: (fn) => listeners.push(fn), getCase: () => CASES[state.caseIdx], cases: CASES, MODE_IDS, PLANE_IDS, WINDOWS, PHASES,
    roomCode: () => store.get('lmr-room') || '1000',
    onSession: () => { guide.rebase(); renderChrome(); },
  },
});
$('btnMR').addEventListener('click', () => xr.toggle());
listeners.push(() => net.publish());

// ---------- start ----------
async function boot() {
  const bar = $('loadBar'), text = $('loadText');
  bindPage(); resize(); resetView();
  text.textContent = tr('load_phantom'); bar.style.width = '8%';
  await nextFrame();
  text.textContent = tr('load_mesh');
  await ensureRegion('abdomen', (f) => { bar.style.width = `${15 + 80 * f}%`; });
  bar.style.width = '100%';
  loadCase(0);
  $('loading').hidden = true;
  window.__lesionMR = {
    state, actions, caseInfo: () => caseInfo, ready: true, xr, net, guide, regionsReady: () => Object.keys(REGIONS).every((n) => built[n] && built[n].ready),
    three: { THREE, renderer, scene, camera, stage, holder, controls },
  };
  // Build the other regions in the background so switching to them is immediate
  setTimeout(() => { for (const name of Object.keys(REGIONS)) ensureRegion(name); }, 400);
}

renderer.setAnimationLoop((time, frame) => {
  if (!renderer.xr.isPresenting) controls.update();
  xr.update(time, frame);
  guide.tick(time);
  if (state.clip) { model.updateWorldMatrix(true, false); clipPlane.copy(clipLocal).applyMatrix4(model.matrixWorld); }
  renderer.render(scene, camera);
});

boot().catch((err) => {
  console.error(err);
  $('loadText').textContent = 'Could not start: ' + (err && err.message ? err.message : err);
});
