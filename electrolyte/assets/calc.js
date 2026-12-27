/*
 * 電解質與酸鹼小幫手 — 計算核心（純函式，無 DOM）
 * 瀏覽器：window.Elyte；Node：require('./assets/calc.js')
 * 單位：Na/K/Cl/HCO3 mmol/L；Glu/BUN/Cr/Ca/Mg/P mg/dL；Alb g/dL；Osm mOsm/kg
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Elyte = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 1 mmol/L 等於多少 mg/dL
  const MGDL_PER_MMOL = { ca: 4.008, mg: 2.431, p: 3.097 };
  const AG_NORMAL = 12;
  const HCO3_NORMAL = 24;

  const toMgdl = (kind, value, unit) =>
    unit === 'mmol/L' ? value * MGDL_PER_MMOL[kind] : value;
  const fromMgdl = (kind, value, unit) =>
    unit === 'mmol/L' ? value / MGDL_PER_MMOL[kind] : value;

  /* ---------- 酸鹼 ---------- */
  const anionGap = (na, cl, hco3) => na - cl - hco3;
  // 白蛋白每低 1 g/dL，AG 約少 2.5
  const correctedAnionGap = (ag, alb) => ag + 2.5 * (4 - alb);

  function deltaRatio(agc, hco3) {
    const dAG = agc - AG_NORMAL;
    const dHCO3 = HCO3_NORMAL - hco3;
    return { dAG, dHCO3, ratio: dHCO3 > 0 ? dAG / dHCO3 : null };
  }

  function deltaCategory(agc, hco3) {
    if (agc <= AG_NORMAL) return 'none';
    const { ratio } = deltaRatio(agc, hco3);
    if (ratio === null) return 'hagma_metalk';
    if (ratio < 0.4) return 'mostly_nagma';
    if (ratio < 0.8) return 'hagma_nagma';
    if (ratio <= 2) return 'pure_hagma';
    return 'hagma_metalk';
  }

  // Winter's formula：代謝性酸中毒時預期的 PaCO2（±2）
  const wintersPaCO2 = (hco3) => 1.5 * hco3 + 8;
  // 代謝性鹼中毒時預期的 PaCO2（±5）
  const metAlkPaCO2 = (hco3) => 0.7 * (hco3 - 24) + 40;
  // Henderson–Hasselbalch：用 HCO3 與 PaCO2 回推 pH，檢查數值是否吻合
  const expectedPH = (hco3, pco2) => 6.1 + Math.log10(hco3 / (0.03 * pco2));

  function acidBase({ ph, pco2, hco3 }) {
    const lowH = hco3 < 22, highH = hco3 > 26, lowC = pco2 < 35, highC = pco2 > 45;
    const out = { primary: [], secondary: [], expected: null, timing: null, flag: null };

    if (ph < 7.35) {
      if (lowH) out.primary.push('metAcid');
      if (highC) out.primary.push('respAcid');
      if (!out.primary.length) out.flag = 'inconsistent';
    } else if (ph > 7.45) {
      if (highH) out.primary.push('metAlk');
      if (lowC) out.primary.push('respAlk');
      if (!out.primary.length) out.flag = 'inconsistent';
    } else if (lowH && lowC) {
      out.primary.push('metAcid', 'respAlk'); out.flag = 'mixedNormalPh';
    } else if (highH && highC) {
      out.primary.push('metAlk', 'respAcid'); out.flag = 'mixedNormalPh';
    } else if (!lowH && !highH && !lowC && !highC) {
      out.flag = 'normal';
    } else {
      // pH 正常但只有一項輕微偏離
      if (lowH) out.primary.push('metAcid');
      else if (highH) out.primary.push('metAlk');
      else if (highC) out.primary.push('respAcid');
      else if (lowC) out.primary.push('respAlk');
      out.flag = 'mild';
    }

    if (out.primary.length === 1 && out.flag !== 'mild') {
      const p = out.primary[0];
      if (p === 'metAcid') {
        const e = wintersPaCO2(hco3);
        out.expected = { type: 'pco2', lo: e - 2, hi: e + 2 };
        if (pco2 > e + 2) out.secondary.push('respAcid');
        else if (pco2 < e - 2) out.secondary.push('respAlk');
      } else if (p === 'metAlk') {
        const e = metAlkPaCO2(hco3);
        out.expected = { type: 'pco2', lo: e - 5, hi: e + 5 };
        if (pco2 > e + 5) out.secondary.push('respAcid');
        else if (pco2 < e - 5) out.secondary.push('respAlk');
      } else if (p === 'respAcid') {
        const d = pco2 - 40;
        const acute = 24 + 0.1 * d, chronicLo = 24 + 0.35 * d, chronicHi = 24 + 0.5 * d;
        out.expected = { type: 'hco3', acute, chronicLo, chronicHi };
        if (hco3 < acute - 2) out.secondary.push('metAcid');
        else if (hco3 > chronicHi + 2) out.secondary.push('metAlk');
        else out.timing = Math.abs(hco3 - acute) <= Math.abs(hco3 - chronicLo) ? 'acute' : 'chronic';
      } else if (p === 'respAlk') {
        const d = 40 - pco2;
        const acute = 24 - 0.2 * d, chronicHi = 24 - 0.4 * d, chronicLo = 24 - 0.5 * d;
        out.expected = { type: 'hco3', acute, chronicLo, chronicHi };
        if (hco3 < chronicLo - 2) out.secondary.push('metAcid');
        else if (hco3 > acute + 2) out.secondary.push('metAlk');
        else out.timing = Math.abs(hco3 - acute) <= Math.abs(hco3 - chronicHi) ? 'acute' : 'chronic';
      }
    }
    return out;
  }

  /* ---------- 滲透壓 ---------- */
  const serumOsm = (na, glu, bun) => 2 * na + (glu || 0) / 18 + (bun || 0) / 2.8;
  const effectiveOsm = (na, glu) => 2 * na + (glu || 0) / 18;
  const osmGap = (measured, calculated) => measured - calculated;

  /* ---------- 鈉 ---------- */
  // 高血糖時的校正鈉：血糖每高 100 mg/dL，鈉加 1.6（Katz）或 2.4（Hillier）
  const correctedNa = (na, glu, factor = 1.6) =>
    glu > 100 ? na + (factor * (glu - 100)) / 100 : na;

  // 全身水量 TBW（公升）
  function tbw(weight, sex, elderly) {
    const frac = sex === 'F' ? (elderly ? 0.45 : 0.5) : (elderly ? 0.5 : 0.6);
    return weight * frac;
  }

  // Adrogué–Madias：輸 1 公升輸液後，血鈉預估變化
  const naChangePerLiter = (sNa, infNa, infK, tbwL) => (infNa + infK - sNa) / (tbwL + 1);
  // 自由水缺乏量（公升）
  const freeWaterDeficit = (na, tbwL, target = 140) => tbwL * (na / target - 1);
  // 要把血鈉降 drop mmol/L 需要的自由水（公升）
  const waterToLowerNa = (na, tbwL, drop) => tbwL * (na / (na - drop) - 1);
  // Furst 尿液／血漿電解質比
  const urinePlasmaElectrolyteRatio = (uNa, uK, sNa) => (uNa + uK) / sNa;

  /* ---------- 鉀 ---------- */
  const ttkg = (uK, sK, uOsm, sOsm) => (uK / sK) / (uOsm / sOsm);
  // 尿鉀／尿肌酸酐（mEq/g Cr）；uCr 單位 mg/dL
  const urineKCr = (uK, uCrMgdl) => uK / (uCrMgdl / 100);
  // 粗估缺鉀量（mmol）：每低 0.3 mmol/L 約缺 100 mmol
  const kDeficit = (k, target = 4.0) => Math.max(0, ((target - k) / 0.3) * 100);

  /* ---------- 鈣、鎂、磷、尿液 ---------- */
  const correctedCa = (caMgdl, alb) => caMgdl + 0.8 * (4 - alb);
  // 排泄分率（%）；鎂只有約 70% 可被過濾，filterFrac = 0.7
  const fractionalExcretion = (uX, sX, uCr, sCr, filterFrac = 1) =>
    ((uX * sCr) / (filterFrac * sX * uCr)) * 100;
  const urineAnionGap = (uNa, uK, uCl) => uNa + uK - uCl;
  // 依鈉校正的氯（排除單純水分多寡造成的變化）
  const correctedCl = (cl, na) => (cl * 140) / na;

  /* ---------- 首頁分級 ---------- */
  const RANGES = {
    na:   { critLo: 125, lo: 135, hi: 145, critHi: 160 },
    k:    { critLo: 2.5, lo: 3.5, hi: 5.0, critHi: 6.5 },
    cl:   { critLo: -Infinity, lo: 98, hi: 107, critHi: Infinity },
    hco3: { critLo: 10, lo: 22, hi: 26, critHi: 40 },
    ca:   { critLo: 7.5, lo: 8.5, hi: 10.5, critHi: 14 },
    mg:   { critLo: 1.2, lo: 1.7, hi: 2.6, critHi: 4.8 },
    p:    { critLo: 1.0, lo: 2.5, hi: 4.5, critHi: Infinity },
  };

  function classify(kind, value) {
    const r = RANGES[kind];
    if (!r || typeof value !== 'number' || !isFinite(value)) return null;
    if (value < r.critLo) return { dir: 'low', level: 'crit' };
    if (value < r.lo) return { dir: 'low', level: 'warn' };
    if (value >= r.critHi) return { dir: 'high', level: 'crit' };
    if (value > r.hi) return { dir: 'high', level: 'warn' };
    return { dir: 'normal', level: 'ok' };
  }

  return {
    MGDL_PER_MMOL, AG_NORMAL, HCO3_NORMAL, RANGES,
    toMgdl, fromMgdl,
    anionGap, correctedAnionGap, deltaRatio, deltaCategory,
    wintersPaCO2, metAlkPaCO2, expectedPH, acidBase,
    serumOsm, effectiveOsm, osmGap,
    correctedNa, tbw, naChangePerLiter, freeWaterDeficit, waterToLowerNa,
    urinePlasmaElectrolyteRatio,
    ttkg, urineKCr, kDeficit,
    correctedCa, fractionalExcretion, urineAnionGap, correctedCl,
    classify,
  };
});
