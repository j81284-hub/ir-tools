// Multi-user rooms.
// Every client runs the same small room logic over a plain "send to everyone else" transport, so the same code works
// with the bundled LAN relay server (WebSocket), with the Claude artifact room, and between tabs of one browser.
//
// Roles: one presenter (host). The presenter's view state and model pose are followed by everyone.
// The presenter can let everyone control, and can switch CT slice syncing on or off.

export const VIEW_KEYS = ['caseIdx', 'mode', 'vis', 'clip', 'slice3d', 'outline', 'labels'];
export const SLICE_KEYS = ['plane', 'slice', 'phase', 'win'];
const TIMING = { hello: 700, heartbeat: 2000, timeout: 7000, modelMs: 66, stateMs: 0 };

/** Open the best transport available for this page. Resolves { kind, send, close } and calls onMessage(obj). */
export async function openTransport(room, onMessage, onClosed) {
  // 1. Relay server on the same origin as the page (tools/server.mjs)
  try {
    const url = `${location.origin.replace(/^http/, 'ws')}/ws?room=${encodeURIComponent(room)}`;
    const ws = await new Promise((resolve, reject) => {
      const s = new WebSocket(url);
      const timer = setTimeout(() => { s.close(); reject(new Error('timeout')); }, 1800);
      s.onopen = () => { clearTimeout(timer); resolve(s); };
      s.onerror = () => { clearTimeout(timer); reject(new Error('refused')); };
    });
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch { /* ignore malformed input */ } };
    ws.onclose = () => onClosed && onClosed();
    return { kind: 'lan', send: (o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }, close: () => { ws.onclose = null; ws.close(); } };
  } catch { /* no relay on this origin */ }
  // 2. Claude artifact room: everyone who has the artifact open
  try {
    if (window.claude && window.claude.use) {
      const cap = await Promise.race([window.claude.use('room'), new Promise((r) => setTimeout(() => r(null), 4000))]);
      if (cap) {
        const named = await cap.join('lmr-' + String(room).toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40));
        const off = named.on('lmr', (msg) => { if (!msg.sameTab && msg.data && typeof msg.data === 'object') onMessage(msg.data); }, () => onClosed && onClosed());
        return { kind: 'claude', send: (o) => { named.emit('lmr', o).catch(() => {}); }, close: () => { off(); named.leave().catch(() => {}); } };
      }
    }
  } catch { /* not available in this view */ }
  // 3. Tabs and windows of this browser only
  const bc = new BroadcastChannel('lesion-mr-' + room);
  bc.onmessage = (e) => onMessage(e.data);
  return { kind: 'local', send: (o) => bc.postMessage(o), close: () => bc.close() };
}

/**
 * hooks: getView() -> object with VIEW_KEYS and SLICE_KEYS; applyView(patch) (may be async);
 *        getModel() -> { p, q, s } | null; applyModel(m); onChange(); onPointers(id, rays | null); info() -> { mr, aligned }.
 */
