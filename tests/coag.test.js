/* 術前凝血與停藥查詢：藥物建議的抽查（SIR 2019 的藥不能走樣），以及 SIR 未列的 pentoxifylline */
const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./load.js');
const M = load('coag/index.html');
const D = id => M.DRUGS.find(d => d.id === id), A = (id, risk, crcl) => M.medAdvice(D(id), risk, crcl === undefined ? '' : crcl);

test('SIR 2019 的藥：停藥建議沒有變', () => {
  assert.equal(M.DRUGS.filter(d => !d.offGl).length, 20); assert.equal(M.DRUGS.length, 28);
  for (const d of M.DRUGS.filter(d => !d.offGl)) for (const r of ['low', 'high']) { const a = M.medAdvice(d, r, ''); assert.equal(a.src, null); assert.equal(a.tone, null); }
  assert.equal(A('warf', 'high').pill, '停 5 天'); assert.equal(A('warf', 'low').pill, 'INR ≤3.0');
  assert.equal(A('clop', 'high').pill, '停 5 天'); assert.equal(A('pras', 'high').pill, '停 7 天'); assert.equal(A('asa', 'high').pill, '停 3–5 天');
  assert.equal(A('asa', 'low').pill, '不需停藥'); assert.equal(A('asa', 'low').held, false); assert.ok(!A('asa', 'low').neutral);
  assert.equal(A('cilo', 'high').pill, '不需停藥'); assert.equal(A('cilo', 'high').held, false);
  assert.equal(A('apix', 'high', '60').pill, '停 4 劑'); assert.equal(A('apix', 'high', '40').pill, '停 6 劑'); assert.equal(A('apix', 'high', '20').pill, '指引未列');
  assert.equal(A('riva', 'high', '20').pill, '停 3 劑'); assert.equal(A('dabi', 'high', '40').pill, '停 6–8 劑'); assert.equal(A('fonda', 'high', '40').pill, '停 3–5 天');
  assert.equal(A('nsaid', 'high').neutral, true); assert.equal(A('nsaid', 'low').pill, '不需停藥'); assert.ok(!A('nsaid', 'low').neutral);
  assert.equal(A('cang', 'low').pill, '停藥後再做'); assert.equal(A('gpi', 'low').variants.length, 2);
  assert.equal(M.holdStart('2026-12-31', [5, 5]), '最晚 12/26（六） 起停藥');
});

test('SIR 2019 沒有列的藥：都標明依據，排在最後', () => {
  const ex = M.DRUGS.filter(d => d.offGl);
  assert.equal(ex.map(d => d.id).join(','), 'ptx,dipy,ticl,jpap,epa,herb,ssri,btk');
  assert.equal(M.DRUGS.slice(-8).every(d => d.offGl && d.cat === 'ex' && d.src), true);
  for (const d of ex) for (const r of ['low', 'high']) {
    const a = M.medAdvice(d, r, ''); assert.equal(a.src, d.src); assert.equal(a.gap, null); assert.ok(a.pill && a.variants.length === 1 && a.restart);
    assert.ok(!/undefined|null/.test(JSON.stringify([a.pill, a.variants.map(v => v.t), a.restart, a.notes])));
  }
  const P = (id, r) => A(id, r).pill, T = (id, r) => A(id, r).tone, days = id => D(id).high[0].days;
  assert.equal(P('ptx', 'low'), '不需停藥'); assert.equal(P('ptx', 'high'), '可不停'); assert.equal(T('ptx', 'high'), 'warn'); assert.equal(days('ptx'), undefined);
  assert.match(A('ptx', 'high').notes.join(''), /0\.4–0\.8 小時/); assert.match(A('ptx', 'high').variants[0].t, /停 1 天/);
  assert.equal(P('dipy', 'low'), '不需停藥'); assert.equal(P('dipy', 'high'), '停 1 天'); assert.deepEqual([...days('dipy')], [1, 1]);
  assert.equal(P('ticl', 'high'), '停 5–7 天'); assert.deepEqual([...days('ticl')], [5, 7]); assert.equal(P('ticl', 'low'), '不需停藥');
  assert.equal(P('jpap', 'high'), '停 1 天'); assert.equal(P('epa', 'high'), '可不停'); assert.equal(T('epa', 'high'), 'warn'); assert.equal(P('epa', 'low'), '不需停藥');
  assert.equal(P('herb', 'high'), '停 2 週'); assert.deepEqual([...days('herb')], [14, 14]); assert.equal(P('herb', 'low'), '沒有依據'); assert.equal(T('herb', 'low'), 'na');
  assert.equal(P('ssri', 'high'), '不需停藥'); assert.equal(A('ssri', 'high').held, false); assert.equal(P('ssri', 'low'), '不需停藥');
  assert.equal(P('btk', 'high'), '停 3–7 天'); assert.deepEqual([...days('btk')], [3, 7]); assert.equal(P('btk', 'low'), '依出血風險'); assert.equal(T('btk', 'low'), 'warn');
  assert.equal(A('dipy', 'high').held, true); assert.equal(T('dipy', 'high'), null);
  assert.equal(M.holdStart('2026-12-31', days('herb')), '最晚 12/17（四） 起停藥');
});
