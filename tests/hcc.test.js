const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./load');
const base = {n:'1',s1:'6',s2:'',s3:'',vi:'none',n1:false,m1:false,adj:false,ps:'0',bili:'0.9',alb:'3.8',inr:'1.1',asc:'1',he:'1',cpManual:'A',decomp:false,lt:false};
const run = (M, o) => { const s = Object.assign({}, base, o), t = M.tumor(s), cp = M.childPugh(s), a = M.bclcIntl(s, t, cp), b = M.bclcTw(s, t, cp); return {s, t, cp, a, b, j: M.ajcc(s, t), bd: M.burden(s, t), al: M.albi(s)}; };

for (const page of ['hcc/index.html', 'hcc-stage/index.html']) {
  test(page + '：BCLC 與 AJCC', () => {
    const M = load(page);
    const rows = [
      [{}, 'A', 'B', 'IB'], [{s1:'1.8'}, '0', '0', 'IA'], [{s1:'3'}, 'A', 'A', 'IB'],
      [{n:'3', s1:'2.5', s2:'2', s3:'1'}, 'A', 'A', 'II'], [{n:'3', s1:'4', s2:'2'}, 'B', 'B', 'II'],
      [{vi:'macro'}, 'C', 'C', 'II'], [{vi:'major', m1:true}, 'C', 'C', 'IVB'], [{n1:true, s1:'2'}, 'C', 'C', 'IVA'],
      [{ps:'3'}, 'D', 'D', 'IB'], [{bili:'4', alb:'2.4', inr:'2.5', asc:'3', he:'2'}, 'D', 'D', 'IB']
    ];
    for (const [o, intl, tw, aj] of rows) {
      const r = run(M, o);
      assert.equal(r.a.stage, intl, JSON.stringify(o)); assert.equal(r.b.stage, tw, JSON.stringify(o)); assert.equal(r.j.stage, aj, JSON.stringify(o));
    }
  });
}

test('兩個 HCC 頁面的分期邏輯一致', () => {
  const A = load('hcc/index.html'), B = load('hcc-stage/index.html');
  for (const n of ['1','2','3','5']) for (const s1 of ['1.5','3','4.5','6','8']) for (const vi of ['none','micro','macro','major']) for (const ps of ['0','1','2','3']) {
    const o = {n, s1, vi, ps, s2: n === '1' ? '' : '1.2'};
    const f = M => { const r = run(M, o); return JSON.stringify([r.t, r.cp, r.a, r.b, r.j, r.bd]); };
    assert.equal(f(A), f(B), JSON.stringify(o));
  }
});

test('HCC 英文報告摘要：一句、只用 ASCII', () => {
  const M = load('hcc/index.html');
  const E = o => { const r = run(M, o); return M.enSummary(r.s, r.t, r.cp, r.al, r.a, r.b, r.j, r.bd); };
  assert.equal(E({}), 'Solitary HCC, 6 cm, without vascular invasion or nodal/distant metastasis; BCLC stage A (2026 update; stage B by the Taiwan Cancer Registry 2019 version), AJCC 8th edition T1b N0 M0 (stage IB).');
  for (const o of [{}, {n:'3', s1:'4', s2:'2'}, {vi:'major', m1:true}, {n1:true}, {adj:true}]) {
    const t = E(o);
    assert.ok(!/[^\x20-\x7E]/.test(t), t);
    assert.equal((t.match(/\.(\s|$)/g) || []).length, 1, t);
  }
});

test('診斷標準：影像即可或需要切片', () => {
  const M = load('hcc/index.html');
  const S = (dxBg, dxSize, dxImg) => Object.fromEntries(M.dxcrit({dxBg, dxSize, dxImg}).map(g => [g.id, g.st]));
  let r = S('cir', 'ge1', 'typ');
  for (const k of ['aasld', 'easl', 'tlca', 'apasl', 'klca']) assert.equal(r[k], 'img', k + '：肝硬化、≥1 cm、典型表現應可用影像診斷');
  r = S('none', 'ge1', 'typ');
  for (const k of ['aasld', 'easl', 'tlca', 'klca']) assert.equal(r[k], 'bx', k + '：沒有危險因子要切片');
  assert.notEqual(r.apasl, 'img');
  r = S('hcv', 'ge1', 'typ');
  assert.equal(r.aasld, 'bx'); assert.equal(r.easl, 'bx'); assert.equal(r.tlca, 'img'); assert.equal(r.klca, 'img');
  r = S('cir', 'ge1', 'm');
  for (const k of ['aasld', 'easl', 'tlca', 'klca']) assert.equal(r[k], 'bx', k + '：LR-M 要切片');
  r = S('cir', 'ge1', 'tiv'); assert.equal(r.aasld, 'bx'); assert.equal(r.easl, 'bx');
  r = S('cir', 'ge1', 'atyp'); assert.equal(r.aasld, 'mdt'); assert.equal(r.easl, 'bx'); assert.equal(r.klca, 'mdt');
  r = S('cir', 'lt1', 'typ'); assert.equal(r.aasld, 'fu'); assert.equal(r.tlca, 'fu'); assert.equal(r.klca, 'fu'); assert.equal(r.apasl, 'img');
  r = S('prior', 'lt1', 'typ'); assert.equal(r.klca, 'img');
  // JSH 2021：對象是肝硬化與慢性 B、C 肝；典型表現直接依 HCC 治療
  assert.equal(S('cir', 'ge1', 'typ').jsh, 'img'); assert.equal(S('hbv', 'lt1', 'typ').jsh, 'img'); assert.equal(S('none', 'ge1', 'typ').jsh, 'mdt');
  assert.equal(S('cir', 'lt1', 'atyp').jsh, 'fu'); assert.equal(S('cir', 'ge1', 'atyp').jsh, 'mdt'); assert.equal(S('cir', 'ge1', 'm').jsh, 'mdt'); assert.equal(S('prior', 'ge1', 'typ').jsh, 'mdt');
  for (const bg of ['cir', 'hbv', 'hcv', 'prior', 'none']) for (const sz of ['ge1', 'lt1']) for (const im of ['typ', 'atyp', 'm', 'tiv']) {
    const L = M.dxcrit({dxBg: bg, dxSize: sz, dxImg: im});
    assert.equal(L.length, 6);
    for (const g of L) { assert.ok(['img', 'bx', 'mdt', 'fu'].includes(g.st)); assert.ok(g.head && g.src && g.pts.length >= 1, g.id); }
  }
});
