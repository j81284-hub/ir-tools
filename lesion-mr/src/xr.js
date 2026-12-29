// Mixed reality mode for headsets (WebXR): passthrough session, in-space panels, ray input, grab / turn / resize,
// the guided tour, two-point space alignment and the shared pointers of a multi-user room.
// Written for the Meta Quest 3 browser with controllers or hand tracking.

export function setupXR({ THREE, renderer, scene, stage, holder, controls, resize, resetView, notice, api }) {
  const { state, actions, tr, loc, guide, net } = api;
  const support = { ar: false, vr: false };
  let session = null, needsPlace = false, lastTime = 0, stickAccum = 0, guideShown = false;
  const FONT = '"IBM Plex Sans", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
  const C = { bg: 'rgba(15,21,28,.94)', raised: '#1f2a37', line: '#33414f', text: '#dfe6ee', muted: '#8b99aa', accent: '#f0b54a', ink: '#1b1404', cool: '#7fb2e6', ok: '#6fcf97' };
  const USER = new THREE.Vector3(0, 0.28, 0.95); // where the viewer stands, in stage coordinates
  const START_SCALE = 1.4; // the model opens a little larger than life; the Life size button sets 1

  (async () => {
    try {
      if (!navigator.xr) return;
      support.ar = await navigator.xr.isSessionSupported('immersive-ar');
      support.vr = await navigator.xr.isSessionSupported('immersive-vr');
    } catch { /* blocked by the embedding frame */ }
  })();

  // ---------- panels (each viewer has their own, placed around where they stand) ----------
  const rig = new THREE.Group(); rig.visible = false; stage.add(rig);
  function makePanel(wpx, hpx, widthM) {
    const canvas = document.createElement('canvas'); canvas.width = wpx; canvas.height = hpx;
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, (widthM * hpx) / wpx),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
    rig.add(mesh);
    return { canvas, ctx: canvas.getContext('2d'), texture, mesh, w: wpx, h: hpx };
  }
  const con = makePanel(1600, 720, 0.8), view = makePanel(720, 720, 0.4), info = makePanel(900, 1280, 0.4), tip = makePanel(1400, 300, 0.7);
  view.mesh.position.set(0.6, 0.04, 0.14); info.mesh.position.set(-0.6, 0.02, 0.14);
  for (const p of [view, info]) p.mesh.rotation.y = Math.atan2(USER.x - p.mesh.position.x, USER.z - p.mesh.position.z);
  con.mesh.position.set(0, -0.38, 0.34); con.mesh.rotation.x = -0.75;
  tip.mesh.position.set(0, 0.44, 0.06); tip.mesh.rotation.x = 0.16; tip.mesh.visible = false;
  const panelMeshes = [con.mesh, view.mesh, info.mesh];

  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  function wrap(ctx, text, maxW) {
    const lines = []; let line = '';
    // split into words for Latin text and single characters for CJK text
    const tokens = text.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) || [];
    for (const tok of tokens) {
      if (ctx.measureText(line + tok).width > maxW && line) { lines.push(line.trimEnd()); line = tok.trimStart(); }
      else line += tok;
    }
    if (line.trim()) lines.push(line.trimEnd());
    return lines;
  }

  // ---------- console (buttons) ----------
  let buttons = [], hoverBtn = null;
  function layoutButtons() {
    const out = [], texts = [], M = 24, G = 10, RH = 88, Wd = con.w - 2 * M;
    const row = (y, items) => {
      const total = items.reduce((s, it) => s + it.w, 0), unit = (Wd - G * (items.length - 1)) / total;
      let x = M;
      for (const it of items) {
        const w = it.w * unit;
        if (it.fn || it.disabled) out.push({ x, y, w, h: RH, label: it.label, active: !!it.active, disabled: !!it.disabled, fn: it.fn, key: it.key || it.label, id: (it.key || it.label) + '@' + y });
        else if (it.label) texts.push({ x, y, w, h: RH, label: it.label, title: it.title });
        x += w + G;
      }
    };
    const def = api.getCase(), ns = net.state, host = net.isHost(), g = guide.state;
    let y = M;
    row(y, [
      { w: 1.7, key: 'case:prev', label: '\u2039  ' + tr('prev'), fn: () => actions.setCase(state.caseIdx - 1) },
      { w: 5.6, label: `${state.caseIdx + 1}/${api.cases.length}  ${loc(def.title)}`, title: true },
      { w: 1.7, key: 'case:next', label: tr('next') + '  \u203a', fn: () => actions.setCase(state.caseIdx + 1) },
    ]);
    y += RH + G;
    row(y, [
      ...api.MODE_IDS.map((m) => ({ w: 1.25, key: 'mode:' + m, label: tr('m_' + m), active: state.mode === m, fn: () => actions.setMode(m) })),
      { w: 0.15 },
      { w: 1.1, key: 'opt:labels', label: tr('x_labels'), active: state.labels, fn: () => actions.setOpt('labels', !state.labels) },
      { w: 1.75, key: 'opt:slice3d', label: tr('x_slice3d'), active: state.slice3d, fn: () => actions.setOpt('slice3d', !state.slice3d) },
      { w: 0.9, key: 'opt:clip', label: tr('x_clip'), active: state.clip, fn: () => actions.setOpt('clip', !state.clip) },
      { w: 1.1, key: 'opt:outline', label: tr('x_outline'), active: state.outline, fn: () => actions.setOpt('outline', !state.outline) },
    ]);
    y += RH + G;
    row(y, [
      ...api.PLANE_IDS.map((p) => ({ w: 1.2, key: 'plane:' + p, label: tr(p), active: state.plane === p, fn: () => actions.setPlane(p) })),
      { w: 0.15 },
      { w: 0.8, key: 'slice:-10', label: '\u221210', fn: () => { actions.stop(); actions.stepSlice(-10); } },
      { w: 0.7, key: 'slice:-1', label: '\u22121', fn: () => { actions.stop(); actions.stepSlice(-1); } },
      { w: 1.1, key: 'play', label: tr(state.playing ? 'pause' : 'play'), active: state.playing, fn: () => actions.togglePlay() },
      { w: 0.7, key: 'slice:+1', label: '+1', fn: () => { actions.stop(); actions.stepSlice(1); } },
      { w: 0.8, key: 'slice:+10', label: '+10', fn: () => { actions.stop(); actions.stepSlice(10); } },
      { w: 1.7, key: 'goto', label: tr(def.kind === 'anatomy' ? 'goto_heart' : 'goto'), fn: () => actions.gotoLesion() },
    ]);
    y += RH + G;
    row(y, [
      ...api.PHASES.map((p, i) => ({ w: 1, key: 'phase:' + i, label: tr(p + '_s'), active: state.phase === i, fn: () => actions.setPhase(i) })),
      { w: 0.15 },
      ...Object.keys(api.WINDOWS).map((w) => ({ w: 1.15, key: 'win:' + w, label: tr('w_' + w), active: state.win === w, fn: () => actions.setWindow(w) })),
    ]);
    y += RH + G;
    row(y, [
      { w: 1.15, key: 'recenter', label: tr('x_recenter'), fn: () => { needsPlace = true; } },
      { w: 1, key: 'size:s', label: tr('x_smaller'), fn: () => scaleBy(1 / 1.25) },
      { w: 1, key: 'size:l', label: tr('x_larger'), fn: () => scaleBy(1.25) },
      { w: 1.25, key: 'size:1', label: tr('x_life'), fn: () => scaleBy(1 / holder.scale.x) },
      { w: 0.95, key: 'lang', label: tr('langBtn'), fn: () => actions.setLang(state.lang === 'en' ? 'zh' : 'en') },
      { w: 1, key: 'guide', label: tr('x_guide'), active: g.active, fn: () => (g.active ? actions.endGuide() : actions.startGuide()) },
      g.active && !g.finished ? { w: 1, key: 'guide:skip', label: tr('x_skip'), fn: () => actions.skipGuide() } : { w: 1 },
      { w: 1.25, key: 'exit', label: tr('exitMR'), fn: () => exit() },
    ]);
    y += RH + G;
    row(y, [
      ns.connected
        ? { w: 2.3, key: 'room', label: `${tr('x_leave')} ${tr('n_room')} ${ns.room} (${net.count()})`, active: true, fn: () => actions.leaveRoom() }
        : { w: 2.3, key: 'room', label: `${tr('x_join')} ${api.roomCode()}`, fn: () => actions.joinRoom(api.roomCode()) },
      { w: 1.5, key: 'net:host', label: tr(host ? 'x_present' : 'x_take'), active: host, disabled: !ns.connected, fn: ns.connected && !host ? () => net.claimHost() : host ? () => {} : null },
      { w: 1.3, key: 'net:sync', label: tr('x_sync'), active: ns.connected && ns.sliceSync, disabled: !host, fn: host ? () => net.setConfig({ sliceSync: !ns.sliceSync }) : null },
      { w: 1.5, key: 'net:open', label: tr('x_open'), active: ns.connected && ns.open, disabled: !host, fn: host ? () => net.setConfig({ open: !ns.open }) : null },
      { w: 0.15 },
      { w: 1.6, key: 'align', label: tr(aligned ? 'x_aligned' : 'x_align'), active: aligned || !!align, fn: () => startAlign() },
    ]);
    buttons = out;
    return { texts, helpY: y + RH + 14 };
  }
  function scaleBy(f) {
    if (!net.can('view')) { flash(tr('n_locked')); return; }
    holder.scale.setScalar(Math.min(4, Math.max(0.25, holder.scale.x * f)));
    net.publishModel(true);
  }

  function drawConsole() {
    const { ctx, w, h } = con, { texts, helpY } = layoutButtons(), g = guide.state;
    const wanted = g.active && !g.finished && !g.doneAt ? guide.step().xr : [];
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = C.bg; rr(ctx, 0, 0, w, h, 28); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    for (const b of buttons) {
      const hot = hoverBtn && hoverBtn.id === b.id && !b.disabled, tour = wanted.some((k) => b.key.startsWith(k));
      ctx.globalAlpha = b.disabled ? 0.4 : 1;
      ctx.fillStyle = b.active ? C.accent : C.raised; rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
      ctx.lineWidth = hot ? 5 : tour ? 6 : 2; ctx.strokeStyle = hot ? '#ffffff' : tour ? C.cool : b.active ? C.accent : C.line; ctx.stroke();
      ctx.fillStyle = b.active ? C.ink : C.text;
      let fs = 31; ctx.font = `600 ${fs}px ${FONT}`;
      while (ctx.measureText(b.label).width > b.w - 16 && fs > 18) { fs -= 2; ctx.font = `600 ${fs}px ${FONT}`; }
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 2);
      ctx.globalAlpha = 1;
    }
    for (const tx of texts) {
      let fs = tx.title ? 36 : 28; ctx.font = `600 ${fs}px ${FONT}`; ctx.fillStyle = tx.title ? C.text : C.muted;
      while (ctx.measureText(tx.label).width > tx.w - 12 && fs > 18) { fs -= 2; ctx.font = `600 ${fs}px ${FONT}`; }
      ctx.fillText(tx.label, tx.x + tx.w / 2, tx.y + tx.h / 2 + 2);
    }
    ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `400 24px ${FONT}`;
    wrap(ctx, tr('x_help'), w - 64).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 32, helpY + 16 + i * 32));
    con.texture.needsUpdate = true;
  }

  function drawView() {
    const { ctx, w, h } = view;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#000'; rr(ctx, 0, 0, w, h, 20); ctx.fill();
    ctx.save(); rr(ctx, 8, 8, w - 16, h - 16, 14); ctx.clip();
    ctx.translate(8, 8); api.drawViewer(ctx, w - 16, h - 16);
    ctx.restore();
    view.texture.needsUpdate = true;
  }

  function drawInfo() {
    const { ctx, w, h } = info, def = api.getCase(), X = 44, maxW = w - 2 * X;
    const body = loc(def.findings).length > 4 ? 25 : 29, lh = Math.round(body * 1.34);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = C.bg; rr(ctx, 0, 0, w, h, 28); ctx.fill();
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    let y = 40;
    const para = (text, font, color, step, indent = 0) => {
      ctx.font = font; ctx.fillStyle = color;
      for (const ln of wrap(ctx, text, maxW - indent)) { ctx.fillText(ln, X + indent, y); y += step; }
    };
    const head = (text) => { y += 16; para(text.toUpperCase(), `600 23px ${FONT}`, C.muted, 38); };
    para(`${state.caseIdx + 1} / ${api.cases.length}   ${tr('phantom')}`, `500 24px ${FONT}`, C.accent, 38);
    para(loc(def.title), `600 ${loc(def.title).length > 44 ? 34 : 42}px ${FONT}`, C.text, loc(def.title).length > 44 ? 44 : 52);
    para(loc(def.location), `400 27px ${FONT}`, C.muted, 38);
    head(tr('findings'));
    for (const f of loc(def.findings)) {
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(X + 8, y + body * 0.6, 5, 0, 6.3); ctx.fill();
      para(f, `400 ${body}px ${FONT}`, C.text, lh, 28); y += 6;
    }
    head(tr('pearl'));
    const y0 = y;
    para(loc(def.pearl), `400 ${body}px ${FONT}`, C.text, lh, 22);
    ctx.fillStyle = C.accent; ctx.fillRect(X, y0 + 2, 5, y - y0 - 6);
    head(tr('measurements'));
    for (const [k, v] of api.measurements()) {
      ctx.font = `400 26px ${FONT}`; ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.fillText(k, X, y);
      ctx.font = `600 26px ${FONT}`; ctx.fillStyle = C.text; ctx.textAlign = 'right';
      let val = v; while (ctx.measureText(val).width > maxW * 0.52 && val.length > 8) val = val.slice(0, -2);
      ctx.fillText(val === v ? v : val + '\u2026', w - X, y); ctx.textAlign = 'left'; y += 37;
    }
    y += 8; para(tr('estNote'), `400 21px ${FONT}`, C.muted, 28);
    info.texture.needsUpdate = true;
  }

  // ---------- tip panel: guide steps, alignment instructions and short messages ----------
  let flashMsg = null, align = null, aligned = false;
  function flash(text, ms = 3500, head = tr('title')) { flashMsg = { text, head, until: performance.now() + ms }; drawTip(); }
  function drawTip() {
    const { ctx, w, h } = tip, g = guide.state;
    let head = '', body = '', color = C.cool;
    if (flashMsg) { head = flashMsg.head; body = flashMsg.text; color = C.accent; }
    else if (align) { head = tr('al_title'); body = tr(align.step === 1 ? 'al_a' : 'al_b'); }
    else if (g.active) {
      head = g.finished ? tr('gd_title') : `${tr('gd_title')} ${g.index + 1}/${guide.steps.length}${g.doneAt ? '   \u2713 ' + tr('gd_done') : ''}`;
      body = api.guideText(); if (g.doneAt || g.finished) color = C.ok;
    }
    tip.mesh.visible = !!session && !!body;
    if (!body) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = C.bg; rr(ctx, 0, 0, w, h, 26); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = color; rr(ctx, 3, 3, w - 6, h - 6, 24); ctx.stroke();
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.font = `600 28px ${FONT}`; ctx.fillStyle = color; ctx.fillText(head, 40, 30);
    let fs = 38; ctx.font = `500 ${fs}px ${FONT}`;
    let lines = wrap(ctx, body, w - 80);
    while (lines.length > 4 && fs > 26) { fs -= 3; ctx.font = `500 ${fs}px ${FONT}`; lines = wrap(ctx, body, w - 80); }
    ctx.fillStyle = C.text;
    lines.slice(0, 5).forEach((ln, i) => ctx.fillText(ln, 40, 80 + i * fs * 1.28));
    tip.texture.needsUpdate = true;
  }

  api.onChange((kind) => {
    if (!session) return;
    if (kind === 'guide') { drawTip(); drawConsole(); return; }
    if (kind === 'net') { drawConsole(); return; }
    drawView();
    if (kind !== 'slice') drawConsole();
    if (kind === 'case') { drawInfo(); drawTip(); }
  });

  // ---------- controllers ----------
  const ray = new THREE.Raycaster(), rot = new THREE.Matrix4(), sphere = new THREE.Sphere(), tmpV = new THREE.Vector3();
  const ctrls = [0, 1].map((i) => {
    const c = renderer.xr.getController(i);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
    line.scale.z = 2; c.add(line);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf0b54a, depthTest: false }));
    dot.visible = false; dot.renderOrder = 20; scene.add(dot);
    c.userData = { line, dot, source: null, hit: null, grabbing: false, scrub: null, connected: false };
    c.addEventListener('connected', (e) => { c.userData.source = e.data; c.userData.connected = true; });
    c.addEventListener('disconnected', () => { c.userData.source = null; c.userData.connected = false; release(c); });
    c.addEventListener('selectstart', () => onSelect(c));
    c.addEventListener('selectend', () => release(c));
    c.addEventListener('squeezestart', () => { if (align) { align = null; drawTip(); drawConsole(); } else grab(c); });
    c.addEventListener('squeezeend', () => release(c));
    c.visible = false; scene.add(c);
    return c;
  });

  function cast(c) {
    c.updateMatrixWorld(true);
    rot.identity().extractRotation(c.matrixWorld);
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
    ray.ray.direction.set(0, 0, -1).applyMatrix4(rot).normalize();
    const hits = ray.intersectObjects(panelMeshes, false);
    if (hits.length) {
      const h = hits[0];
      if (h.object === con.mesh) {
        const px = h.uv.x * con.w, py = (1 - h.uv.y) * con.h;
        const b = buttons.find((q) => !q.disabled && q.fn && px >= q.x && px <= q.x + q.w && py >= q.y && py <= q.y + q.h) || null;
        return { type: b ? 'button' : 'panel', button: b, point: h.point, distance: h.distance };
      }
      return { type: h.object === view.mesh ? 'slice' : 'panel', uv: h.uv, point: h.point, distance: h.distance };
    }
    holder.getWorldPosition(sphere.center); holder.getWorldScale(tmpV); sphere.radius = 0.21 * tmpV.x;
    const p = ray.ray.intersectSphere(sphere, new THREE.Vector3());
    return p ? { type: 'model', point: p, distance: p.distanceTo(ray.ray.origin) } : null;
  }

  // ---------- grab, turn, resize ----------
  const grabState = { n: 0, rel: new THREE.Matrix4(), m0: new THREE.Vector3(), v0: new THREE.Vector3(), M0: new THREE.Matrix4() };
  const pos = (c, out) => out.setFromMatrixPosition(c.matrixWorld);
  const grabbers = () => ctrls.filter((c) => c.userData.grabbing);
  function initGrab() {
    const g = grabbers();
    grabState.n = g.length;
    holder.parent.updateMatrixWorld(true);
    if (g.length === 1) { g[0].updateMatrixWorld(true); grabState.rel.copy(g[0].matrixWorld).invert().multiply(holder.matrixWorld); }
    else if (g.length === 2) {
      const a = pos(g[0], new THREE.Vector3()), b = pos(g[1], new THREE.Vector3());
      grabState.m0.addVectors(a, b).multiplyScalar(0.5); grabState.v0.subVectors(b, a); grabState.M0.copy(holder.matrixWorld);
    }
  }
  function grab(c) {
    if (c.userData.grabbing) return;
    if (!net.can('view')) { flash(tr('n_locked')); return; }
    c.userData.grabbing = true; initGrab();
  }
  function release(c) {
    c.userData.scrub = null;
    if (!c.userData.grabbing) return;
    c.userData.grabbing = false; initGrab();
    net.publishModel(true);
  }
  function onSelect(c) {
    if (align) { captureAlign(c); return; }
    const hit = cast(c);
    if (!hit) return;
    if (hit.type === 'button') { hit.button.fn(); drawConsole(); }
    else if (hit.type === 'slice') { actions.stop(); c.userData.scrub = { v: hit.uv.y, idx: state.slice[state.plane] }; }
    else if (hit.type === 'model') grab(c);
  }
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), inv = new THREE.Matrix4();
  function applyGrab() {
    const g = grabbers();
    if (g.length !== grabState.n) initGrab();
    if (!g.length) return;
    if (g.length === 1) M.copy(g[0].matrixWorld).multiply(grabState.rel);
    else {
      const a = pos(g[0], new THREE.Vector3()), b = pos(g[1], new THREE.Vector3());
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), v = new THREE.Vector3().subVectors(b, a);
      const l0 = grabState.v0.length() || 1e-6, l1 = v.length() || 1e-6;
      q.setFromUnitVectors(grabState.v0.clone().divideScalar(l0), v.clone().divideScalar(l1));
      const sc = l1 / l0;
      M.makeTranslation(mid.x, mid.y, mid.z)
        .multiply(T.makeRotationFromQuaternion(q)).multiply(T.makeScale(sc, sc, sc))
        .multiply(T.makeTranslation(-grabState.m0.x, -grabState.m0.y, -grabState.m0.z)).multiply(grabState.M0);
    }
    inv.copy(holder.parent.matrixWorld).invert(); M.premultiply(inv);
    M.decompose(holder.position, holder.quaternion, s3);
    holder.scale.setScalar(Math.min(4, Math.max(0.25, s3.x)));
    net.publishModel();
  }

  // ---------- space alignment ----------
  // Every headset has its own tracking origin. Two physical marks that everyone touches with a controller give a
  // common frame: its origin is midway between the marks, 30 cm above them, and its x axis runs from mark A to mark B.
  const sharedRoot = new THREE.Group(); scene.add(sharedRoot);
  function startAlign() { align = { step: 1 }; flashMsg = null; drawTip(); drawConsole(); }
  function captureAlign(c) {
    c.updateMatrixWorld(true);
    const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
    if (align.step === 1) { align = { step: 2, a: p }; drawTip(); return; }
    const a = align.a, dx = p.x - a.x, dz = p.z - a.z, len = Math.hypot(dx, dz);
    align = null;
    if (len < 0.2) { flash(tr('al_close'), 6000, tr('al_title')); drawConsole(); return; }
    sharedRoot.position.set((a.x + p.x) / 2, (a.y + p.y) / 2 + 0.3, (a.z + p.z) / 2);
    sharedRoot.rotation.set(0, Math.atan2(-dz / len, dx / len), 0);
    sharedRoot.updateMatrixWorld(true);
    if (holder.parent !== sharedRoot) sharedRoot.add(holder);
    if (net.can('view')) { holder.position.set(0, 0, 0); holder.quaternion.identity(); net.publishModel(true); }
    else net.requestModel(); // a follower takes the presenter's pose, now read in the shared frame
    aligned = true;
    flash(tr('al_ok'), 6000, tr('al_title')); drawConsole();
  }

  // ---------- pointers of the other people in the room ----------
  const remote = new Map(); // id -> { lines: [Line, Line], seen }
  const ptrRoot = new THREE.Group();
  function setRemotePointers(id, rays) {
    let r = remote.get(id);
    if (!rays) { if (r) { for (const l of r.lines) ptrRoot.remove(l); remote.delete(id); } return; }
    if (!r) {
      r = { lines: [0, 1].map(() => new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
        new THREE.LineBasicMaterial({ color: 0x7fb2e6, transparent: true, opacity: 0.85 }))), seen: 0 };
      for (const l of r.lines) { l.visible = false; l.frustumCulled = false; ptrRoot.add(l); }
      remote.set(id, r);
    }
    r.seen = performance.now();
    r.lines.forEach((l, i) => {
      const d = Array.isArray(rays) ? rays[i] : null;
      l.visible = Array.isArray(d) && d.length === 7 && d.every(Number.isFinite);
      if (!l.visible) return;
      const a = l.geometry.attributes.position;
      a.setXYZ(0, d[0], d[1], d[2]); a.setXYZ(1, d[0] + d[3] * d[6], d[1] + d[4] * d[6], d[2] + d[5] * d[6]); a.needsUpdate = true;
    });
  }

  // ---------- session ----------
  const floor = new THREE.GridHelper(6, 24, 0x33414f, 0x1f2a37); floor.visible = false; scene.add(floor);
  async function enter() {
    if (!navigator.xr || (!support.ar && !support.vr)) {
      notice(tr(window.self !== window.top ? 'mrBlocked' : 'mrNoXR'));
      return;
    }
    const mode = support.ar ? 'immersive-ar' : 'immersive-vr';
    try {
      let s;
      try {
        s = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
        renderer.xr.setReferenceSpaceType('local-floor');
      } catch {
        s = await navigator.xr.requestSession(mode, { optionalFeatures: ['hand-tracking'] });
        renderer.xr.setReferenceSpaceType('local');
      }
      await renderer.xr.setSession(s);
      session = s;
      controls.enabled = false; controls.autoRotate = false;
      rig.visible = true; needsPlace = true; lastTime = 0;
      floor.visible = mode === 'immersive-vr';
      scene.background = mode === 'immersive-vr' ? new THREE.Color(0x0c1117) : null;
      for (const c of ctrls) c.visible = true;
      if (net.can('view')) { holder.position.set(0, 0, 0); holder.quaternion.identity(); holder.scale.setScalar(START_SCALE); net.publishModel(true); }
      else net.requestModel(); // following a presenter: take their model pose instead
      s.addEventListener('end', onEnd);
      if (!guideShown && !guide.state.active) { guideShown = true; actions.startGuide(); }
      api.onSession();
      drawConsole(); drawView(); drawInfo(); drawTip();
    } catch (err) {
      notice(tr('mrFail') + (err && err.message ? err.message : String(err)));
    }
  }
  function onEnd() {
    session = null; align = null; aligned = false; flashMsg = null;
    rig.visible = false; floor.visible = false; scene.background = null; tip.mesh.visible = false;
    for (const c of ctrls) { c.visible = false; c.userData.dot.visible = false; c.userData.grabbing = false; c.userData.scrub = null; }
    for (const id of [...remote.keys()]) setRemotePointers(id, null);
    stage.position.set(0, 0, 0); stage.rotation.set(0, 0, 0);
    if (holder.parent !== stage) stage.add(holder);
    holder.position.set(0, 0, 0); holder.scale.setScalar(1);
    if (net.can('view')) holder.quaternion.identity();
    controls.enabled = true;
    api.onSession();
    requestAnimationFrame(() => { resize(); resetView(); });
  }
  function exit() { if (session) session.end().catch(() => {}); }

  function place(frame) {
    const ref = renderer.xr.getReferenceSpace(), pose = frame && ref ? frame.getViewerPose(ref) : null;
    if (!pose) return;
    const p = pose.transform.position, o = pose.transform.orientation;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w));
    fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
    stage.position.set(p.x + fwd.x * USER.z, p.y - USER.y, p.z + fwd.z * USER.z);
    stage.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0);
    // The panels always come back to the viewer. The model comes back too, unless a presenter controls it.
    if (net.can('view')) { holder.position.set(0, 0, 0); holder.quaternion.identity(); net.publishModel(true); }
    needsPlace = false;
  }

  const yAxis = new THREE.Vector3(0, 1, 0), qy = new THREE.Quaternion(), toContent = new THREE.Matrix4(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3();
  function update(time, frame) {
    if (!session || !renderer.xr.isPresenting) return;
    const dt = lastTime ? Math.min(0.1, (time - lastTime) / 1000) : 0; lastTime = time;
    if (needsPlace) place(frame);
    stage.updateMatrixWorld(true); sharedRoot.updateMatrixWorld(true);
    if (flashMsg && performance.now() > flashMsg.until) { flashMsg = null; drawTip(); }
    if (ptrRoot.parent !== holder.parent) holder.parent.add(ptrRoot);
    let hot = null;
    const rays = [];
    toContent.copy(holder.parent.matrixWorld).invert();
    for (const c of ctrls) {
      const u = c.userData;
      if (!u.connected) { u.dot.visible = false; rays.push(null); continue; }
      const hit = cast(c); u.hit = hit;
      u.line.scale.z = hit ? hit.distance : 2;
      u.dot.visible = !!hit && !u.grabbing; if (hit) u.dot.position.copy(hit.point);
      if (hit && hit.type === 'button') hot = hit.button;
      if (net.state.connected) {
        o3.copy(ray.ray.origin).applyMatrix4(toContent); d3.copy(ray.ray.direction).transformDirection(toContent);
        const r3 = (n) => Math.round(n * 1000) / 1000;
        rays.push([r3(o3.x), r3(o3.y), r3(o3.z), r3(d3.x), r3(d3.y), r3(d3.z), r3(hit ? hit.distance : 1.2)]);
      }
      if (u.scrub && hit && hit.type === 'slice') {
        const n = Math.round((hit.uv.y - u.scrub.v) * 90);
        if (u.scrub.idx + n !== state.slice[state.plane]) actions.setSlice(u.scrub.idx + n);
      }
      const gp = u.source && u.source.gamepad;
      if (gp && gp.axes.length >= 4 && !u.grabbing && !align) {
        const ax = gp.axes[2], ay = gp.axes[3];
        if (Math.abs(ay) > 0.25) {
          stickAccum += -ay * dt * 28;
          const step = Math.trunc(stickAccum);
          if (step) { stickAccum -= step; actions.stop(); actions.stepSlice(step); }
        }
        if (Math.abs(ax) > 0.25 && net.can('view')) { qy.setFromAxisAngle(yAxis, -ax * dt * 1.8); holder.quaternion.premultiply(qy); net.publishModel(); }
      }
    }
    if (net.state.connected) net.publishPointers(rays);
    const now = performance.now();
    for (const [id, r] of remote) if (now - r.seen > 1500) setRemotePointers(id, null);
    if ((hot && hot.id) !== (hoverBtn && hoverBtn.id)) { hoverBtn = hot; drawConsole(); }
    applyGrab();
  }

  return {
    update, toggle: () => (session ? exit() : enter()), support, flash, setRemotePointers,
    isActive: () => !!session, isGrabbing: () => grabbers().length > 0, isAligned: () => aligned,
    debug: { con, view, info, tip, ctrls, sharedRoot, buttons: () => buttons, startAlign, remoteCount: () => remote.size },
  };
}