export function createNet(hooks, opts = {}) {
  const T = { ...TIMING, ...(opts.timing || {}) };
  const open = opts.transport || openTransport;
  const me = Math.random().toString(36).slice(2, 10);
  const st = { connected: false, joining: false, room: null, kind: null, host: null, sliceSync: true, open: false, peers: new Map() };
  let tx = null, timers = [], sent = {}, applying = 0, lastModel = 0, pendingModel = null, modelTimer = null, statePending = null, stateTimer = null, ready = false;

  const isHost = () => st.connected && st.host === me;
  const can = (what) => !st.connected || isHost() || st.open || (what === 'slice' && !st.sliceSync);
  const shareSlices = () => st.sliceSync;
  const send = (o) => { if (tx) tx.send({ ...o, id: me }); };
  const changed = () => hooks.onChange && hooks.onChange();
  const snapshot = (keys) => { const v = hooks.getView(), out = {}; for (const k of keys) out[k] = JSON.parse(JSON.stringify(v[k] ?? null)); return out; };
  const allKeys = () => (shareSlices() ? [...VIEW_KEYS, ...SLICE_KEYS] : VIEW_KEYS);
  const remember = (obj) => { for (const k in obj) sent[k] = JSON.stringify(obj[k]); };

  // claim = someone pressed "become presenter"; without it the announcement comes from an election or a join
  function becomeHost(announce, claim = false) {
    st.host = me;
    if (announce) send({ t: 'host', host: me, claim, sliceSync: st.sliceSync, open: st.open });
    changed();
  }
  function pushAll() { for (const k in sent) delete sent[k]; publish(); publishModel(true); }
  function fullState() { return { view: snapshot(allKeys()), model: hooks.getModel ? hooks.getModel() : null }; }
  function adopt(msg) {
    if (msg.view) { remember(msg.view); applyRemote(msg.view); }
    if (msg.model && hooks.applyModel) hooks.applyModel(msg.model);
  }
  function applyRemote(patch) {
    applying++;
    Promise.resolve(hooks.applyView(patch)).catch(() => {}).finally(() => { applying--; });
  }
  function permitted(id) { return id === st.host || st.open; }

  function onMessage(m) {
    if (!m || typeof m !== 'object' || !m.id || m.id === me || !st.room) return;
    const known = st.peers.get(m.id), peer = known || { id: m.id };
    peer.seen = Date.now();
    if (m.info) peer.info = m.info;
    if (!known) { st.peers.set(m.id, peer); changed(); }
    switch (m.t) {
      case 'hello':
        send({ t: 'here', host: st.host, sliceSync: st.sliceSync, open: st.open, info: hooks.info && hooks.info(), ...(isHost() ? fullState() : {}) });
        break;
      case 'here':
        if (m.host && !ready) { st.host = m.host; st.sliceSync = !!m.sliceSync; st.open = !!m.open; }
        if (m.id === m.host && m.view && !ready) { ready = true; adopt(m); }
        changed();
        break;
      case 'hb':
        // Two presenters at once (a join race): the smaller id keeps the role, the other one follows.
        if (m.host === m.id && m.host !== st.host && ready && (!isHost() || m.id < me)) { st.host = m.host; changed(); }
        break;
      case 'host':
        if (isHost() && !m.claim && me < m.id) { becomeHost(true); pushAll(); break; } // both elected at once: the smaller id stays
        st.host = m.host; st.sliceSync = !!m.sliceSync; st.open = !!m.open;
        if (!ready) send({ t: 'hello', info: hooks.info && hooks.info() }); // still joining: ask the new presenter for the full state
        changed();
        break;
      case 'cfg':
        if (m.id === st.host) { st.sliceSync = !!m.sliceSync; st.open = !!m.open; changed(); }
        break;
      case 's':
        if (permitted(m.id) && m.patch && ready) {
          const patch = {};
          for (const k in m.patch) if (VIEW_KEYS.includes(k) || (SLICE_KEYS.includes(k) && st.sliceSync)) patch[k] = m.patch[k];
          remember(patch); applyRemote(patch);
        }
        break;
      case 'm':
        if (permitted(m.id) && m.model && hooks.applyModel && ready) hooks.applyModel(m.model);
        break;
      case 'p':
        if (hooks.onPointers) hooks.onPointers(m.id, m.rays || null);
        break;
      case 'q': // someone asks for the current model pose
        if (isHost() && hooks.getModel) send({ t: 'm', model: hooks.getModel() });
        break;
      case 'bye':
        drop(m.id);
        break;
    }
  }
  function drop(id) {
    if (!st.peers.delete(id)) return;
    if (hooks.onPointers) hooks.onPointers(id, null);
    if (id === st.host) electHost();
    changed();
  }
  function electHost() {
    const ids = [me, ...st.peers.keys()].sort();
    if (ids[0] === me) becomeHost(true); else st.host = null;
  }

  async function join(room) {
    if (st.connected || st.joining) await leave();
    st.joining = true; st.room = String(room); ready = false; sent = {}; changed();
    try {
      tx = await open(st.room, onMessage, () => leave());
    } catch (err) {
      st.joining = false; st.room = null; changed();
      throw err;
    }
    st.kind = tx.kind; st.connected = true; st.joining = false; st.host = null; st.peers.clear();
    send({ t: 'hello', info: hooks.info && hooks.info() });
    let tries = 0;
    const settle = () => {
      if (!st.connected || ready) return;
      if (st.peers.size === 0 || ++tries >= 4) {
        // Nobody answered, or nobody could say who presents: start presenting from this client's own state
        ready = true; remember(snapshot(allKeys())); becomeHost(st.peers.size > 0);
        if (st.peers.size > 0) pushAll();
      } else { send({ t: 'hello', info: hooks.info && hooks.info() }); timers.push(setTimeout(settle, T.hello)); }
    };
    timers.push(setTimeout(settle, T.hello));
    timers.push(setInterval(() => {
      send({ t: 'hb', host: isHost() ? me : null, info: hooks.info && hooks.info() });
      const limit = Date.now() - T.timeout;
      for (const [id, p] of [...st.peers]) if (p.seen < limit) drop(id);
      if (ready && !st.host) electHost();
    }, T.heartbeat));
    changed();
  }
  async function leave() {
    for (const t of timers) { clearTimeout(t); clearInterval(t); }
    timers = []; clearTimeout(modelTimer); clearTimeout(stateTimer); modelTimer = stateTimer = null; statePending = pendingModel = null;
    if (tx) { try { send({ t: 'bye' }); tx.close(); } catch { /* already closed */ } }
    for (const id of st.peers.keys()) if (hooks.onPointers) hooks.onPointers(id, null);
    tx = null; st.connected = false; st.joining = false; st.room = null; st.kind = null; st.host = null; st.peers.clear(); ready = false;
    changed();
  }

  /** Call after any local change of view state. Sends only what changed, and only when this client may control. */
  function publish() {
    if (!st.connected || !ready || applying) return;
    const cur = snapshot(allKeys()), patch = {};
    for (const k in cur) {
      const j = JSON.stringify(cur[k]);
      if (sent[k] === j) continue;
      const sliceKey = SLICE_KEYS.includes(k);
      if (!(isHost() || st.open)) continue; // followers never publish
      if (sliceKey && !st.sliceSync) continue;
      patch[k] = cur[k]; sent[k] = j;
    }
    if (!Object.keys(patch).length) return;
    const rate = st.kind === 'claude' ? 200 : T.stateMs;
    if (!rate) { send({ t: 's', patch }); return; }
    statePending = { ...(statePending || {}), ...patch };
    if (!stateTimer) stateTimer = setTimeout(() => { stateTimer = null; const p = statePending; statePending = null; if (p) send({ t: 's', patch: p }); }, rate);
  }
  /** Call while the model is being moved, and once more when it is released. */
  function publishModel(final = false) {
    if (!st.connected || !ready || !(isHost() || st.open) || !hooks.getModel) return;
    const gap = st.kind === 'claude' ? 200 : T.modelMs, now = Date.now();
    pendingModel = hooks.getModel();
    const flush = () => { modelTimer = null; if (pendingModel) { send({ t: 'm', model: pendingModel }); pendingModel = null; lastModel = Date.now(); } };
    if (final || now - lastModel >= gap) { clearTimeout(modelTimer); flush(); }
    else if (!modelTimer) modelTimer = setTimeout(flush, gap - (now - lastModel));
  }
  let lastPtr = 0;
  function publishPointers(rays) {
    if (!st.connected || !ready) return;
    const now = Date.now();
    if (now - lastPtr < (st.kind === 'claude' ? 250 : 100)) return;
    lastPtr = now; send({ t: 'p', rays });
  }
  function setConfig(cfg) {
    if (!isHost()) return;
    if ('sliceSync' in cfg) st.sliceSync = !!cfg.sliceSync;
    if ('open' in cfg) st.open = !!cfg.open;
    send({ t: 'cfg', sliceSync: st.sliceSync, open: st.open });
    if (st.sliceSync) { for (const k of SLICE_KEYS) delete sent[k]; publish(); }
    changed();
  }
  function requestModel() { if (st.connected && ready && !isHost()) send({ t: 'q' }); }
  function claimHost() { if (st.connected && ready) { becomeHost(true, true); pushAll(); } }

  return {
    id: me, state: st, join, leave, publish, publishModel, publishPointers, requestModel, setConfig, claimHost, can, isHost,
    isApplying: () => applying > 0, isReady: () => ready,
    count: () => (st.connected ? st.peers.size + 1 : 0),
  };
}
