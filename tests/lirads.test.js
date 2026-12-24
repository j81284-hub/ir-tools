/* LI-RADS：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('./load.js')('lirads/index.html');
const cell = o => M.tableCat(o.size, o.aphe, o).cat;

test('CT/MRI v2018 診斷表', () => {
  assert.equal(cell({size: 15, aphe: 'none'}), 3);
  assert.equal(cell({size: 25, aphe: 'none'}), 3);
  assert.equal(cell({size: 25, aphe: 'none', wo: true}), 4);
  assert.equal(cell({size: 25, aphe: 'none', wo: true, tg: true}), 4);
  assert.equal(cell({size: 8, aphe: 'nonrim'}), 3);
  assert.equal(cell({size: 8, aphe: 'nonrim', wo: true, cap: true}), 4);
  assert.equal(cell({size: 15, aphe: 'nonrim'}), 3);
  assert.equal(cell({size: 15, aphe: 'nonrim', cap: true}), 4, '10–19 mm 只有 capsule 是 LR-4');
  assert.equal(cell({size: 15, aphe: 'nonrim', wo: true}), 5, '10–19 mm 有 washout 是 LR-5');
  assert.equal(cell({size: 15, aphe: 'nonrim', tg: true}), 5, '10–19 mm 有 threshold growth 是 LR-5');
  assert.equal(cell({size: 25, aphe: 'nonrim'}), 4);
  assert.equal(cell({size: 25, aphe: 'nonrim', cap: true}), 5);
});

test('診斷分類：NC、TIV、LR-M、良性與 ancillary features', () => {
  assert.equal(M.dx({nc: true}).cat, 'NC');
  assert.equal(M.dx({tiv: true}).cat, 'TIV');
  assert.equal(M.dx({size: '25', aphe: 'rim'}).cat, 'M');
  assert.equal(M.dx({benign: '1'}).cat, 1);
  assert.equal(M.dx({benign: '2'}).cat, 2);
  assert.equal(M.dx({size: '25', aphe: 'nonrim', wo: true}).cat, 5);
  assert.equal(M.dx({size: '15', aphe: 'nonrim', cap: true, aDwi: true}).cat, 4, 'ancillary features 不能升到 LR-5');
  assert.equal(M.dx({size: '15', aphe: 'none', bStb: true}).cat, 2, '良性 ancillary feature 降一級');
  assert.equal(M.dx({size: '25', aphe: 'nonrim', wo: true, mInf: true}).cat, 5, '符合 LR-5 時非 targetoid 的 LR-M 特徵不改分類');
  assert.equal(M.dx({size: '12', aphe: 'nonrim', mInf: true}).cat, 'M');
  assert.equal(M.dx({aphe: 'nonrim'}).need, true, '沒填大小時不給分類');
});

test('治療後反應 TRA v2024（nonradiation）', () => {
  assert.equal(M.tra({core: 'non', tne: true}).cat, 'Nonevaluable');
  assert.equal(M.tra({core: 'non', enhN: 'no'}).cat, 'Nonviable');
  assert.equal(M.tra({core: 'non', enhN: 'yes'}).cat, 'Viable');
  assert.equal(M.tra({core: 'non', enhN: 'eq'}).cat, 'Equivocal');
  const up = M.tra({core: 'non', enhN: 'eq', trDwi: true});
  assert.equal(up.cat, 'Viable'); assert.equal(up.upgraded, true);
});
