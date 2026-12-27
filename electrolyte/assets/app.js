/* 電解質與酸鹼小幫手 — 介面與判讀文字。計算都在 calc.js。 */
(function () {
  'use strict';
  const E = window.Elyte;
  const KEY = 'elyte-helper-v1';
  let S = {};

  /* ---------- 狀態：只存在這個分頁（sessionStorage），關掉就清空 ---------- */
  function load(hot) {
    if (hot && typeof hot === 'object' && Object.keys(hot).length) { S = hot; return; }
    try { S = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { S = {}; }
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 無法儲存時照常運作 */ } }

  const n = (id) => {
    const v = S[id];
    if (v === '' || v == null || typeof v === 'boolean') return null;
    const x = parseFloat(v);
    return isFinite(x) ? x : null;
  };
  const on = (id) => S[id] === true;
  const sel = (id, d) => S[id] || d;
  const fx = (x, d = 1) => (x == null || !isFinite(x)) ? '—' : String(Number(x.toFixed(d)));
  const unitOf = (kind) => S[kind + 'Unit'] || 'mg/dL';
  const mgdl = (kind, id) => { const v = n(id); return v == null ? null : E.toMgdl(kind, v, unitOf(kind)); };
  const both = (kind, v) => `${fx(v, 1)} mg/dL（${fx(v / E.MGDL_PER_MMOL[kind], 2)} mmol/L）`;

  /* ---------- 結果區塊 ---------- */
  const st = (level, title, text) => ({ t: 'status', level, title, text });
  const rows = (title, list, note) => ({ t: 'rows', title, list, note });
  const steps = (title, items, level) => ({ t: 'steps', title, items: items.filter(Boolean), level });
  const formula = (items) => ({ t: 'formula', items });

  /* ---------- 欄位定義（同一個 id 在各頁共用數值） ---------- */
  const F = {
    na: { zh: '血鈉', en: 'Na⁺', unit: 'mmol/L', ph: '140' },
    k: { zh: '血鉀', en: 'K⁺', unit: 'mmol/L', ph: '4.0' },
    cl: { zh: '血氯', en: 'Cl⁻', unit: 'mmol/L', ph: '103' },
    hco3: { zh: '碳酸氫根', en: 'HCO₃⁻', unit: 'mmol/L', ph: '24' },
    ph: { zh: '酸鹼值', en: 'pH', unit: '', ph: '7.40' },
    pco2: { zh: '二氧化碳分壓', en: 'PaCO₂', unit: 'mmHg', ph: '40' },
    alb: { zh: '白蛋白', en: 'Albumin', unit: 'g/dL', ph: '4.0' },
    glu: { zh: '血糖', en: 'Glucose', unit: 'mg/dL', ph: '100' },
    bun: { zh: '尿素氮', en: 'BUN', unit: 'mg/dL', ph: '14' },
    scr: { zh: '血清肌酸酐', en: 'Serum Cr', unit: 'mg/dL', ph: '1.0' },
    mosm: { zh: '實測血清滲透壓', en: 'Serum Osm', unit: 'mOsm/kg', ph: '290' },
    wt: { zh: '體重', en: 'Weight', unit: 'kg', ph: '60' },
    sex: { type: 'sel', zh: '性別', en: 'Sex', options: [['M', '男 Male'], ['F', '女 Female']] },
    old: { type: 'chk', zh: '65 歲以上', en: 'Elderly' },
    uosm: { zh: '尿液滲透壓', en: 'Urine Osm', unit: 'mOsm/kg', ph: '500' },
    una: { zh: '尿鈉', en: 'Urine Na', unit: 'mmol/L', ph: '40' },
    uk: { zh: '尿鉀', en: 'Urine K', unit: 'mmol/L', ph: '30' },
    ucl: { zh: '尿氯', en: 'Urine Cl', unit: 'mmol/L', ph: '50' },
    ucr: { zh: '尿肌酸酐', en: 'Urine Cr', unit: 'mg/dL', ph: '100' },
    uun: { zh: '尿液尿素氮', en: 'Urine urea N', unit: 'mg/dL', ph: '300' },
    sx: { type: 'sel', zh: '症狀', en: 'Symptoms', options: [
      ['none', '沒有明顯症狀'], ['mod', '中度：噁心、頭痛、意識混亂'], ['severe', '嚴重：嘔吐、抽搐、昏迷、呼吸窘迫']] },
    dur: { type: 'sel', zh: '發生多久', en: 'Duration', options: [['chronic', '超過 48 小時或不確定'], ['acute', '確定在 48 小時內']] },
    vol: { type: 'sel', zh: '體液狀態', en: 'Volume status', options: [
      ['unk', '不確定'], ['hypo', '脫水、低血容'], ['eu', '看起來正常'], ['hyper', '水腫、腹水']] },
    ods: { type: 'chk', zh: 'ODS 高風險：Na ≤ 105、低血鉀、酗酒、營養不良、肝病', en: 'High ODS risk' },
    ecg: { type: 'chk', zh: '心電圖有變化', en: 'ECG changes' },
    sxk: { type: 'chk', zh: '肌肉無力、麻痺或心律不整', en: 'Symptomatic' },
    renal: { type: 'chk', zh: '腎功能不全或少尿', en: 'Renal impairment' },
    caUnit: { type: 'sel', zh: '鈣的單位', en: 'Unit', options: [['mg/dL', 'mg/dL'], ['mmol/L', 'mmol/L']], rerender: true },
    ca: { zh: '總血鈣', en: 'Total Ca', unit: () => unitOf('ca'), ph: () => unitOf('ca') === 'mmol/L' ? '2.35' : '9.4' },
    ica: { zh: '游離鈣', en: 'Ionized Ca', unit: 'mmol/L', ph: '1.20' },
    pth: { zh: '副甲狀腺素', en: 'Intact PTH', unit: 'pg/mL', ph: '40' },
    sxca: { type: 'chk', zh: '手足痙攣、抽搐、喉痙攣或 QT 延長', en: 'Symptomatic' },
    mgUnit: { type: 'sel', zh: '鎂的單位', en: 'Unit', options: [['mg/dL', 'mg/dL'], ['mmol/L', 'mmol/L']], rerender: true },
    mg: { zh: '血鎂', en: 'Mg²⁺', unit: () => unitOf('mg'), ph: () => unitOf('mg') === 'mmol/L' ? '0.85' : '2.0' },
    umg: { zh: '尿鎂（與血鎂同單位）', en: 'Urine Mg', unit: () => unitOf('mg'), ph: '' },
    sxmg: { type: 'chk', zh: 'Torsades de pointes、抽搐或嚴重心律不整', en: 'Symptomatic' },
    pUnit: { type: 'sel', zh: '磷的單位', en: 'Unit', options: [['mg/dL', 'mg/dL'], ['mmol/L', 'mmol/L']], rerender: true },
    p: { zh: '血磷', en: 'Phosphate', unit: () => unitOf('p'), ph: () => unitOf('p') === 'mmol/L' ? '1.1' : '3.5' },
    up: { zh: '尿磷（與血磷同單位）', en: 'Urine P', unit: () => unitOf('p'), ph: '' },
    sxp: { type: 'chk', zh: '肌無力、呼吸衰竭、橫紋肌溶解或使用呼吸器', en: 'Symptomatic' },
  };

  /* =====================================================================
   * 酸鹼
   * ===================================================================== */
  const NAME = {
    metAcid: '代謝性酸中毒 <i>metabolic acidosis</i>',
    metAlk: '代謝性鹼中毒 <i>metabolic alkalosis</i>',
    respAcid: '呼吸性酸中毒 <i>respiratory acidosis</i>',
    respAlk: '呼吸性鹼中毒 <i>respiratory alkalosis</i>',
  };
  const DELTA = {
    mostly_nagma: ['AG 略高，但以高氯性酸中毒為主',
      'Δ/Δ &lt; 0.4：HCO₃⁻ 掉的量遠多於 AG 升的量，主要是正常陰離子間隙代謝性酸中毒（NAGMA）。'],
    hagma_nagma: ['HAGMA 合併 NAGMA',
      'Δ/Δ 0.4–0.8：除了高陰離子間隙代謝性酸中毒（HAGMA），還多掉了一些 HCO₃⁻。常見於 DKA 合併腹瀉或大量生理食鹽水，以及腎衰竭。'],
    pure_hagma: ['單純高陰離子間隙代謝性酸中毒 <i>HAGMA</i>',
      'Δ/Δ 0.8–2：AG 上升和 HCO₃⁻ 下降大致成比例。乳酸中毒約 1.6，DKA 較接近 1。'],
    hagma_metalk: ['HAGMA 合併代謝性鹼中毒',
      'Δ/Δ &gt; 2 或 HCO₃⁻ 沒有跟著掉：HCO₃⁻ 比預期高，代表同時有代謝性鹼中毒（嘔吐、利尿劑），或原本就有慢性 CO₂ 滯留。實際的酸中毒比 pH 看起來嚴重。'],
  };

  function cAcid() {
    const out = [];
    const ph = n('ph'), pco2 = n('pco2'), h = n('hco3'), na = n('na'), cl = n('cl'), alb = n('alb');
    const found = new Set();

    if (ph != null && pco2 != null && h != null && pco2 > 0 && h > 0) {
      const r = E.acidBase({ ph, pco2, hco3: h });
      const eph = E.expectedPH(h, pco2);
      if (Math.abs(eph - ph) > 0.06) {
        out.push(st('info', '三個數值不太吻合',
          `用 HCO₃⁻ 和 PaCO₂ 回推的 pH 約 ${fx(eph, 2)}，和輸入的 ${fx(ph, 2)} 有落差。請確認數值來自同一次動脈血液氣體分析（ABG）。`));
      }
      if (r.flag === 'normal') {
        out.push(st('ok', '酸鹼值正常', 'pH、PaCO₂、HCO₃⁻ 都在正常範圍。仍建議看陰離子間隙（anion gap），因為兩種異常可能互相抵銷。'));
      } else if (r.flag === 'inconsistent') {
        out.push(st('info', '無法分類', 'pH 偏離，但 PaCO₂ 與 HCO₃⁻ 的方向對不上，請重新確認數值。'));
      } else {
        r.primary.concat(r.secondary).forEach((x) => found.add(x));
        const lvl = (ph < 7.2 || ph > 7.6) ? 'crit' : 'warn';
        let text;
        if (r.flag === 'mixedNormalPh') {
          text = 'pH 看起來正常，但 PaCO₂ 與 HCO₃⁻ 同時偏離，代表兩種異常互相抵銷（混合型）。';
        } else if (r.flag === 'mild') {
          text = 'pH 還在正常範圍，屬於輕微或已經代償的變化。';
        } else if (r.primary.length === 2) {
          text = '兩個同方向的異常同時存在，所以 pH 偏離特別明顯。';
        } else if (r.expected.type === 'pco2') {
          text = `身體代償後，PaCO₂ 預期落在 ${fx(r.expected.lo)}–${fx(r.expected.hi)} mmHg，實際是 ${fx(pco2)}。`;
          text += r.secondary.length
            ? `實際值${pco2 > r.expected.hi ? '偏高' : '偏低'}，表示另外合併${NAME[r.secondary[0]]}。`
            : '代償適當，屬於單純型。';
        } else {
          const lo = Math.min(r.expected.chronicLo, r.expected.chronicHi), hi = Math.max(r.expected.chronicLo, r.expected.chronicHi);
          text = `HCO₃⁻ 預期值：急性約 ${fx(r.expected.acute)}，慢性約 ${fx(lo)}–${fx(hi)} mmol/L，實際是 ${fx(h)}。`;
          text += r.secondary.length
            ? `超出代償範圍，表示另外合併${NAME[r.secondary[0]]}。`
            : (r.timing === 'acute' ? '比較像急性（腎臟還來不及代償）。' : '比較像慢性（腎臟已經代償）。');
        }
        out.push(st(lvl, r.primary.map((x) => NAME[x]).join(' ＋ '), text));
      }
    }

    if (na != null && cl != null && h != null) {
      const ag = E.anionGap(na, cl, h);
      const agc = alb != null ? E.correctedAnionGap(ag, alb) : ag;
      const list = [['陰離子間隙 <i>Anion gap</i>', fx(ag), 'Na − Cl − HCO₃，正常約 8–12', ag > 12 ? 'warn' : 'ok']];
      if (alb != null && alb < 4) list.push(['白蛋白校正後的 AG', fx(agc), '低白蛋白會讓 AG 假性偏低', agc > 12 ? 'warn' : 'ok']);
      const cat = E.deltaCategory(agc, h);
      if (cat !== 'none') {
        const d = E.deltaRatio(agc, h);
        list.push(['Δ/Δ <i>delta ratio</i>', d.ratio == null ? '—' : fx(d.ratio, 2), `ΔAG ${fx(d.dAG)} ÷ ΔHCO₃ ${fx(d.dHCO3)}`, 'info']);
      }
      out.push(rows('陰離子間隙', list));
      if (cat !== 'none') {
        found.add('hagma');
        if (cat === 'mostly_nagma' || cat === 'hagma_nagma') found.add('nagma');
        if (cat === 'hagma_metalk') found.add('metAlk');
        out.push(st('warn', DELTA[cat][0], DELTA[cat][1]));
      } else if (found.has('metAcid')) {
        found.add('nagma');
        out.push(st('warn', '正常陰離子間隙代謝性酸中毒 <i>NAGMA</i>', 'AG 沒有升高，酸中毒來自 HCO₃⁻ 流失或氯太多（高氯性）。'));
      }
    } else if (found.has('metAcid')) {
      out.push(st('info', '再輸入血鈉與血氯', '有了 Na 和 Cl 就能算陰離子間隙，分辨是哪一類代謝性酸中毒。'));
    }

    const glu = n('glu'), mosm = n('mosm');
    if (na != null && glu != null) {
      const calc = E.serumOsm(na, glu, n('bun'));
      const list = [['計算滲透壓', `${fx(calc, 0)} mOsm/kg`, '2×Na + Glu/18 + BUN/2.8']];
      if (mosm != null) {
        const gap = E.osmGap(mosm, calc);
        list.push(['滲透壓間隙 <i>Osmolar gap</i>', fx(gap, 0), '實測 − 計算，正常 &lt; 10', gap > 10 ? 'warn' : 'ok']);
        out.push(rows('滲透壓', list));
        if (gap > 10) out.push(st('warn', '滲透壓間隙偏高', '血中有沒算到的小分子：甲醇、乙二醇（ethylene glycol）、酒精、丙二醇、mannitol。合併 HAGMA 時要懷疑毒性醇類中毒。'));
      } else out.push(rows('滲透壓', list));
    }

    const una = n('una'), uk = n('uk'), ucl = n('ucl');
    if (una != null && uk != null && ucl != null) {
      const uag = E.urineAnionGap(una, uk, ucl);
      out.push(rows('尿液陰離子間隙 <i>Urine anion gap</i>', [
        ['UAG', fx(uag, 0), '尿 Na + 尿 K − 尿 Cl', 'info'],
      ], uag < 0
        ? '負值：腎臟有正常排出 NH₄⁺，HCO₃⁻ 是從腸道流失（腹瀉）。'
        : '正值：腎臟排酸不良，考慮腎小管酸中毒（RTA）或慢性腎臟病。只在 NAGMA 時有意義。'));
    }

    if (found.has('hagma')) {
      out.push(steps('高陰離子間隙酸中毒：找原因並治療', [
        '驗乳酸（lactate）、酮體（ketone）、血糖、BUN／Cr',
        '<b>乳酸中毒</b>：復甦、控制感染源、改善灌流',
        '<b>酮酸中毒</b>：DKA 給 insulin、輸液、補鉀；酒精性或飢餓性給葡萄糖與 thiamine',
        '<b>尿毒症</b> uremia：評估透析',
        '原因不明：算滲透壓間隙，查 salicylate、甲醇、乙二醇；懷疑毒性醇類給 fomepizole 並聯絡透析',
        'NaHCO₃ 不是常規：pH &lt; 7.1，或 pH &lt; 7.2 合併急性腎損傷時可考慮',
      ]));
    }
    if (found.has('nagma')) {
      out.push(steps('正常陰離子間隙酸中毒：找原因並治療', [
        '常見原因：腹瀉、大量 0.9% NaCl、腎小管酸中毒（RTA）、慢性腎臟病早期、acetazolamide',
        '驗尿液陰離子間隙（UAG）分辨腸道流失或腎臟排酸不良',
        '輸液改用平衡晶體溶液 balanced crystalloid（lactated Ringer’s、Plasma-Lyte）',
        'DKA 治療後期 AG 已關但 HCO₃⁻ 仍低，是高氯性酸中毒，不必繼續加 insulin',
        '嚴重或 RTA：補 NaHCO₃ 或檸檬酸鉀（potassium citrate）',
      ]));
    }
    if (found.has('metAlk')) {
      out.push(steps('代謝性鹼中毒：先驗尿氯', [
        '<b>尿氯 &lt; 20</b>（氯反應型 chloride-responsive）：嘔吐、鼻胃管引流、之前用過利尿劑 → 補 0.9% NaCl 與 KCl',
        '<b>尿氯 &gt; 20</b>（氯阻抗型）：醛固酮過多、Cushing、Bartter／Gitelman、嚴重低血鉀、正在用利尿劑 → 治療病因並補鉀、鎂',
        '水腫不能補鹽水者：acetazolamide 250–500 mg，同時補鉀',
        '詳細判讀可到「氯」頁面',
      ]));
    }
    if (found.has('respAcid')) {
      out.push(steps('呼吸性酸中毒：換氣不足', [
        '原因：COPD 惡化、鎮靜或鴉片類藥物、神經肌肉疾病、氣道阻塞、肥胖換氣不足',
        '支持通氣：非侵襲性呼吸器（NIV）或插管；鴉片類過量給 naloxone',
        '慢性 CO₂ 滯留者不要把 CO₂ 洗得太快，否則會留下代謝性鹼中毒（post-hypercapnic alkalosis）',
      ]));
    }
    if (found.has('respAlk')) {
      out.push(steps('呼吸性鹼中毒：換氣過度', [
        '原因：缺氧、肺栓塞、敗血症、疼痛焦慮、肝硬化、懷孕、salicylate、呼吸器設定過度',
        '治療病因；先排除缺氧與肺栓塞，再歸因於焦慮',
      ]));
    }
    if (out.length) {
      out.push(formula([
        '代謝性酸中毒預期 PaCO₂ = 1.5 × HCO₃ + 8（±2）— Winter’s formula',
        '代謝性鹼中毒預期 PaCO₂ = 0.7 × (HCO₃ − 24) + 40（±5）',
        '呼吸性酸中毒：PaCO₂ 每升 10，HCO₃ 急性升 1、慢性升 3.5–5',
        '呼吸性鹼中毒：PaCO₂ 每降 10，HCO₃ 急性降 2、慢性降 4–5',
        '校正 AG = AG + 2.5 × (4 − Albumin)',
        'Δ/Δ = (校正 AG − 12) ÷ (24 − HCO₃)',
        '計算滲透壓 = 2 × Na + Glucose/18 + BUN/2.8',
      ]));
    }
    return out;
  }

  /* =====================================================================
   * 鈉
   * ===================================================================== */
  function cNa() {
    const out = [];
    const na = n('na');
    if (na == null) return out;
    const glu = n('glu'), wt = n('wt'), mosm = n('mosm'), uosm = n('uosm'), una = n('una'), uk = n('uk');
    const sx = sel('sx', 'none'), dur = sel('dur', 'chronic'), vol = sel('vol', 'unk'), ods = on('ods');
    const T = wt != null ? E.tbw(wt, sel('sex', 'M'), on('old')) : null;

    if (na >= 135 && na <= 145) {
      out.push(st('ok', '血鈉正常', '正常範圍 135–145 mmol/L。'));
      return out;
    }

    if (na < 135) {
      const sev = na < 125 ? '重度，&lt; 125' : na < 130 ? '中度，125–129' : '輕度，130–134';
      out.push(st(na < 125 || sx === 'severe' ? 'crit' : 'warn', `低血鈉 <i>Hyponatremia</i>（${sev}）`,
        '照順序做四件事：確認是不是真的低張、看症狀決定急不急、找原因、控制矯正速度。'));

      // 1. 是不是低張
      let nonHypotonic = false;
      if (glu != null) {
        const cna = E.correctedNa(na, glu);
        const eff = E.effectiveOsm(na, glu);
        out.push(rows('第 1 步：是不是真的低張', [
          ['血糖校正後的鈉', fx(cna), `血糖每高 100 加 1.6；用 2.4 算是 ${fx(E.correctedNa(na, glu, 2.4))}`, cna < 135 ? 'warn' : 'ok'],
          ['有效滲透壓 <i>effective osm</i>', `${fx(eff, 0)}`, '2×Na + Glu/18，&lt; 275 為低張', eff < 275 ? 'warn' : 'ok'],
        ]));
        if (glu > 100 && cna >= 135) {
          nonHypotonic = true;
          out.push(st('info', '高血糖造成的低血鈉', '校正後血鈉正常：水被高血糖拉到血管內，把鈉稀釋了。治療高血糖即可，不要當成低張性低血鈉來補鈉。'));
        }
      }
      if (mosm != null && mosm >= 275) {
        nonHypotonic = true;
        out.push(st('info', '不是低張性低血鈉', '實測滲透壓 ≥ 275：考慮高血糖、mannitol、顯影劑（高張），或高血脂、高蛋白造成的假性低血鈉 pseudohyponatremia（等張）。下面的補鈉建議不適用。'));
      }
      if (glu == null && mosm == null) {
        out.push(st('info', '第 1 步：先確認是低張', '輸入血糖或實測血清滲透壓，排除高血糖與假性低血鈉。'));
      }
      if (nonHypotonic) return out;

      // 2. 症狀
      if (sx === 'severe') {
        out.push(steps('第 2 步：有嚴重症狀，立刻給高張食鹽水', [
          `3% NaCl <b>150 mL</b> 靜脈輸注 20 分鐘${wt != null ? `（或 2 mL/kg，約 ${fx(wt * 2, 0)} mL）` : ''}`,
          '20 分鐘後驗血鈉；症狀沒改善就再給一次，可重複到血鈉共上升 5 mmol/L',
          '症狀改善或已上升 5 mmol/L 就停高張食鹽水，改找原因',
          '抽搐、昏迷時，腦水腫的危險大於滲透性脫髓鞘症候群（ODS），不要因為怕矯正太快而延遲',
        ], 'crit'));
      } else if (sx === 'mod') {
        out.push(steps('第 2 步：有中度症狀', [
          '可給一次 3% NaCl 150 mL，輸注 20 分鐘',
          '目標 24 小時內先升 5 mmol/L，之後依原因治療',
          '第 1、6、12 小時追蹤血鈉',
        ], 'warn'));
      } else {
        out.push(steps('第 2 步：沒有明顯症狀，不必急', [
          '不需要高張食鹽水',
          '先停掉可能的原因：低張輸液、thiazide、SSRI、carbamazepine 等',
          '依第 3 步的原因分類處理',
        ]));
      }

      // 3. 原因
      const cause = [];
      if (uosm == null) {
        cause.push('驗尿液滲透壓與尿鈉，就能分出大部分原因');
      } else if (uosm < 100) {
        cause.push(`尿液很稀（${fx(uosm, 0)}，&lt; 100）：抗利尿激素（ADH）沒有作用，問題是<b>水喝太多或溶質吃太少</b> — 原發性多渴症 primary polydipsia、啤酒狂飲 beer potomania、茶與吐司飲食`);
        cause.push('處理：限水、補充蛋白質與鹽。這類病人很容易自己快速矯正，要密集追蹤尿量與血鈉');
      } else {
        cause.push(`尿液偏濃（${fx(uosm, 0)}，≥ 100）：ADH 有在作用，接著看尿鈉和體液狀態`);
        if (una == null) {
          cause.push('再輸入尿鈉：&lt; 30 表示有效循環容積不足；≥ 30 多半是 SIADH 或腎臟流失鈉');
        } else if (una < 30) {
          cause.push(`尿鈉低（${fx(una, 0)}，&lt; 30）：腎臟在拚命留鈉，表示<b>有效循環容積不足</b>`);
          if (vol === 'hyper') cause.push('合併水腫：心衰竭、肝硬化、腎病症候群 → 限水、利尿劑、治療原病');
          else if (vol === 'hypo') cause.push('合併脫水：腸胃道流失、第三空間、之前用過利尿劑 → 補等張輸液（0.9% NaCl）');
          else cause.push('脫水者（腸胃道流失）補 0.9% NaCl；水腫者（心衰竭、肝硬化、腎病症候群）限水加利尿劑');
        } else {
          cause.push(`尿鈉不低（${fx(una, 0)}，≥ 30）`);
          if (vol === 'hypo') cause.push('合併脫水：利尿劑、腎上腺功能不全、腦性耗鹽 cerebral salt wasting、失鹽性腎病 → 補 0.9% NaCl，查 cortisol');
          else if (vol === 'hyper') cause.push('合併水腫：腎衰竭，或水腫病人正在用利尿劑');
          else cause.push('體液正常：<b>抗利尿激素不當分泌症候群 SIADH</b>。先排除甲狀腺低下、腎上腺功能不全、藥物（thiazide、SSRI、carbamazepine）');
          if (vol !== 'hypo' && vol !== 'hyper') cause.push('SIADH 治療：限水為主；無效時加鹽錠、urea 15–30 g／天，或 tolvaptan 7.5–15 mg（需住院起始、密集追蹤）');
        }
      }
      out.push(steps('第 3 步：找原因', cause));

      if (una != null && uk != null) {
        const r = E.urinePlasmaElectrolyteRatio(una, uk, na);
        out.push(rows('限水有沒有用（Furst 比值）', [
          ['(尿 Na + 尿 K) ÷ 血 Na', fx(r, 2), r < 0.5 ? '限水每天 1 公升以內通常有效' : r <= 1 ? '要限到每天 500 mL 以內才有效' : '限水無效，需要鹽錠、urea 或 tolvaptan', r > 1 ? 'warn' : 'info'],
        ]));
      }

      // 4. 速度
      const lim = ods ? 8 : 10;
      out.push(rows('第 4 步：矯正速度上限', [
        ['24 小時最多上升', `${lim} mmol/L`, `血鈉不要超過 ${fx(na + lim)}`, 'warn'],
        ['48 小時最多上升', '18 mmol/L', `血鈉不要超過 ${fx(na + 18)}`],
        ['建議每天目標', ods ? '4–6 mmol/L' : '4–8 mmol/L', ods ? '已勾選 ODS 高風險' : ''],
      ], dur === 'acute'
        ? '確定是 48 小時內發生的急性低血鈉，快速矯正的風險較低；不確定時一律當慢性處理。'
        : '慢性低血鈉矯正太快會造成滲透性脫髓鞘症候群（ODS）。'));

      if (T != null) {
        const fluids = [['3% NaCl', 513, 0], ['0.9% NaCl', 154, 0], ['Lactated Ringer’s', 130, 4], ['0.45% NaCl', 77, 0], ['D5W', 0, 0]];
        const list = fluids.map(([name, fna, fk]) => {
          const d = E.naChangePerLiter(na, fna, fk, T);
          const extra = name === '3% NaCl' && d > 0 ? `升 1 mmol/L 約需 ${fx(1000 / d, 0)} mL` : '';
          return [name, `${d >= 0 ? '+' : ''}${fx(d, 1)}`, extra];
        });
        out.push(rows('每輸 1 公升，血鈉預估變化', list,
          `用全身水量（TBW）${fx(T, 1)} L 估算（Adrogué–Madias）。公式沒算入尿液流失，只能當起點，仍要反覆驗血鈉調整。`));
        if (uosm != null && uosm > 308) {
          out.push(st('info', '等張食鹽水可能沒有用', '尿液比 0.9% NaCl（約 308 mOsm/kg）還濃時，例如 SIADH，給生理食鹽水可能讓血鈉更低。'));
        }
      } else {
        out.push(st('info', '輸入體重', '有體重就能預估各種輸液對血鈉的影響。'));
      }

      out.push(steps('矯正太快時怎麼救', [
        `D5W 3 mL/kg/h${wt != null ? `（約 ${fx(wt * 3, 0)} mL/h）` : ''}，必要時加 desmopressin 2 µg 靜脈注射 q8h，把血鈉拉回上限以內`,
        '每 1–2 小時追蹤血鈉與尿量；突然排出大量稀尿（&gt; 100 mL/h）是過度矯正的前兆',
      ]));
      out.push(st('info', '證據還在變動', '歐美指引的上限來自低品質證據。2025 年的統合分析發現較快矯正（每天 8–12 mmol/L）的病人死亡率較低，ODS 並未增加；但那是觀察性研究，ODS 高風險者仍建議守住上限。'));
      out.push(formula([
        '校正鈉 = Na + 1.6 × (Glucose − 100) / 100',
        '全身水量 TBW = 體重 × 0.6（男）／0.5（女、年長男）／0.45（年長女）',
        'Adrogué–Madias：每公升輸液的 ΔNa = (輸液 Na + 輸液 K − 血 Na) ÷ (TBW + 1)',
        'Furst 比值 = (尿 Na + 尿 K) ÷ 血 Na',
      ]));
      return out;
    }

    // 高血鈉
    out.push(st(na >= 160 ? 'crit' : 'warn', `高血鈉 <i>Hypernatremia</i>${na >= 160 ? '（重度，≥ 160）' : ''}`,
      '幾乎都是水不夠。先看循環穩不穩，再算缺多少水、找原因、控制下降速度。'));
    if (T != null) {
      const fwd = E.freeWaterDeficit(na, T);
      const drop = dur === 'acute' ? na - 145 : Math.min(10, na - 145);
      const water = E.waterToLowerNa(na, T, drop);
      out.push(rows('缺多少水', [
        ['全身水量 <i>TBW</i>', `${fx(T, 1)} L`, ''],
        ['自由水缺乏量 <i>free water deficit</i>', `${fx(fwd, 1)} L`, '補到 140 所需'],
        ['未來 24 小時要補', `${fx(water, 1)} L`, `讓血鈉下降 ${fx(drop)} mmol/L`, 'warn'],
        ['D5W 或腸道給水', `約 ${fx((water * 1000) / 24, 0)} mL/h`, '另外加上持續流失的量（尿液、不顯性失水約 30–50 mL/h）', 'warn'],
      ]));
    } else {
      out.push(st('info', '輸入體重', '有體重就能算自由水缺乏量與補水速率。'));
    }
    out.push(steps('怎麼補', [
      '血壓低或休克：先用 0.9% NaCl 恢復灌流，再補自由水',
      '能喝水或有鼻胃管就走腸道（白開水）；否則用 D5W。0.45% NaCl 只有一半是自由水',
      dur === 'acute'
        ? '急性（48 小時內）：可用每小時 1 mmol/L 的速度下降，24 小時內回到 145'
        : '慢性或不確定：24 小時下降不超過 10–12 mmol/L（每小時約 0.5 mmol/L）',
      '每 4–6 小時驗血鈉並調整速率；D5W 給得快要注意高血糖',
    ]));
    const cause = [];
    if (uosm == null) cause.push('驗尿液滲透壓，分辨是腎臟漏水還是腎外失水');
    else if (uosm < 300) cause.push(`尿液很稀（${fx(uosm, 0)}，&lt; 300）：<b>尿崩症 diabetes insipidus</b>。給 desmopressin 後尿液變濃是中樞性（central）；沒反應是腎因性（nephrogenic：鋰鹽、高血鈣、低血鉀）`);
    else if (uosm <= 600) cause.push(`尿液中等濃度（${fx(uosm, 0)}，300–600）：部分尿崩症，或滲透性利尿 osmotic diuresis（高血糖、mannitol、高蛋白灌食）`);
    else cause.push(`尿液很濃（${fx(uosm, 0)}，&gt; 600）：腎臟有在保水。原因是腎外失水（發燒、流汗、腹瀉）、喝水不足，或鈉給太多（NaHCO₃、高張食鹽水）`);
    cause.push('無法自己喝水的病人（年長、意識不清、插管）最常見，記得把每日自由水寫進醫囑');
    out.push(steps('找原因', cause));
    out.push(formula([
      '自由水缺乏量 = TBW × (Na ÷ 140 − 1)',
      '把血鈉降 x 所需的水 = TBW × (Na ÷ (Na − x) − 1)',
    ]));
    return out;
  }

  /* =====================================================================
   * 鉀
   * ===================================================================== */
  function cK() {
    const out = [];
    const k = n('k');
    if (k == null) return out;
    const ecg = on('ecg'), sxk = on('sxk'), renal = on('renal');
    const uk = n('uk'), ucr = n('ucr'), uosm = n('uosm'), una = n('una');
    let sosm = n('mosm'), sosmCalc = false;
    if (sosm == null && n('na') != null && n('glu') != null) { sosm = E.serumOsm(n('na'), n('glu'), n('bun')); sosmCalc = true; }

    if (k >= 3.5 && k <= 5.0) {
      out.push(st('ok', '血鉀正常', '正常範圍 3.5–5.0 mmol/L。'));
      return out;
    }

    const urine = [];
    if (uk != null && ucr != null && ucr > 0) {
      const r = E.urineKCr(uk, ucr);
      urine.push(['尿鉀／尿肌酸酐', `${fx(r, 0)} mEq/g`, k < 3.5 ? (r < 13 ? '&lt; 13：腎臟有在保鉀，流失在腎外' : '&gt; 13：腎臟在漏鉀') : '隨機尿即可，不必收 24 小時', 'info']);
    }
    if (uk != null && uosm != null && sosm != null) {
      const valid = uosm > sosm && (una == null || una > 25);
      const t = E.ttkg(uk, k, uosm, sosm);
      const note = !valid ? '尿液滲透壓需高於血清、尿鈉需 &gt; 25 才能判讀'
        : k < 3.5 ? (t < 3 ? '&lt; 3：腎外流失' : t > 7 ? '&gt; 7：腎臟漏鉀' : '3–7：灰色地帶')
          : (t < 5 ? '&lt; 5：腎臟排鉀反應不足' : t >= 7 ? '≥ 7：腎臟反應正常' : '5–7：灰色地帶');
      urine.push([`TTKG${sosmCalc ? '（用計算滲透壓）' : ''}`, valid ? fx(t, 1) : '不適用', note, 'info']);
    }

    if (k < 3.5) {
      const sev = k < 2.5 ? '重度，&lt; 2.5' : k < 3.0 ? '中度，2.5–2.9' : '輕度，3.0–3.4';
      const urgent = k < 2.5 || ecg || sxk;
      out.push(st(urgent ? 'crit' : 'warn', `低血鉀 <i>Hypokalemia</i>（${sev}）`,
        urgent ? '需要靜脈補鉀與心電圖監測。' : '多數可以口服補充，同時找原因。'));
      urine.unshift(['粗估缺鉀量', `約 ${fx(E.kDeficit(k), 0)} mmol`, '補到 4.0 估算；每低 0.3 約缺 100 mmol。鉀轉移到細胞內時會高估']);
      out.push(rows('計算', urine));
      out.push(steps(urgent ? '靜脈補鉀' : '補鉀', [
        urgent ? '<b>周邊靜脈</b>：每小時不超過 10 mEq，濃度不超過 40 mEq/L' : 'KCl 口服每天 40–100 mEq，分 2–4 次；每 10 mEq 大約升 0.1 mmol/L',
        urgent ? '<b>中央靜脈</b>：每小時不超過 20 mEq；危及生命時可到 40 mEq/h，全程心電圖監測' : '不能口服、有症狀或 K &lt; 2.5 才需要靜脈補充',
        urgent ? '用 0.9% NaCl 稀釋，不要用含糖輸液（insulin 會讓鉀更低）' : null,
        '<b>同時驗鎂、補鎂</b>：低血鎂沒矯正，鉀補不上來',
        renal ? '<b>腎功能不全</b>：劑量減半，更密集追蹤' : '腎功能不全或少尿者劑量減半',
        urgent ? '每 2–4 小時追蹤血鉀' : '隔天複驗',
      ], urgent ? 'crit' : null));
      out.push(steps('找原因', [
        '<b>轉移到細胞內</b>：insulin、β₂ 促效劑、鹼中毒、refeeding、週期性麻痺（甲狀腺毒性週期性麻痺 thyrotoxic periodic paralysis 在亞洲男性常見，補鉀容易反彈過高）',
        '<b>腎外流失</b>（尿鉀低）：腹瀉、瀉劑、攝取不足',
        '<b>腎臟漏鉀＋代謝性鹼中毒＋血壓正常</b>：嘔吐或鼻胃管引流（尿氯 &lt; 20）、利尿劑、Bartter／Gitelman（尿氯 &gt; 20）',
        '<b>腎臟漏鉀＋代謝性鹼中毒＋高血壓</b>：原發性醛固酮症 primary aldosteronism、Cushing、甘草、腎動脈狹窄',
        '<b>腎臟漏鉀＋代謝性酸中毒</b>：腎小管酸中毒（RTA 第 1、2 型）、DKA 治療中',
      ]));
    } else {
      const sev = k >= 6.5 ? '重度，≥ 6.5' : k >= 6.0 ? '中度，6.0–6.4' : k >= 5.5 ? '輕度，5.5–5.9' : '略高，5.1–5.4';
      const urgent = k >= 6.5 || ecg;
      out.push(st(urgent ? 'crit' : k >= 6.0 ? 'warn' : 'warn', `高血鉀 <i>Hyperkalemia</i>（${sev}）`,
        urgent ? '這是急症。馬上做 12 導程心電圖並開始治療。' : '先做心電圖；有變化就比照急症處理。'));
      out.push(st('info', '先想一下是不是假性高血鉀', '溶血、抽血時用力握拳、血小板或白血球極高都會假性升高（pseudohyperkalemia）。有疑慮就重抽，用血液氣體分析儀最快；但心電圖已有變化時不要等報告。'));
      if (urine.length) out.push(rows('計算', urine));
      if (urgent) {
        out.push(steps('緊急處理：三件事同時進行', [
          '<b>① 穩定心肌</b>：10% calcium gluconate <b>30 mL</b> 靜脈注射 10 分鐘（UKKA 2023）；許多院內規範從 10–20 mL 開始。5–10 分鐘後心電圖沒改善就再給。只保護心臟 30–60 分鐘，不會降鉀',
          '<b>② 把鉀趕進細胞</b>：Regular insulin <b>10 U</b> ＋ 葡萄糖 <b>25 g</b>（D50W 50 mL），輸注 15–30 分鐘',
          '治療前血糖 &lt; 126 mg/dL：接著給 D10W 50 mL/h 共 5 小時。每小時測血糖，至少追 6 小時',
          'Salbutamol <b>10–20 mg</b> 霧化吸入（缺血性心臟病用 10 mg），搭配 insulin，不單獨使用',
          '合併代謝性酸中毒（pH &lt; 7.2）可給 NaHCO₃；沒有酸中毒時效果有限',
          '<b>③ 排出體外</b>：還有尿就給 furosemide 40–80 mg 靜脈注射並補足容積；鉀離子結合劑 sodium zirconium cyclosilicate（Lokelma）10 g tid，最多 72 小時，或 patiromer 8.4 g qd',
          renal ? '<b>腎功能不全或少尿：儘早聯絡緊急透析</b>' : '少尿、腎衰竭或藥物治療無效：緊急血液透析',
          '持續心電圖監測；第 1、2、4、6、24 小時追蹤血鉀（insulin 效果 4–6 小時，之後會反彈）',
        ], 'crit'));
      } else if (k >= 6.0) {
        out.push(steps('中度高血鉀', [
          'Regular insulin 10 U ＋ 葡萄糖 25 g 輸注 15–30 分鐘；每小時測血糖',
          '可加 salbutamol 10–20 mg 霧化吸入',
          '鉀離子結合劑：sodium zirconium cyclosilicate 10 g tid 或 patiromer 8.4 g qd；有尿者加 loop diuretic',
          '停掉會升鉀的藥，2 小時內複驗',
        ], 'warn'));
      } else {
        out.push(steps('輕度高血鉀', [
          '檢視藥物：ACEi／ARB、spironolactone、NSAID、trimethoprim、heparin、β-blocker、補鉀劑',
          '限鉀飲食，矯正代謝性酸中毒與便秘',
          '慢性者可長期用 sodium zirconium cyclosilicate 或 patiromer，讓 RAAS 抑制劑得以繼續使用',
          '3–5 天內複驗',
        ]));
      }
      out.push(steps('找原因', [
        '<b>腎臟排不出去</b>：急性或慢性腎衰竭、醛固酮不足或阻抗（RAAS 抑制劑、第 4 型 RTA、腎上腺功能不全）',
        '<b>從細胞跑出來</b>：酸中毒、insulin 不足（DKA）、橫紋肌溶解、溶血、腫瘤溶解症候群、succinylcholine、digoxin 中毒',
        '<b>吃進太多</b>：補鉀劑、低鈉鹽、輸血（通常要合併腎功能不全才會高）',
        'Calcium polystyrene sulfonate（Kalimate）起效慢，UKKA 已不建議使用',
      ]));
    }
    out.push(formula([
      'TTKG = (尿 K ÷ 血 K) ÷ (尿滲透壓 ÷ 血清滲透壓)；需尿滲透壓高於血清、尿鈉 &gt; 25',
      '尿鉀／尿肌酸酐（mEq/g）= 尿 K ÷ (尿 Cr ÷ 100)；13 mEq/g 約等於 1.5 mEq/mmol',
      'TTKG 的提出者 Halperin 在 2011 年指出其假設不成立，建議只當輔助參考',
    ]));
    return out;
  }

  /* =====================================================================
   * 氯
   * ===================================================================== */
  function cCl() {
    const out = [];
    const cl = n('cl');
    if (cl == null) return out;
    const na = n('na'), h = n('hco3'), ucl = n('ucl'), una = n('una'), uk = n('uk');
    const low = cl < 98, high = cl > 107;
    if (low) out.push(st('warn', '低血氯 <i>Hypochloremia</i>', '氯很少單獨出問題，通常跟著代謝性鹼中毒一起出現。'));
    else if (high) out.push(st('warn', '高血氯 <i>Hyperchloremia</i>', '常見於大量生理食鹽水輸液或 HCO₃⁻ 流失，要看有沒有合併代謝性酸中毒。'));
    else out.push(st('ok', '血氯正常', '正常範圍 98–107 mmol/L。'));

    const list = [];
    if (na != null) {
      const cc = E.correctedCl(cl, na);
      list.push(['依鈉校正的氯', fx(cc, 0), 'Cl × 140 ÷ Na：排除水分多寡的影響後，' + (cc < 98 ? '氯仍偏低' : cc > 107 ? '氯仍偏高' : '氯其實正常'), cc < 98 || cc > 107 ? 'warn' : 'ok']);
    }
    if (na != null && h != null) {
      const ag = E.anionGap(na, cl, h);
      list.push(['陰離子間隙 <i>Anion gap</i>', fx(ag), ag > 12 ? '偏高，請到「酸鹼」頁面判讀' : '正常約 8–12', ag > 12 ? 'warn' : 'ok']);
    }
    if (ucl != null) list.push(['尿氯', `${fx(ucl, 0)} mmol/L`, ucl < 20 ? '&lt; 20：氯反應型' : '&gt; 20：氯阻抗型', 'info']);
    if (una != null && uk != null && ucl != null) {
      const uag = E.urineAnionGap(una, uk, ucl);
      list.push(['尿液陰離子間隙 <i>UAG</i>', fx(uag, 0), uag < 0 ? '負值：腸道流失 HCO₃⁻' : '正值：腎臟排酸不良', 'info']);
    }
    if (list.length) out.push(rows('計算', list));

    if (low || (h != null && h > 26)) {
      out.push(steps('低血氯與代謝性鹼中毒', [
        '常見原因：胃液流失（嘔吐、鼻胃管引流）、利尿劑、慢性 CO₂ 滯留的代償',
        (ucl != null && ucl < 20 ? '<b>目前尿氯 &lt; 20 → </b>' : '<b>尿氯 &lt; 20</b>：') + '氯反應型 chloride-responsive。補 0.9% NaCl 和 KCl，鹼中毒就會改善',
        (ucl != null && ucl >= 20 ? '<b>目前尿氯 &gt; 20 → </b>' : '<b>尿氯 &gt; 20</b>：') + '氯阻抗型。找醛固酮過多、Cushing、Bartter／Gitelman、嚴重低血鉀；正在使用利尿劑也會讓尿氯升高',
        '水腫（心衰竭、肝硬化）不能補鹽水者：acetazolamide 250–500 mg，並補鉀',
      ]));
    }
    if (high) {
      out.push(steps('高血氯', [
        '常見原因：大量 0.9% NaCl、腹瀉、腎小管酸中毒（RTA）、脫水（鈉和氯一起高）',
        h != null && h < 22 ? '<b>HCO₃⁻ 偏低：這是高氯性（正常陰離子間隙）代謝性酸中毒</b>' : '合併 HCO₃⁻ 偏低就是高氯性代謝性酸中毒',
        '輸液改用平衡晶體溶液 balanced crystalloid（lactated Ringer’s、Plasma-Lyte）',
        '驗尿液陰離子間隙：負值是腸道流失，正值是腎臟排酸不良（RTA、慢性腎臟病）',
        'RTA 或嚴重酸中毒：補 NaHCO₃ 或檸檬酸鉀',
      ]));
    }
    out.push(formula(['校正氯 = Cl × 140 ÷ Na', '陰離子間隙 = Na − Cl − HCO₃', '尿液陰離子間隙 = 尿 Na + 尿 K − 尿 Cl']));
    return out;
  }

  /* =====================================================================
   * 鈣
   * ===================================================================== */
  function cCa() {
    const out = [];
    const ca = mgdl('ca', 'ca'), alb = n('alb'), ica = n('ica'), pth = n('pth'), wt = n('wt');
    const sx = on('sxca'), renal = on('renal');
    if (ca == null && ica == null) return out;

    const cc = ca != null ? (alb != null ? E.correctedCa(ca, alb) : ca) : null;
    const list = [];
    if (ca != null && alb != null) list.push(['白蛋白校正鈣', both('ca', cc), '總鈣 + 0.8 × (4 − 白蛋白)', cc < 8.5 || cc > 10.5 ? 'warn' : 'ok']);
    else if (ca != null) list.push(['總血鈣（未校正）', both('ca', ca), '輸入白蛋白可以校正']);
    if (ica != null) list.push(['游離鈣 <i>ionized Ca</i>', `${fx(ica, 2)} mmol/L`, '正常 1.12–1.32；有游離鈣就以它為準', ica < 1.12 || ica > 1.32 ? 'warn' : 'ok']);

    let dir, sev;   // sev: 1 輕 2 中 3 重
    if (ica != null) {
      if (ica < 1.12) { dir = 'low'; sev = ica < 0.9 ? 3 : 1; }
      else if (ica > 1.32) { dir = 'high'; sev = ica > 1.75 ? 3 : ica > 1.5 ? 2 : 1; }
    } else if (cc < 8.5) { dir = 'low'; sev = cc < 7.5 ? 3 : 1; }
    else if (cc > 10.5) { dir = 'high'; sev = cc >= 14 ? 3 : cc >= 12 ? 2 : 1; }

    if (!dir) {
      out.push(st('ok', '血鈣正常', '校正鈣正常範圍 8.5–10.5 mg/dL（2.12–2.62 mmol/L）。'));
      out.push(rows('計算', list));
      return out;
    }

    if (dir === 'low') {
      const urgent = sev === 3 || sx;
      out.push(st(urgent ? 'crit' : 'warn', `低血鈣 <i>Hypocalcemia</i>${sev === 3 ? '（重度）' : ''}`,
        urgent ? '有症狀或數值很低，需要靜脈補鈣與心電圖監測。' : '沒有症狀時可以口服補充，同時找原因。'));
      out.push(rows('計算', list, '重症、低白蛋白或慢性腎臟病時，校正公式不準，建議直接驗游離鈣。'));
      if (urgent) {
        out.push(steps('靜脈補鈣', [
          '10% calcium gluconate <b>10–20 mL</b>（1–2 g，含元素鈣 93–186 mg）加入 D5W 50–100 mL，輸注 10–20 分鐘，心電圖監測',
          `之後持續輸注元素鈣 0.5–1.5 mg/kg/h${wt != null ? `（${fx(wt, 0)} kg 約 ${fx(wt * 0.5, 0)}–${fx(wt * 1.5, 0)} mg/h）` : ''}。配法：10% calcium gluconate 100 mL 加 D5W 至 1 公升，每 mL 約含元素鈣 0.93 mg`,
          '不要和 bicarbonate 或 phosphate 走同一條管路（會沉澱）。外滲會造成組織壞死，盡量走大靜脈',
          '<b>同時驗鎂</b>：低血鎂沒補，鈣補不上來',
          '每 4–6 小時追蹤游離鈣',
        ], 'crit'));
      } else {
        out.push(steps('口服補充', [
          'Calcium carbonate：每天元素鈣 1–2 g，分次隨餐服用',
          '副甲狀腺低下或慢性腎臟病：加 calcitriol 0.25–0.5 µg bid',
          '補足維生素 D，並驗鎂',
        ]));
      }
      const cause = [];
      if (pth == null) cause.push('驗 intact PTH、鎂、磷、25-OH 維生素 D、腎功能');
      else if (pth < 15) cause.push(`PTH 偏低（${fx(pth, 0)}）：<b>副甲狀腺低下</b> — 甲狀腺或副甲狀腺手術後、自體免疫、嚴重低血鎂`);
      else if (pth > 65) cause.push(`PTH 升高（${fx(pth, 0)}，身體有正常反應）：維生素 D 缺乏、慢性腎臟病、急性胰臟炎、hungry bone syndrome、高血磷`);
      else cause.push(`PTH ${fx(pth, 0)}：低血鈣時 PTH 應該升高，落在正常範圍代表反應不足，仍要考慮副甲狀腺低下或低血鎂`);
      cause.push('藥物：bisphosphonate、denosumab、cinacalcet、foscarnet；大量輸血（citrate）');
      out.push(steps('找原因', cause));
    } else {
      const label = sev === 3 ? '重度，≥ 14 mg/dL' : sev === 2 ? '中度，12–14 mg/dL' : '輕度，&lt; 12 mg/dL';
      out.push(st(sev === 3 ? 'crit' : 'warn', `高血鈣 <i>Hypercalcemia</i>（${label}）`,
        sev === 3 ? '需要住院積極治療：輸液、calcitonin 加上抗骨吸收藥物。' : sev === 2 ? '有症狀就比照重度處理；沒有症狀先補水並找原因。' : '多半不需要緊急處理，重點是找原因。'));
      out.push(rows('計算', list));
      if (sev >= 2) {
        out.push(steps('治療', [
          '<b>補水</b>：0.9% NaCl 200–300 mL/h，調整到尿量 100–150 mL/h；心臟、腎臟功能差者小心容積過多',
          '<b>Calcitonin</b> 4 IU/kg 皮下或肌肉注射 q12h：幾小時內起效，但 48–72 小時後會失效',
          `<b>抗骨吸收藥物</b>（2–4 天後效果最大）：denosumab 120 mg 皮下注射，或 zoledronic acid 4 mg 靜脈輸注 15 分鐘以上${renal ? '。<b>腎功能不全優先選 denosumab</b>' : '；腎功能差者優先選 denosumab'}`,
          '惡性腫瘤高血鈣：Endocrine Society 2022 建議 denosumab 優先於 bisphosphonate；&gt; 14 mg/dL 時合併 calcitonin',
          '給抗骨吸收藥物前驗維生素 D，之後追蹤低血鈣',
          '淋巴瘤、肉芽腫疾病、維生素 D 中毒：類固醇（prednisolone 20–40 mg／天）',
          'Loop diuretic 只在容積過多時使用',
          '重度且合併腎衰竭或心衰竭：用低鈣透析液透析',
        ], sev === 3 ? 'crit' : 'warn'));
      } else {
        out.push(steps('處理', [
          '多喝水、避免脫水和長期臥床',
          '停用 thiazide、鈣片、維生素 D、鋰鹽',
          '找原因；最常見是原發性副甲狀腺機能亢進',
        ]));
      }
      const cause = [];
      if (pth == null) cause.push('先驗 intact PTH：高血鈣的原因分成 PTH 依賴型與非依賴型');
      else if (pth >= 20) cause.push(`PTH 沒有被壓低（${fx(pth, 0)}）：<b>PTH 依賴型</b> — 原發性副甲狀腺機能亢進最常見；另有三發性、鋰鹽、家族性低尿鈣高血鈣症（FHH，尿鈣很低）`);
      else cause.push(`PTH 被壓低（${fx(pth, 0)}，&lt; 20）：<b>PTH 非依賴型</b> — 惡性腫瘤（PTHrP、骨轉移、多發性骨髓瘤）、維生素 D 過量、肉芽腫疾病（sarcoidosis、結核）、thiazide、milk-alkali、長期臥床、甲狀腺亢進`);
      if (pth != null && pth < 20) cause.push('接著驗 PTHrP、25-OH 與 1,25-(OH)₂ 維生素 D、血清蛋白電泳');
      out.push(steps('找原因', cause));
    }
    out.push(formula([
      '校正鈣（mg/dL）= 總鈣 + 0.8 × (4 − Albumin)',
      '10% calcium gluconate 10 mL = 1 g = 元素鈣 93 mg（2.3 mmol）',
      '單位換算：1 mmol/L = 4.0 mg/dL',
    ]));
    return out;
  }

  /* =====================================================================
   * 鎂
   * ===================================================================== */
  function cMg() {
    const out = [];
    const mg = mgdl('mg', 'mg');
    if (mg == null) return out;
    const umg = n('umg'), smgRaw = n('mg'), ucr = n('ucr'), scr = n('scr');
    const sx = on('sxmg'), renal = on('renal');
    const list = [['血鎂', both('mg', mg), '正常 1.7–2.6 mg/dL（0.70–1.07 mmol/L）；1 mEq/L = 1.2 mg/dL', mg < 1.7 || mg > 2.6 ? 'warn' : 'ok']];
    let fe = null;
    if (umg != null && ucr != null && scr != null && ucr > 0 && smgRaw > 0) {
      fe = E.fractionalExcretion(umg, smgRaw, ucr, scr, 0.7);
      list.push(['鎂排泄分率 <i>FEMg</i>', `${fx(fe, 1)}%`, mg < 1.7 ? (fe > 2 ? '&gt; 2%：腎臟在漏鎂' : '&lt; 2%：腎臟有在保鎂，流失在腎外') : '低血鎂時才用來判讀', 'info']);
    }

    if (mg >= 1.7 && mg <= 2.6) {
      out.push(st('ok', '血鎂正常', '血鎂只反映體內 1% 的鎂，數值正常不代表不缺。低血鉀、低血鈣補不上來時仍可經驗性補鎂。'));
      out.push(rows('計算', list));
      return out;
    }

    if (mg < 1.7) {
      const severe = mg < 1.2;
      const urgent = sx;
      out.push(st(urgent || severe ? 'crit' : 'warn', `低血鎂 <i>Hypomagnesemia</i>${severe ? '（重度）' : ''}`,
        urgent ? '有危及生命的表現，立刻靜脈給鎂。' : severe ? '數值很低，建議靜脈補充。' : '無症狀可以口服；合併低血鉀或低血鈣時改用靜脈。'));
      out.push(rows('計算', list));
      const tx = [];
      if (urgent) {
        tx.push('<b>MgSO₄ 2 g</b> 靜脈注射 5–15 分鐘（torsades 可立即推注，必要時再給一次）');
        tx.push('之後 MgSO₄ 4–8 g 於 12–24 小時持續輸注');
      } else if (severe) {
        tx.push('<b>MgSO₄ 每小時 1 g</b> 緩慢輸注，總量 4–8 g（最多 10 小時）');
      } else {
        tx.push('口服 magnesium oxide 250–500 mg，每天 2–4 次（常見副作用是腹瀉）');
        tx.push('不能口服，或合併難矯正的低血鉀、低血鈣：MgSO₄ 2–4 g 輸注 4–12 小時');
      }
      tx.push('慢慢補、連補幾天：血鎂一升高，腎臟就把多的排掉，快速輸注有一半以上會從尿液流失');
      tx.push(renal ? '<b>腎功能不全：劑量減半</b>，追蹤深部肌腱反射與血鎂' : '腎功能不全者劑量減半，追蹤深部肌腱反射');
      tx.push('同時矯正低血鉀與低血鈣');
      out.push(steps('補鎂', tx, urgent || severe ? 'crit' : null));
      const cause = [];
      if (fe != null && fe > 2) cause.push('<b>FEMg &gt; 2%，腎臟流失</b>：利尿劑（loop、thiazide）、酒精、cisplatin、amphotericin B、aminoglycoside、calcineurin inhibitor、cetuximab、Gitelman、高血鈣');
      else if (fe != null) cause.push('<b>FEMg &lt; 2%，腎外原因</b>：腹瀉、吸收不良、短腸、攝取不足、長期使用 PPI、refeeding、急性胰臟炎');
      else {
        cause.push('腎臟流失：利尿劑、酒精、cisplatin、amphotericin B、aminoglycoside、calcineurin inhibitor、cetuximab');
        cause.push('腸道與其他：腹瀉、吸收不良、長期使用 PPI、營養不良、refeeding');
        cause.push('驗尿鎂、尿肌酸酐算 FEMg 可以區分兩者');
      }
      cause.push('腎性流失且需長期補充：可加 amiloride');
      out.push(steps('找原因', cause));
    } else {
      const severe = mg > 4.8;
      out.push(st(severe ? 'crit' : 'warn', `高血鎂 <i>Hypermagnesemia</i>`,
        '幾乎都是腎功能不全加上外來的鎂（瀉劑、制酸劑、灌腸），或產科使用 MgSO₄。'));
      out.push(rows('計算', list));
      out.push(rows('數值與症狀', [
        ['4.8–7.2 mg/dL', '2–3 mmol/L', '噁心、臉潮紅、深部肌腱反射消失'],
        ['7.2–12 mg/dL', '3–5 mmol/L', '低血壓、心搏過緩、嗜睡、呼吸抑制'],
        ['&gt; 12 mg/dL', '&gt; 5 mmol/L', '完全房室傳導阻滯、心跳停止'],
      ]));
      out.push(steps('處理', [
        '停掉所有含鎂的藥物',
        '有症狀：10% calcium gluconate 10–20 mL 靜脈注射 5–10 分鐘，拮抗鎂對心臟與神經肌肉的作用',
        '腎功能尚可：0.9% NaCl 加 loop diuretic 促進排出',
        renal ? '<b>腎功能不全：安排血液透析</b>' : '腎衰竭或症狀嚴重：血液透析',
      ], severe ? 'crit' : null));
    }
    out.push(formula([
      'FEMg（%）= (尿 Mg × 血 Cr) ÷ (0.7 × 血 Mg × 尿 Cr) × 100',
      '1 g MgSO₄ = 8.1 mEq = 4 mmol = 元素鎂 98 mg',
      '單位換算：1 mmol/L = 2.43 mg/dL = 2 mEq/L',
    ]));
    return out;
  }

  /* =====================================================================
   * 磷
   * ===================================================================== */
  function cP() {
    const out = [];
    const p = mgdl('p', 'p');
    if (p == null) return out;
    const up = n('up'), spRaw = n('p'), ucr = n('ucr'), scr = n('scr'), wt = n('wt'), k = n('k');
    const sx = on('sxp'), renal = on('renal');
    const list = [['血磷', both('p', p), '正常 2.5–4.5 mg/dL（0.81–1.45 mmol/L）', p < 2.5 || p > 4.5 ? 'warn' : 'ok']];
    let fe = null;
    if (up != null && ucr != null && scr != null && ucr > 0 && spRaw > 0) {
      fe = E.fractionalExcretion(up, spRaw, ucr, scr);
      list.push(['磷排泄分率 <i>FEPO₄</i>', `${fx(fe, 1)}%`, p < 2.5 ? (fe > 5 ? '&gt; 5%：腎臟在漏磷' : '&lt; 5%：腎臟有在保磷') : '低血磷時才用來判讀', 'info']);
    }
    const cca = mgdl('ca', 'ca');
    if (cca != null && p > 4.5) list.push(['鈣磷乘積', fx(cca * p, 0), '&gt; 55 容易在軟組織與血管沉積', cca * p > 55 ? 'warn' : 'ok']);

    if (p >= 2.5 && p <= 4.5) {
      out.push(st('ok', '血磷正常', '正常範圍 2.5–4.5 mg/dL。'));
      out.push(rows('計算', list));
      return out;
    }

    if (p < 2.5) {
      const severe = p < 1.0, moderate = p < 2.0;
      const sev = severe ? '重度，&lt; 1.0 mg/dL' : moderate ? '中度，1.0–1.9 mg/dL' : '輕度，2.0–2.4 mg/dL';
      const iv = severe || sx;
      out.push(st(iv ? 'crit' : 'warn', `低血磷 <i>Hypophosphatemia</i>（${sev}）`,
        iv ? '需要靜脈補磷。' : '多數口服補充即可。'));
      out.push(rows('計算', list));
      const dose = (lo, hi) => wt != null ? `（${fx(wt, 0)} kg 約 ${fx(wt * lo, 0)}–${fx(wt * hi, 0)} mmol）` : '';
      const tx = [];
      if (severe) tx.push(`靜脈補磷 <b>0.25–0.5 mmol/kg</b>${dose(0.25, 0.5)}，輸注 6–12 小時`);
      else if (iv) tx.push(`靜脈補磷 <b>0.08–0.24 mmol/kg</b>${dose(0.08, 0.24)}，輸注 6 小時`);
      else tx.push('口服磷每天 30–80 mmol（約 1–2.5 g），分 3–4 次；容易腹瀉。1 公升低脂牛奶約含 1 g 磷');
      if (iv) {
        tx.push('Potassium phosphate 每 mL 含磷 3 mmol、鉀 4.4 mEq：補 15 mmol 磷等於同時給 22 mEq 鉀，輸注速度受鉀的上限限制');
        tx.push((k != null && k > 4 ? `<b>目前血鉀 ${fx(k)}：</b>` : '血鉀 &gt; 4 或腎功能差時：') + '改用 sodium phosphate 或 sodium glycerophosphate（Glycophos，每 mL 含磷 1 mmol）');
        tx.push('不要和含鈣輸液走同一條管路；補磷會讓血鈣下降');
        tx.push('輸注結束後 2–6 小時複驗磷、鈣、鉀、鎂');
      } else {
        tx.push('不能口服、使用呼吸器或有症狀時，才改靜脈 0.08–0.24 mmol/kg 輸注 6 小時');
      }
      tx.push(renal ? '<b>腎功能不全：劑量減半</b>' : '腎功能不全者劑量減半');
      tx.push('Refeeding syndrome：先給 thiamine、放慢熱量增加速度，同時追蹤鉀與鎂');
      out.push(steps('補磷', tx, iv ? 'crit' : null));
      const cause = [];
      if (fe != null && fe > 5) cause.push('<b>FEPO₄ &gt; 5%，腎臟流失</b>：副甲狀腺機能亢進、維生素 D 缺乏、FGF23 過多（靜脈鐵劑 ferric carboxymaltose、腫瘤引起的骨軟化症）、Fanconi syndrome（tenofovir）、腎移植後');
      else if (fe != null) cause.push('<b>FEPO₄ &lt; 5%</b>：轉移到細胞內（refeeding、insulin 或 DKA 治療、呼吸性鹼中毒、hungry bone）或腸道吸收不足（酗酒、營養不良、磷結合劑、制酸劑、慢性腹瀉）');
      else {
        cause.push('轉移到細胞內：refeeding、insulin 或 DKA 治療、呼吸性鹼中毒');
        cause.push('腸道：攝取不足、酗酒、磷結合劑、制酸劑、慢性腹瀉');
        cause.push('腎臟流失：副甲狀腺機能亢進、維生素 D 缺乏、靜脈鐵劑、Fanconi syndrome');
        cause.push('驗尿磷、尿肌酸酐算 FEPO₄ 可以區分');
      }
      out.push(steps('找原因', cause));
    } else {
      out.push(st('warn', '高血磷 <i>Hyperphosphatemia</i>', '最常見的原因是腎功能不全。急性大量釋出時會把鈣拉低。'));
      out.push(rows('計算', list));
      out.push(steps('處理', [
        '限磷飲食（加工食品、可樂、乳製品、內臟）',
        '磷結合劑隨餐服用：calcium carbonate、sevelamer、lanthanum',
        '腎功能正常的急性高血磷：0.9% NaCl 輸液促進排出',
        renal ? '<b>腎功能不全合併症狀性低血鈣或腫瘤溶解：安排透析</b>' : '急性腎損傷、腫瘤溶解症候群或合併症狀性低血鈣：透析',
        '高血磷時補鈣要保守，鈣磷乘積高容易沉積',
      ]));
      out.push(steps('找原因', [
        '排不出去：急性或慢性腎衰竭、副甲狀腺低下',
        '細胞釋出：腫瘤溶解症候群 tumor lysis、橫紋肌溶解、溶血',
        '吃進太多：磷酸鹽灌腸或瀉劑、維生素 D 中毒',
      ]));
    }
    out.push(formula([
      'FEPO₄（%）= (尿 P × 血 Cr) ÷ (血 P × 尿 Cr) × 100',
      '單位換算：1 mmol/L = 3.1 mg/dL；1 mmol 磷 = 31 mg',
    ]));
    return out;
  }

  /* =====================================================================
   * 尿液指標
   * ===================================================================== */
  function cUrine() {
    const out = [];
    const na = n('na'), k = n('k'), una = n('una'), uk = n('uk'), ucl = n('ucl'), ucr = n('ucr'), scr = n('scr');
    const bun = n('bun'), uun = n('uun'), uosm = n('uosm');
    const list = [];
    const okCr = ucr != null && scr != null && ucr > 0;
    if (okCr && una != null && na != null) {
      const v = E.fractionalExcretion(una, na, ucr, scr);
      list.push(['鈉排泄分率 <i>FENa</i>', `${fx(v, 2)}%`, v < 1 ? '&lt; 1%：腎前性（灌流不足）' : v > 2 ? '&gt; 2%：急性腎小管壞死（ATN）' : '1–2%：灰色地帶', 'info']);
    }
    if (okCr && uun != null && bun != null && bun > 0) {
      const v = E.fractionalExcretion(uun, bun, ucr, scr);
      list.push(['尿素排泄分率 <i>FEUrea</i>', `${fx(v, 0)}%`, v < 35 ? '&lt; 35%：腎前性' : v > 50 ? '&gt; 50%：急性腎小管壞死' : '35–50%：灰色地帶', 'info']);
    }
    if (una != null && uk != null && ucl != null) {
      const v = E.urineAnionGap(una, uk, ucl);
      list.push(['尿液陰離子間隙 <i>UAG</i>', fx(v, 0), v < 0 ? '負值：腸道流失 HCO₃⁻' : '正值：腎臟排酸不良（RTA）', 'info']);
    }
    if (una != null && uk != null && na != null) {
      const v = E.urinePlasmaElectrolyteRatio(una, uk, na);
      list.push(['Furst 比值', fx(v, 2), v < 0.5 ? '限水 1 公升／天有效' : v <= 1 ? '需限水到 500 mL／天' : '限水無效', 'info']);
    }
    if (uk != null && ucr != null && ucr > 0) list.push(['尿鉀／尿肌酸酐', `${fx(E.urineKCr(uk, ucr), 0)} mEq/g`, '低血鉀時 &gt; 13 表示腎臟漏鉀', 'info']);
    let sosm = n('mosm');
    if (sosm == null && na != null && n('glu') != null) sosm = E.serumOsm(na, n('glu'), bun);
    if (uk != null && k != null && uosm != null && sosm != null && k > 0) {
      const valid = uosm > sosm && (una == null || una > 25);
      list.push(['TTKG', valid ? fx(E.ttkg(uk, k, uosm, sosm), 1) : '不適用', valid ? '低血鉀 &gt; 7 腎臟漏鉀；高血鉀 &lt; 5 排鉀不足' : '尿滲透壓需高於血清、尿鈉需 &gt; 25', 'info']);
    }
    if (ucl != null) list.push(['尿氯', `${fx(ucl, 0)} mmol/L`, '代謝性鹼中毒時 &lt; 20 為氯反應型', 'info']);
    if (!list.length) return out;
    out.push(rows('尿液指標', list, '用同一時間的隨機尿與血液檢體計算。'));
    out.push(steps('使用時注意', [
      'FENa 在使用利尿劑時不準，改看 FEUrea',
      'FENa 偏低不一定是腎前性：顯影劑腎病變、橫紋肌溶解、急性腎絲球腎炎、肝腎症候群也會低',
      '尿液陰離子間隙只在正常陰離子間隙代謝性酸中毒（NAGMA）時有意義',
    ]));
    out.push(formula([
      'FE（%）= (尿 X × 血 Cr) ÷ (血 X × 尿 Cr) × 100',
      'UAG = 尿 Na + 尿 K − 尿 Cl',
    ]));
    return out;
  }

  /* ---------- 模組清單 ---------- */
  const MODULES = [
    { id: 'acid', sym: 'pH', zh: '酸鹼', en: 'Acid–base', range: 'pH 7.35–7.45',
      intro: '輸入動脈血液氣體分析（ABG）與電解質，判讀酸鹼異常、代償、陰離子間隙與 Δ/Δ。',
      groups: [
        { title: '血液氣體', fields: ['ph', 'pco2', 'hco3'] },
        { title: '陰離子間隙', fields: ['na', 'cl', 'alb'] },
        { title: '滲透壓間隙（選填）', fields: ['glu', 'bun', 'mosm'], optional: true },
        { title: '尿液陰離子間隙（選填）', fields: ['una', 'uk', 'ucl'], optional: true },
      ],
      example: { ph: '7.18', pco2: '22', hco3: '8', na: '138', cl: '100', alb: '3.0', glu: '520', bun: '28' },
      compute: cAcid },
    { id: 'na', sym: 'Na', chg: '+', zh: '鈉', en: 'Sodium', kind: 'na', unit: 'mmol/L', range: '135–145',
      intro: '低血鈉與高血鈉：分類、輸液預估、矯正速度上限。',
      groups: [
        { title: '基本', fields: ['na', 'glu', 'wt', 'sex', 'old'] },
        { title: '症狀與病程', fields: ['sx', 'dur', 'ods'] },
        { title: '找原因（選填）', fields: ['uosm', 'una', 'uk', 'mosm', 'vol'], optional: true },
      ],
      example: { na: '118', glu: '110', wt: '60', sex: 'F', old: true, sx: 'none', dur: 'chronic', uosm: '480', una: '55', uk: '30', vol: 'eu' },
      compute: cNa },
    { id: 'k', sym: 'K', chg: '+', zh: '鉀', en: 'Potassium', kind: 'k', unit: 'mmol/L', range: '3.5–5.0',
      intro: '低血鉀與高血鉀：緊急處置、補充速度、用尿液指標找原因。',
      groups: [
        { title: '基本', fields: ['k', 'ecg', 'sxk', 'renal'] },
        { title: '尿液鑑別（選填）', fields: ['uk', 'ucr', 'uosm', 'mosm', 'una'], optional: true },
      ],
      example: { k: '6.8', ecg: true, renal: true },
      compute: cK },
    { id: 'cl', sym: 'Cl', chg: '−', zh: '氯', en: 'Chloride', kind: 'cl', unit: 'mmol/L', range: '98–107',
      intro: '氯通常跟著酸鹼一起變動：低血氯看代謝性鹼中毒，高血氯看高氯性酸中毒。',
      groups: [
        { title: '基本', fields: ['cl', 'na', 'hco3'] },
        { title: '尿液（選填）', fields: ['ucl', 'una', 'uk'], optional: true },
      ],
      example: { cl: '88', na: '136', hco3: '34', ucl: '8' },
      compute: cCl },
    { id: 'ca', sym: 'Ca', chg: '2+', zh: '鈣', en: 'Calcium', kind: 'ca', range: '8.5–10.5 mg/dL',
      intro: '白蛋白校正、低血鈣補充、高血鈣處置與 PTH 鑑別。',
      groups: [
        { title: '基本', fields: ['caUnit', 'ca', 'alb', 'ica', 'sxca'] },
        { title: '其他（選填）', fields: ['pth', 'wt', 'renal'], optional: true },
      ],
      example: { caUnit: 'mg/dL', ca: '13.2', alb: '3.0', pth: '8' },
      compute: cCa },
    { id: 'mg', sym: 'Mg', chg: '2+', zh: '鎂', en: 'Magnesium', kind: 'mg', range: '1.7–2.6 mg/dL',
      intro: '低血鎂補充劑量、鎂排泄分率（FEMg）、高血鎂處置。',
      groups: [
        { title: '基本', fields: ['mgUnit', 'mg', 'sxmg', 'renal'] },
        { title: '鎂排泄分率 FEMg（選填）', fields: ['umg', 'ucr', 'scr'], optional: true },
      ],
      example: { mgUnit: 'mg/dL', mg: '1.0', umg: '4', ucr: '60', scr: '0.9' },
      compute: cMg },
    { id: 'p', sym: 'P', zh: '磷', en: 'Phosphate', kind: 'p', range: '2.5–4.5 mg/dL',
      intro: '低血磷補充劑量（依體重）、磷排泄分率（FEPO₄）、高血磷處置。',
      groups: [
        { title: '基本', fields: ['pUnit', 'p', 'wt', 'sxp', 'renal'] },
        { title: '磷排泄分率 FEPO₄ 與其他（選填）', fields: ['up', 'ucr', 'scr', 'k'], optional: true },
      ],
      example: { pUnit: 'mg/dL', p: '0.9', wt: '60', k: '3.4' },
      compute: cP },
    { id: 'urine', sym: 'U', zh: '尿液指標', en: 'Urine indices', range: 'FENa・UAG・TTKG',
      intro: '把血液與隨機尿的數值填進來，一次算出常用的尿液指標。',
      groups: [
        { title: '血液', fields: ['na', 'k', 'scr', 'bun', 'glu', 'mosm'] },
        { title: '尿液', fields: ['una', 'uk', 'ucl', 'ucr', 'uun', 'uosm'] },
      ],
      example: { na: '132', k: '4.8', scr: '2.1', bun: '60', una: '15', ucr: '120', uun: '400' },
      compute: cUrine },
  ];
  const MOD = Object.fromEntries(MODULES.map((m) => [m.id, m]));

  /* ---------- 首頁磁磚 ---------- */
  const TILES = [
    { kind: 'na', field: 'na', mod: 'na' }, { kind: 'k', field: 'k', mod: 'k' },
    { kind: 'cl', field: 'cl', mod: 'cl' }, { kind: 'hco3', field: 'hco3', mod: 'acid', sym: 'HCO₃', chg: '−', zh: '碳酸氫根', en: 'Bicarbonate', unit: 'mmol/L', range: '22–26' },
    { kind: 'ca', field: 'ca', mod: 'ca' }, { kind: 'mg', field: 'mg', mod: 'mg' }, { kind: 'p', field: 'p', mod: 'p' },
  ];
  const DIR = { low: '偏低', high: '偏高', normal: '正常' };

  function tileStatus(t) {
    let v = n(t.field);
    if (v == null) return null;
    let corrected = false;
    if (t.kind === 'ca' || t.kind === 'mg' || t.kind === 'p') v = E.toMgdl(t.kind, v, unitOf(t.kind));
    if (t.kind === 'ca' && n('alb') != null) { v = E.correctedCa(v, n('alb')); corrected = true; }
    const c = E.classify(t.kind, v);
    return c ? { ...c, corrected } : null;
  }

  /* ---------- 繪製 ---------- */
  const $ = (s, el) => (el || document).querySelector(s);
  const app = () => $('#app');
  const val = (x) => (typeof x === 'function' ? x() : x);

  function fieldHTML(id) {
    const f = F[id];
    const en = f.en ? ` <i>${f.en}</i>` : '';
    if (f.type === 'chk') {
      return `<label class="chk"><input type="checkbox" id="f-${id}" data-k="${id}"${on(id) ? ' checked' : ''}><span>${f.zh}</span></label>`;
    }
    if (f.type === 'sel') {
      const cur = sel(id, f.options[0][0]);
      const opts = f.options.map(([v, t]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${t}</option>`).join('');
      return `<label class="fld wide" for="f-${id}"><span class="fl">${f.zh}${en}</span><select id="f-${id}" data-k="${id}"${f.rerender ? ' data-rerender="1"' : ''}>${opts}</select></label>`;
    }
    const u = val(f.unit);
    const v = S[id] != null && typeof S[id] !== 'boolean' ? String(S[id]) : '';
    return `<label class="fld" for="f-${id}"><span class="fl">${f.zh}${en}</span><span class="fi"><input id="f-${id}" data-k="${id}" type="number" inputmode="decimal" step="any" placeholder="${val(f.ph) || ''}" value="${v}" autocomplete="off">${u ? `<em>${u}</em>` : ''}</span></label>`;
  }

  function blockHTML(b) {
    if (b.t === 'status') {
      return `<section class="blk status ${b.level}"><h3>${b.title}</h3><p>${b.text}</p></section>`;
    }
    if (b.t === 'rows') {
      const trs = b.list.map(([name, value, note, level]) =>
        `<div class="row${level ? ' ' + level : ''}"><div class="rn">${name}</div><div class="rv">${value}</div>${note ? `<div class="rt">${note}</div>` : ''}</div>`).join('');
      return `<section class="blk"><h3>${b.title}</h3><div class="rows">${trs}</div>${b.note ? `<p class="note">${b.note}</p>` : ''}</section>`;
    }
    if (b.t === 'steps') {
      return `<section class="blk steps${b.level ? ' ' + b.level : ''}"><h3>${b.title}</h3><ul>${b.items.map((x) => `<li>${x}</li>`).join('')}</ul></section>`;
    }
    if (b.t === 'formula') {
      return `<details class="blk formula"><summary>怎麼算的 <i>Formulas</i></summary><ul>${b.items.map((x) => `<li>${x}</li>`).join('')}</ul></details>`;
    }
    return '';
  }

  function chipsHTML(cur) {
    const items = [['home', '首頁']].concat(MODULES.map((m) => [m.id, m.kind || m.id === 'acid' ? `${m.sym} ${m.zh}` : m.zh]));
    return `<nav class="chips" aria-label="切換項目">${items.map(([id, t]) =>
      `<a href="#${id}"${id === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  }

  function renderResult(m) {
    const box = $('#result');
    if (!box) return;
    const blocks = m.compute();
    if (!blocks.length) {
      box.innerHTML = `<section class="blk empty"><p>輸入數值後，這裡會出現判讀和處置建議。</p><button type="button" class="btn ghost" data-act="example">帶入範例數值</button></section>`;
      return;
    }
    const ex = S._ex === m.id ? '<p class="exflag">目前顯示的是範例數值，不是病人資料。按右上角「清除」重新開始。</p>' : '';
    box.innerHTML = ex + blocks.map(blockHTML).join('');
  }

  function renderModule(m) {
    const groups = m.groups.map((g) => {
      const body = `<div class="grid">${g.fields.map(fieldHTML).join('')}</div>`;
      if (!g.optional) return `<fieldset><legend>${g.title}</legend>${body}</fieldset>`;
      const filled = g.fields.some((id) => S[id] != null && S[id] !== '' && S[id] !== false && !F[id].type);
      return `<details class="opt"${filled ? ' open' : ''}><summary>${g.title}</summary>${body}</details>`;
    }).join('');
    app().innerHTML = `${chipsHTML(m.id)}
      <header class="mhead"><div class="msym"><span>${m.sym}${m.chg ? `<sup>${m.chg}</sup>` : ''}</span></div>
        <div><h1>${m.zh} <i>${m.en}</i></h1><p>${m.intro}</p></div></header>
      <form id="form" novalidate>${groups}</form>
      <div id="result" aria-live="polite"></div>
      <p class="foot">僅供醫療專業人員參考，劑量請依病人狀況與院內規範確認。<a href="#about">說明與參考資料</a></p>`;
    renderResult(m);
  }

  function renderHome() {
    const tiles = TILES.map((t) => {
      const m = MOD[t.mod];
      const sym = t.sym || m.sym, chg = t.chg || m.chg, zh = t.zh || m.zh, en = t.en || m.en;
      const isUnitKind = t.kind === 'ca' || t.kind === 'mg' || t.kind === 'p';
      const unit = isUnitKind ? unitOf(t.kind) : (t.unit || m.unit);
      let range = t.range || m.range;
      if (isUnitKind) {
        const r = E.RANGES[t.kind];
        range = unit === 'mmol/L'
          ? `${fx(r.lo / E.MGDL_PER_MMOL[t.kind], 2)}–${fx(r.hi / E.MGDL_PER_MMOL[t.kind], 2)}`
          : `${r.lo}–${r.hi}`;
      } else range = range.replace(/ .*/, '');
      const v = S[t.field] != null ? String(S[t.field]) : '';
      return `<article class="tile" data-tile="${t.kind}">
        <div class="thead"><span class="sym">${sym}${chg ? `<sup>${chg}</sup>` : ''}</span><span class="pill" data-pill="${t.kind}"></span></div>
        <div class="tname">${zh} <i>${en}</i></div>
        <label class="fi"><span class="sr">${zh} 數值</span><input id="h-${t.field}" data-k="${t.field}" type="number" inputmode="decimal" step="any" placeholder="${range}" value="${v}" autocomplete="off"><em>${unit}</em></label>
        <a class="go" href="#${t.mod}">判讀與處置</a>
      </article>`;
    }).join('');
    app().innerHTML = `
      <header class="hero"><h1>電解質與酸鹼小幫手</h1>
        <p>填入抽血數值，馬上看到哪一項異常；點進去有計算、原因和處置步驟。</p></header>
      <section class="tiles" aria-label="離子">${tiles}</section>
      <section class="links">
        <a class="linkcard" href="#acid"><b>pH</b><span>酸鹼判讀 <i>Acid–base</i><small>ABG、代償、陰離子間隙、Δ/Δ</small></span></a>
        <a class="linkcard" href="#urine"><b>U</b><span>尿液指標 <i>Urine indices</i><small>FENa、FEUrea、UAG、TTKG</small></span></a>
      </section>
      <p class="foot">數值只暫存在這個分頁，關閉後就清除，不會上傳。僅供醫療專業人員參考，不能取代臨床判斷。<a href="#about">說明與參考資料</a></p>`;
    updatePills();
  }

  function updatePills() {
    TILES.forEach((t) => {
      const pill = $(`[data-pill="${t.kind}"]`), tile = $(`[data-tile="${t.kind}"]`);
      if (!pill) return;
      const s = tileStatus(t);
      tile.className = 'tile' + (s ? ' ' + s.level : '');
      pill.textContent = s ? (s.level === 'crit' ? '嚴重' : '') + DIR[s.dir] + (s.corrected ? '（已校正）' : '') : '';
    });
  }

  function renderAbout() {
    app().innerHTML = `${chipsHTML('about')}
      <article class="about">
        <h1>說明與參考資料</h1>
        <h2>使用對象與限制</h2>
        <ul>
          <li>給醫療專業人員快速查閱用的輔助工具，不是醫療器材，也不能取代臨床判斷、會診與院內規範。</li>
          <li>劑量是成人的一般建議，兒童、孕婦、透析病人不適用。實際醫囑請依病人狀況、腎功能與院內藥品規格確認。</li>
          <li>所有計算都在你的裝置上完成，數值不會上傳，關閉分頁就清除。請不要輸入姓名或病歷號。</li>
        </ul>
        <h2>單位</h2>
        <ul>
          <li>Na、K、Cl、HCO₃：mmol/L（等於 mEq/L）</li>
          <li>Ca、Mg、P：可在各頁切換 mg/dL 或 mmol/L</li>
          <li>Glucose、BUN、Creatinine：mg/dL；Albumin：g/dL</li>
        </ul>
        <h2>主要參考資料</h2>
        <ol>
          <li>Spasovski G, et al. Clinical practice guideline on diagnosis and treatment of hyponatraemia. Eur J Endocrinol 2014;170:G1–47.</li>
          <li>Verbalis JG, et al. Diagnosis, evaluation, and treatment of hyponatremia: expert panel recommendations. Am J Med 2013;126(10 Suppl 1):S1–42.</li>
          <li>Ayus JC, et al. Correction rates and clinical outcomes in hospitalized adults with severe hyponatremia: systematic review and meta-analysis. JAMA Intern Med 2025;185:38–51.</li>
          <li>Adrogué HJ, Madias NE. Hyponatremia. N Engl J Med 2000;342:1581–9；Hypernatremia. N Engl J Med 2000;342:1493–9.</li>
          <li>Furst H, et al. The urine/plasma electrolyte ratio: a predictive guide to water restriction. Am J Med Sci 2000;319:240–4.</li>
          <li>UK Kidney Association. Clinical Practice Guideline: Management of Hyperkalaemia in Adults. 2023（2026 年更新）.</li>
          <li>Kamel KS, Halperin ML. Intrarenal urea recycling leads to a higher rate of renal excretion of potassium. Curr Opin Nephrol Hypertens 2011;20:547–54.</li>
          <li>Berend K, de Vries APJ, Gans ROB. Physiological approach to assessment of acid–base disturbances. N Engl J Med 2014;371:1434–45.</li>
          <li>El-Hajj Fuleihan G, et al. Treatment of hypercalcemia of malignancy in adults: an Endocrine Society clinical practice guideline. J Clin Endocrinol Metab 2023;108:507–28.</li>
          <li>MSD Manual Professional Version: Hypomagnesemia；Hypophosphatemia（2025 年版）.</li>
        </ol>
        <h2>版本</h2>
        <p>v1.0.0。發現錯誤或有建議，請到 GitHub 專案開 issue。</p>
      </article>`;
  }

  /* ---------- 路由與事件 ---------- */
  function route() {
    const id = (location.hash || '#home').slice(1);
    if (MOD[id]) renderModule(MOD[id]);
    else if (id === 'about') renderAbout();
    else renderHome();
    document.title = MOD[id] ? `${MOD[id].zh}｜電解質與酸鹼小幫手` : '電解質與酸鹼小幫手';
    window.scrollTo(0, 0);
  }
  const current = () => MOD[(location.hash || '').slice(1)];

  function onInput(e) {
    const el = e.target;
    const k = el.dataset && el.dataset.k;
    if (!k) return;
    // 數字欄位只處理 input 事件；下拉與勾選只處理 change 事件
    const isText = el.tagName === 'INPUT' && el.type !== 'checkbox';
    if ((e.type === 'change') === isText) return;
    S[k] = el.type === 'checkbox' ? el.checked : el.value;
    delete S._ex;
    save();
    if (el.dataset.rerender) { route(); return; }
    const m = current();
    if (m) renderResult(m); else updatePills();
  }

  function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'clear') {
      const keep = { caUnit: S.caUnit, mgUnit: S.mgUnit, pUnit: S.pUnit };
      S = {};
      Object.keys(keep).forEach((k) => { if (keep[k]) S[k] = keep[k]; });
      save(); route();
    } else if (act === 'example') {
      const m = current();
      if (!m) return;
      Object.assign(S, m.example, { _ex: m.id });
      save(); route();
    }
  }

  function start(hot) {
    load(hot);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onInput);
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', route);
    route();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      try { navigator.serviceWorker.register('../sw.js').catch(() => {}); } catch (e) { /* 沙盒環境不支援時略過 */ }
    }
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => S);
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
