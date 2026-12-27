/* 電解質與酸鹼小幫手：計算核心（electrolyte/assets/calc.js）的數值檢查 */
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../electrolyte/assets/calc.js');
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, a + ' 應接近 ' + b);

test('酸鹼：陰離子間隙、校正、Δ/Δ、代償公式', () => {
  assert.equal(E.anionGap(138, 100, 8), 30);
  near(E.correctedAnionGap(30, 3.0), 32.5);
  near(E.deltaRatio(32.5, 8).ratio, 20.5 / 16);
  assert.equal(E.deltaCategory(32.5, 8), 'pure_hagma');
  assert.equal(E.deltaCategory(12, 10), 'none');
  assert.equal(E.deltaCategory(14, 10), 'mostly_nagma');
  assert.equal(E.deltaCategory(20, 10), 'hagma_nagma');
  assert.equal(E.deltaCategory(30, 20), 'hagma_metalk');
  assert.equal(E.deltaCategory(20, 26), 'hagma_metalk');
  assert.equal(E.wintersPaCO2(8), 20);
  near(E.metAlkPaCO2(34), 47);
  near(E.expectedPH(24, 40), 7.40, 0.01);
});

test('酸鹼：ABG 分類', () => {
  const r1 = E.acidBase({ ph: 7.18, pco2: 22, hco3: 8 });
  assert.deepEqual(r1.primary, ['metAcid']); assert.deepEqual(r1.secondary, []);
  const r2 = E.acidBase({ ph: 7.10, pco2: 35, hco3: 10 });
  assert.deepEqual(r2.primary, ['metAcid']); assert.deepEqual(r2.secondary, ['respAcid']);
  const r3 = E.acidBase({ ph: 7.25, pco2: 70, hco3: 30 });
  assert.deepEqual(r3.primary, ['respAcid']);
  const r4 = E.acidBase({ ph: 7.50, pco2: 46, hco3: 35 });
  assert.deepEqual(r4.primary, ['metAlk']); assert.deepEqual(r4.secondary, []);
  assert.equal(E.acidBase({ ph: 7.40, pco2: 40, hco3: 24 }).flag, 'normal');
  assert.equal(E.acidBase({ ph: 7.40, pco2: 25, hco3: 15 }).flag, 'mixedNormalPh');
  assert.equal(E.acidBase({ ph: 7.20, pco2: 40, hco3: 24 }).flag, 'inconsistent');
});

test('鈉與滲透壓', () => {
  near(E.serumOsm(140, 90, 14), 290);
  near(E.effectiveOsm(118, 110), 242.1, 0.1);
  near(E.correctedNa(125, 600), 133);
  near(E.correctedNa(125, 600, 2.4), 137);
  assert.equal(E.correctedNa(125, 90), 125);
  assert.equal(E.tbw(60, 'M', false), 36); assert.equal(E.tbw(60, 'F', false), 30);
  assert.equal(E.tbw(60, 'M', true), 30); assert.equal(E.tbw(60, 'F', true), 27);
  near(E.naChangePerLiter(118, 513, 0, 27), 14.11);
  near(E.naChangePerLiter(118, 154, 0, 27), 1.29);
  near(E.freeWaterDeficit(160, 30), 4.29);
  near(E.waterToLowerNa(160, 30, 10), 2);
  near(E.urinePlasmaElectrolyteRatio(55, 30, 118), 0.72);
});

test('鉀、鈣、鎂、磷與尿液指標', () => {
  near(E.ttkg(40, 3, 600, 300), 6.67);
  assert.equal(E.urineKCr(30, 100), 30);
  near(E.kDeficit(3.1), 300, 0.5); assert.equal(E.kDeficit(4.5), 0);
  near(E.correctedCa(13.2, 3.0), 14.0);
  near(E.fractionalExcretion(15, 132, 120, 2.1), 0.199, 0.001);
  near(E.fractionalExcretion(4, 1.0, 60, 0.9, 0.7), 8.57);
  assert.equal(E.urineAnionGap(40, 30, 50), 20);
  near(E.correctedCl(88, 136), 90.6, 0.1);
  near(E.toMgdl('ca', 2.5, 'mmol/L'), 10.02); assert.equal(E.toMgdl('ca', 9.4, 'mg/dL'), 9.4);
  near(E.fromMgdl('mg', 2.431, 'mmol/L'), 1); near(E.toMgdl('p', 1, 'mmol/L'), 3.097, 0.001);
});

test('首頁分級', () => {
  const c = (k, v) => { const r = E.classify(k, v); return r && r.dir + '/' + r.level; };
  assert.equal(c('na', 140), 'normal/ok'); assert.equal(c('na', 134), 'low/warn'); assert.equal(c('na', 124), 'low/crit');
  assert.equal(c('na', 146), 'high/warn'); assert.equal(c('na', 160), 'high/crit');
  assert.equal(c('k', 3.5), 'normal/ok'); assert.equal(c('k', 2.4), 'low/crit'); assert.equal(c('k', 5.1), 'high/warn'); assert.equal(c('k', 6.5), 'high/crit');
  assert.equal(c('cl', 90), 'low/warn'); assert.equal(c('hco3', 9), 'low/crit'); assert.equal(c('ca', 14), 'high/crit');
  assert.equal(c('mg', 1.0), 'low/crit'); assert.equal(c('p', 0.9), 'low/crit'); assert.equal(c('p', 9), 'high/warn');
  assert.equal(E.classify('na', NaN), null); assert.equal(E.classify('xx', 1), null);
});
