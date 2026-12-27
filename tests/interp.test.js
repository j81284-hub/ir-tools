/* CT／MRI 判讀系列與 TACE 規劃（同一套引擎）：每個工具做隨機輸入掃描，另外抽幾條規則確認沒有走樣 */
const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./load.js');
const TOOLS = { 'tace': 'APP_TACE', 'liver-lesion': 'APP_LIVER', 'spleen-lesion': 'APP_SPLEEN', 'pancreas-lesion': 'APP_PANC', 'biliary': 'APP_BILI', 'endometrium-mr': 'APP_ENDO' };
const NUMS = ['', '0', '0.8', '2.5', '3', '5', '8', '11', '16.5', '40', 'x'];
const blank = A => { const B = {}; A.fields.forEach(f => { if (f.t === 'chks') f.items.forEach(a => B[a[0]] = false); else if (f.k) B[f.k] = f.d !== undefined ? f.d : (f.t === 'num' ? '' : f.o[0][0]); }); return B; };
let seed = 20261227; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

for (const [dir, app] of Object.entries(TOOLS)) test(dir + '：隨機輸入掃描', () => {
  const M = load(dir + '/index.html'), A = M[app], B = blank(A);
  assert.ok(A.name && A.folds.length >= 1 && A.foot.length >= 3 && A.demoNote);
  const demo = A.calc(Object.assign({}, B, A.demo));
  assert.ok(demo.main.big && demo.tiles.length === 3 && demo.gl.length >= 1 && demo.en.length > 20);
  for (let i = 0; i < 4000; i++) {
    const s = Object.assign({}, B);
    A.fields.forEach(f => { if (f.t === 'chks') f.items.forEach(a => s[a[0]] = rnd() < 0.2); else if (f.k) s[f.k] = f.t === 'num' ? NUMS[Math.floor(rnd() * NUMS.length)] : f.o[Math.floor(rnd() * f.o.length)][0]; });
    const r = A.calc(s), all = JSON.stringify([r.main, r.cards, r.tiles, r.dir, r.gl, r.en]);
    assert.ok(!/undefined|NaN|\[object|null|Infinity/.test(all), dir + ' ' + JSON.stringify(s));
    assert.ok(r.main.title && r.main.big && r.main.rows.length >= 2 && r.dir.short && r.dir.long.length > 8 && r.dir.sub, dir + ' ' + JSON.stringify(s));
    assert.ok(r.en.length > 20 && /[.]$/.test(r.en) && !/  |,,|\.\./.test(r.en), dir + ' ' + r.en);
    assert.equal(r.tiles.length, 3); r.tiles.forEach(t => assert.ok(t[0] && t[1]));
    for (const g of r.gl) assert.ok(g.id && g.name && g.year && g.head && g.basis && g.list.length && g.src, dir + ' ' + g.id);
  }
});

test('TACE 規劃：腫瘤負荷、適合度、劑量與微球對照表', () => {
  const M = load('tace/index.html'), A = M.APP_TACE, B = blank(A);
  const bur = (mx, n) => { const b = M.tcBurden({nmax: mx, nnum: n}); return b && [b.cat, b.milan]; };
  assert.deepEqual(bur('5', '1'), ['in7', true]); assert.deepEqual(bur('3', '4'), ['in7', false]); assert.deepEqual(bur('4.1', '3'), ['mid', false]); assert.deepEqual(bur('6.1', '5'), ['out', false]); assert.equal(bur('', '2'), null);
  const al = M.tcAlbi({bil: '0.9', alb: '3.8'}); assert.equal(Math.round(al.score * 100) / 100, -2.45); assert.equal(al.grade, 2);
  const S = o => Object.assign({}, B, {nmax: '4', nnum: '2'}, o), fit = o => M.tcFit(S(o)).lv, K = o => A.calc(S(o));
  assert.equal(fit({}), 'ok'); assert.equal(fit({nmax: '5', nnum: '3'}), 'rel'); assert.equal(fit({nmax: '8', nnum: '5'}), 'no'); assert.equal(fit({nmax: '', nnum: ''}), 'need');
  for (const o of [{prior: 'ref'}, {ehs: true}, {pattern: 'conf'}, {pattern: 'inf'}, {dissem: true}, {pv: 'vp4'}, {cp: 'c'}, {ecog: 'gt2'}]) assert.equal(fit(o), 'no', JSON.stringify(o));
  for (const o of [{cp: 'b89'}, {pv: 'vp3'}]) assert.equal(fit(o), 'rel');
  const row = (o, k) => [].concat(K(o).cards[1].rows.find(x => x[0] === k)[1]).join('|');
  assert.match(row({tech: 'deb', nmax: '4.5', nnum: '1'}, 'Doxorubicin'), /最多 75 mg，載在 1 瓶/); assert.match(row({tech: 'deb'}, 'Doxorubicin'), /最多 150 mg，載在 2 瓶/);
  assert.match(row({tech: 'deb', nmax: '2.9', nnum: '1'}, '顆粒大小'), /70–150 μm/); assert.match(row({tech: 'deb', shunt: true}, '顆粒大小'), /先用 Gelfoam/);
  assert.match(row({tech: 'ct', sel: 'lobar'}, '終點'), /SACE II–III/); assert.match(row({tech: 'ct', ht: '165', wt: '62'}, '化療藥'), /約 17–84 mg/);
  assert.equal(K({tech: 'ct'}).cards.length, 2); const T = K({tech: 'deb', brand: 'hepa'}).cards[2];
  assert.ok(T.tbl && T.hi === 2 && T.head.length === 5 && T.body.length === 7 && /不是指引建議/.test(T.note));
  assert.equal(K({}).gl.map(g => g.id).join(','), 'tlca,ct,deb,klca');
});

test('膽道判讀：息肉門檻與膽管擴張', () => {
  const M = load('biliary/index.html'), B = blank(M.APP_BILI);
  const Eu = o => M.blPolypEu(Object.assign({}, B, {asian: 'no'}, o)).act, Ac = o => M.blPolypAcr(Object.assign({}, B, o)).act;
  assert.equal(Eu({psize: '10'}), 'op'); assert.equal(Eu({psize: '7'}), 'fu'); assert.equal(Eu({psize: '7', age: '61'}), 'op'); assert.equal(Eu({psize: '7', asian: 'yes'}), 'op');
  assert.equal(Eu({psize: '5'}), 'none'); assert.equal(Eu({psize: '5', psc: true}), 'fu'); assert.equal(Eu({psize: '4', grow: 'g2'}), 'mdt');
  assert.equal(Ac({psize: '6'}), 'none'); assert.equal(Ac({psize: '7'}), 'fu'); assert.equal(Ac({psize: '10'}), 'op');
  const D = o => M.blDil(Object.assign({}, B, o)).act;
  assert.equal(D({duct: '6'}), 'norm'); assert.equal(D({duct: '7'}), 'labs'); assert.equal(D({duct: '10', chole: 'yes'}), 'norm'); assert.equal(D({duct: '8', labs: 'ok'}), 'none'); assert.equal(D({duct: '8', labs: 'abn'}), 'eval');
});

test('子宮內膜判讀：內膜增厚與影像期別', () => {
  const M = load('endometrium-mr/index.html'), B = blank(M.APP_ENDO);
  const I = o => M.enInc(Object.assign({}, B, {mode: 'inc'}, o)).act;
  assert.equal(I({meno: 'post', thick: '11'}), 'gyn'); assert.equal(I({meno: 'post', mod: 'ct', thick: '8'}), 'us'); assert.equal(I({meno: 'post', mod: 'mri', thick: '8'}), 'none');
  assert.equal(I({meno: 'post', mod: 'mri', thick: '7', rf: true}), 'cons'); assert.equal(I({meno: 'pre', thick: '16'}), 'none'); assert.equal(I({meno: 'pre', thick: '16.5'}), 'us'); assert.equal(I({meno: 'pre', thick: '3', bleed: true}), 'gyn');
  const S = o => { const r = M.enStage(Object.assign({}, B, o)); return [r.f09, r.f23]; };
  assert.deepEqual(S({hist: 'low', mi: 'lt50'}), ['IA', 'IA2']); assert.deepEqual(S({hist: 'low', mi: 'ge50'}), ['IB', 'IB']); assert.deepEqual(S({hist: 'high', mi: 'lt50'}), ['IA', 'IIC']);
  assert.deepEqual(S({hist: 'low', mi: 'lt50', cx: true}), ['II', 'IIA']); assert.deepEqual(S({hist: 'low', adnexa: true}), ['IIIA', 'IIIA1']); assert.deepEqual(S({hist: 'low', pperit: true}), ['IVB', 'IIIB2']);
  assert.deepEqual(S({hist: 'low', nodes: 'pa'}), ['IIIC2', 'IIIC2']); assert.deepEqual(S({hist: 'low', mucosa: true}), ['IVA', 'IVA']); assert.deepEqual(S({hist: 'low', dist: true}), ['IVB', 'IVC']);
});
