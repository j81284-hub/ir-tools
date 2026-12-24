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

test('hcc/index.html：健保給付規定', () => {
  const M = load('hcc/index.html');
  const N = o => { const s = Object.assign({}, base, o), t = M.tumor(s), cp = M.childPugh(s), a = M.bclcIntl(s, t, cp), b = M.bclcTw(s, t, cp); return Object.fromEntries(M.nhi(s, t, cp, M.albi(s), a, b).map(g => [g.id, g])); };
  let g = N({});
  assert.equal(Object.keys(g).join(','), 'abl,gel,deb,haic,tki,io,second,hbv');
  assert.equal(g.abl.code, '特材 E210-4'); assert.equal(g.abl.st, 'ok'); assert.match(g.abl.head, /事前審查/);
  assert.equal(N({s1:'1.8'}).abl.code, '特材 E210-2'); assert.equal(N({s1:'2'}).abl.code, '特材 E210-3'); assert.equal(N({s1:'3.9'}).abl.code, '特材 E210-3'); assert.equal(N({s1:'4'}).abl.code, '特材 E210-4');
  assert.equal(N({n:'4', s1:'1.5'}).abl.st, 'bad'); assert.equal(N({n:'3', s1:'3', s2:'2', s3:'1'}).abl.st, 'ok'); assert.equal(N({n:'2', s1:'5', s2:'2'}).abl.st, 'bad');
  assert.equal(g.gel.st, 'ok');
  /* DEB：BCLC B、ALBI ≥2、最大直徑＋顆數 ≥11 */
  assert.equal(g.deb.st, 'bad');
  g = N({n:'5', s1:'7', s2:'3', s3:'2', bili:'1.5', alb:'3.2'}); assert.equal(g.deb.st, 'ok');
  g = N({n:'5', s1:'5.9', s2:'3', s3:'2', bili:'1.5', alb:'3.2'}); assert.equal(g.deb.st, 'bad');
  g = N({n:'5', s1:'7', s2:'3', s3:'2', bili:'', alb:''}); assert.equal(g.deb.st, 'na');
  g = N({n:'5', s1:'7', s2:'3', s3:'2', bili:'0.6', alb:'4.5'}); assert.equal(g.deb.st, 'bad');
  /* HAIC */
  assert.equal(N({}).haic.st, 'bad'); assert.equal(N({vi:'major'}).haic.st, 'na'); assert.equal(N({vi:'major', m1:true}).haic.st, 'bad');
  /* 第一線全身性治療 */
  g = N({}); assert.equal(g.tki.st, 'na'); assert.match(g.tki.head, /TACE 失敗/); assert.equal(g.io.st, 'na');
  g = N({m1:true}); assert.equal(g.tki.st, 'ok'); assert.equal(g.io.st, 'ok');
  g = N({n1:true, s1:'2'}); assert.equal(g.tki.st, 'ok');
  g = N({vi:'major'}); assert.equal(g.tki.st, 'na'); assert.match(g.tki.head, /請確認大血管侵犯/);
  g = N({m1:true, bili:'2.5', alb:'3.0', inr:'1.8'}); assert.equal(g.tki.st, 'bad'); assert.match(g.tki.head, /Child-Pugh B/); assert.equal(g.io.st, 'bad');
  g = N({m1:true, ps:'2'}); assert.equal(g.tki.st, 'ok'); assert.equal(g.io.st, 'bad'); assert.match(g.io.head, /ECOG 2/);
  for (const x of Object.values(N({m1:true}))) { assert.ok(x.head && x.code && x.rules.length, x.id); assert.ok(!JSON.stringify(x).includes('undefined'), x.id); assert.ok(['ok','bad','na','info'].includes(x.st), x.id); }
  assert.equal(M.nhi(base, null, {cls:'A'}, null, null, null).length, 0);
});
