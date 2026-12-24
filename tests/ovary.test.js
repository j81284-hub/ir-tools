const test = require('node:test'), assert = require('node:assert/strict');
const M = require('./load')('ovary/index.html');
const B = {site:'ov',lat:'uni',ic1:false,ic2:false,ic3:false,pelvic:'none',perit:'none',node:'none',m1a:false,histo:'hgsc',bio:'unk',fert:false,poor:false,rb:'',rn:'',rc:'',rnt:'none',rnew:false,uln:'35',cp:'',cn:'',cc:''};
const S = o => Object.assign({}, B, o);

test('FIGO 2014 分期與 TNM', () => {
  const rows = [
    [{}, 'IA', 'T1a N0 M0'], [{lat:'bi'}, 'IB', 'T1b N0 M0'],
    [{ic1:true}, 'IC1', 'T1c1 N0 M0'], [{ic2:true}, 'IC2', 'T1c2 N0 M0'], [{ic3:true}, 'IC3', 'T1c3 N0 M0'],
    [{ic1:true, ic2:true}, 'IC2', 'T1c2 N0 M0'], [{ic1:true, ic3:true, lat:'bi'}, 'IC3', 'T1c3 N0 M0'],
    [{pelvic:'iia'}, 'IIA', 'T2a N0 M0'], [{pelvic:'iib', ic3:true}, 'IIB', 'T2b N0 M0'],
    [{node:'le10'}, 'IIIA1(i)', 'T1a N1a M0'], [{node:'gt10', pelvic:'iib'}, 'IIIA1(ii)', 'T2b N1b M0'],
    [{perit:'micro'}, 'IIIA2', 'T3a N0 M0'], [{perit:'micro', node:'gt10'}, 'IIIA2', 'T3a N1b M0'],
    [{perit:'le2'}, 'IIIB', 'T3b N0 M0'], [{perit:'le2', node:'le10'}, 'IIIB', 'T3b N1a M0'],
    [{perit:'gt2'}, 'IIIC', 'T3c N0 M0'], [{perit:'gt2', node:'gt10', pelvic:'iib'}, 'IIIC', 'T3c N1b M0'],
    [{m1a:true}, 'IVA', 'T1a N0 M1a'], [{m1a:true, perit:'gt2', node:'gt10'}, 'IVA', 'T3c N1b M1a'],
    [{mLiver:true}, 'IVB', 'T1a N0 M1b'], [{mNode:true, m1a:true, perit:'le2'}, 'IVB', 'T3b N0 M1b'],
    [{mBowel:true}, 'IVB', 'T1a N0 M1b'], [{mUmb:true}, 'IVB', 'T1a N0 M1b'], [{mOrgan:true}, 'IVB', 'T1a N0 M1b']
  ];
  for (const [o, figo, tnm] of rows) {
    const st = M.staging(S(o));
    assert.equal(st.figo, figo, JSON.stringify(o));
    assert.equal([st.T, st.N, st.M].join(' '), tnm, JSON.stringify(o));
    assert.equal(st.early, /^(I|II)[ABC]/.test(figo) && !/^III|^IV/.test(figo), JSON.stringify(o));
  }
});

test('分期表每一列都對得到一個期別', () => {
  const seen = new Set(M.FIGO_ROWS.map(r => r[0]));
  for (const f of ['IA','IB','IC1','IC2','IC3','IIA','IIB','IIIA1(i)','IIIA1(ii)','IIIA2','IIIB','IIIC','IVA','IVB']) assert.ok(seen.has(f), f);
  assert.equal(M.FIGO_ROWS.length, 14);
});

test('原發性腹膜癌沒有 I 期時會提醒', () => {
  assert.ok(M.staging(S({site:'pp'})).notes.some(n => n.includes('沒有 I 期')));
  assert.equal(M.staging(S({site:'pp', perit:'gt2'})).notes.length, 0);
});

test('各指引：所有組合都有內容，沒有 undefined', () => {
  const stages = [{}, {lat:'bi'}, {ic1:true}, {ic3:true}, {pelvic:'iia'}, {pelvic:'iib'}, {node:'gt10'}, {perit:'micro'}, {perit:'gt2'}, {m1a:true}, {mLiver:true}];
  let n = 0;
  for (const stg of stages) for (const histo of ['hgsc','lgsc','ecl','ech','ccc','muce','muci','cs']) for (const bio of ['unk','brca','hrd','hrp'])
    for (const fl of [{}, {fert:true}, {poor:true}, {eMes:true}]) {
      const s = S(Object.assign({histo, bio}, stg, fl)), gl = M.guidelines(s, M.staging(s));
      assert.equal(gl.length, 5);
      for (const g of gl) {
        assert.ok(g.head && g.basis && g.list.length && g.src, g.id);
        assert.ok(!JSON.stringify(g).includes('undefined'), g.id + ' ' + JSON.stringify(s));
      }
      n++;
    }
  assert.equal(n, 11 * 8 * 4 * 4);
});

test('各指引：關鍵分支', () => {
  const G = o => { const s = S(o); return Object.fromEntries(M.guidelines(s, M.staging(s)).map(g => [g.id, g])); };
  let g = G({perit:'gt2', bio:'brca'});
  assert.match(g.eu.head, /^PCS/); assert.match(g.eu.head, /PARP/);
  assert.match(g.asco.head, /PARP 抑制劑維持/); assert.match(g.jsgo.head, /olaparib/);
  g = G({perit:'gt2', bio:'hrp'});
  assert.match(g.asco.head, /不建議 PARP/); assert.doesNotMatch(g.jsgo.head, /olaparib/);
  g = G({perit:'gt2', eMes:true});
  assert.match(g.eu.head, /^NACT/); assert.match(g.asco.head, /^NACT/); assert.match(g.figo.head, /^NACT/); assert.match(g.jsgo.head, /^NAC/);
  assert.ok(g.asco.list.some(x => x.includes('core biopsy')));
  g = G({perit:'gt2', poor:true, histo:'lgsc'});
  assert.match(g.eu.head, /^PCS/);                       /* LGSC 仍以手術優先 */
  g = G({histo:'ccc'}); assert.match(g.eu.head, /可不做/);
  g = G({histo:'ccc', ic1:true}); assert.match(g.eu.head, /可考慮/);
  g = G({histo:'ccc', ic2:true}); assert.match(g.eu.head, /含鉑/);
  g = G({histo:'ecl'}); assert.match(g.figo.head, /不需輔助化療/); assert.match(g.jsgo.head, /可省略/);
  g = G({histo:'hgsc'}); assert.match(g.figo.head, /含鉑/); assert.match(g.jsgo.head, /TC/);
  g = G({histo:'ecl', pelvic:'iia'}); assert.match(g.figo.head, /含鉑/); assert.match(g.jsgo.head, /TC/);
  g = G({histo:'ecl', fert:true}); assert.ok(g.jsgo.notes.some(x => x.includes('符合建議條件')));
  g = G({histo:'ccc', fert:true}); assert.ok(g.jsgo.notes.some(x => x.includes('可考慮的範圍')));
  g = G({histo:'hgsc', fert:true, ic2:true}); assert.ok(g.jsgo.notes.some(x => x.includes('不在')));
  g = G({}); assert.match(g.asco.head, /早期不建議/);
});

test('ESMO 2023：早期輔助化療與晚期維持治療', () => {
  const E = o => { const s = S(o); return M.guidelines(s, M.staging(s)).find(g => g.id === 'esmo'); };
  const NO = /不建議輔助化療/, OPT = /可做可不做/, YES = /含鉑輔助化療/;
  const rows = [
    [{histo:'hgsc'}, YES], [{histo:'ech'}, YES], [{histo:'cs'}, YES],
    [{histo:'lgsc'}, NO], [{histo:'lgsc', lat:'bi'}, OPT], [{histo:'lgsc', ic3:true}, OPT], [{histo:'lgsc', pelvic:'iia'}, YES],
    [{histo:'ecl'}, NO], [{histo:'ecl', lat:'bi'}, OPT], [{histo:'ecl', ic1:true}, OPT], [{histo:'ecl', pelvic:'iib'}, YES],
    [{histo:'ccc'}, OPT], [{histo:'ccc', lat:'bi'}, OPT], [{histo:'ccc', ic1:true}, OPT], [{histo:'ccc', ic2:true}, YES], [{histo:'ccc', ic3:true}, YES], [{histo:'ccc', pelvic:'iia'}, YES],
    [{histo:'muce'}, NO], [{histo:'muce', lat:'bi'}, NO], [{histo:'muce', ic2:true}, OPT], [{histo:'muce', pelvic:'iia'}, YES],
    [{histo:'muci'}, OPT], [{histo:'muci', lat:'bi'}, YES], [{histo:'muci', ic1:true}, YES]
  ];
  for (const [o, re] of rows) assert.match(E(o).head, re, JSON.stringify(o));
  assert.ok(E({histo:'hgsc'}).list.some(x => x.includes('本例屬於這一類')));
  assert.ok(!E({histo:'ccc'}).list.some(x => x.includes('本例屬於這一類')));
  assert.ok(E({histo:'ecl', ic2:true, fert:true}).notes.some(x => x.includes('本例在這個範圍內')));
  assert.ok(E({histo:'hgsc', ic2:true, fert:true}).notes.some(x => x.includes('本例不在這個範圍內')));
  assert.ok(E({histo:'hgsc', fert:true}).notes.some(x => x.includes('本例在這個範圍內')));
  assert.match(E({perit:'gt2', bio:'brca'}).head, /^PCS.*PARP/);
  assert.ok(E({perit:'gt2', bio:'brca'}).list.some(x => x.includes('olaparib 2 年')));
  assert.ok(E({perit:'gt2', bio:'hrd'}).list.some(x => x.startsWith('維持：niraparib 3 年')));
  assert.match(E({perit:'gt2', bio:'hrp'}).head, /bevacizumab 或 niraparib/);
  assert.match(E({perit:'gt2', eMes:true}).head, /^NACT/);
  assert.match(E({perit:'gt2', poor:true, histo:'lgsc'}).head, /^PCS.*抗雌激素/);
  assert.match(E({perit:'gt2', poor:true, histo:'muci'}).head, /^PCS/);
  assert.match(E({perit:'gt2', histo:'ccc', bio:'brca'}).head, /bevacizumab 維持$/);
});

test('ASCO：NACT 2025 與 PARP 抑制劑 2026.1.0', () => {
  const A = o => { const s = S(o); return M.guidelines(s, M.staging(s)).find(g => g.id === 'asco'); };
  assert.ok(A({}).notes.some(x => x.includes('bulky')));
  assert.match(A({perit:'gt2'}).head, /^PCS/);
  assert.ok(A({perit:'gt2', eMes:true}).list.some(x => x.includes('CA-125/CEA')));
  assert.ok(A({perit:'gt2', poor:true}).notes.some(x => x.includes('HIPEC')));
  assert.ok(!A({perit:'gt2'}).notes.some(x => x.includes('HIPEC')));
  assert.ok(A({perit:'gt2', bio:'brca'}).list.some(x => x.includes('olaparib 2 年、niraparib 3 年或 rucaparib 2 年')));
  assert.ok(A({perit:'gt2', bio:'hrd'}).list.some(x => x.includes('單藥，niraparib 3 年或 rucaparib 2 年')));
  assert.ok(A({perit:'gt2', bio:'hrp'}).notes.some(x => x.includes('其他國家')));
  assert.ok(A({perit:'gt2', bio:'unk'}).list.some(x => x.includes('myChoice')));
  assert.ok(A({perit:'gt2', poor:true, histo:'ccc'}).notes.some(x => x.includes('以 HGSC 為主')));
});

test('FIGO 2025：早期與晚期', () => {
  const F = o => { const s = S(o); return M.guidelines(s, M.staging(s)).find(g => g.id === 'figo'); };
  assert.equal(F({}).year, '2025');
  assert.match(F({histo:'ecl'}).head, /不需輔助化療/);
  assert.match(F({histo:'lgsc', lat:'bi'}).head, /不需輔助化療/);
  assert.match(F({histo:'lgsc', ic2:true}).head, /含鉑輔助化療/);
  assert.match(F({histo:'hgsc'}).head, /含鉑輔助化療/);
  assert.match(F({histo:'ccc'}).head, /好處不確定/);
  assert.match(F({histo:'ccc', pelvic:'iia'}).head, /^手術分期後含鉑輔助化療$/);
  assert.match(F({histo:'muce', ic1:true}).head, /傾向不做/);
  assert.match(F({histo:'muci'}).head, /好處不確定/);
  assert.match(F({histo:'muce', pelvic:'iib'}).head, /含鉑輔助化療/);
  assert.match(F({perit:'gt2'}).head, /^Primary debulking surgery/);
  assert.match(F({perit:'gt2', poor:true}).head, /^NACT/);
  assert.match(F({perit:'gt2', poor:true, histo:'lgsc'}).head, /^Primary debulking surgery/);
  assert.ok(F({perit:'gt2', bio:'brca'}).list.some(x => x.includes('SOLO1')));
  assert.ok(F({perit:'gt2', bio:'hrd'}).list.some(x => x.includes('65.5%')));
  assert.ok(F({perit:'gt2', bio:'hrp'}).list.some(x => x.includes('沒有整體存活的好處')));
  assert.ok(F({perit:'gt2', histo:'ccc', bio:'brca'}).list.some(x => x.includes('其他組織型態沒有資料')));
  assert.ok(F({histo:'ccc', fert:true}).notes.some(x => x.includes('保留生育')));
  assert.ok(!F({histo:'ccc', fert:true, pelvic:'iia'}).notes.some(x => x.includes('保留生育')));
});

test('RECIST 1.1', () => {
  const R = o => M.recist(S(o));
  assert.equal(R({}), null);
  assert.equal(R({rb:'80', rc:'50'}).overall, 'PR');
  assert.equal(R({rb:'80', rc:'56'}).target, 'PR');
  assert.equal(R({rb:'80', rc:'57'}).target, 'SD');
  assert.equal(R({rb:'80', rc:'96'}).target, 'PD');
  assert.equal(R({rb:'80', rn:'40', rc:'48'}).target, 'PD');     /* +20% 且 +8 mm */
  assert.equal(R({rb:'80', rn:'20', rc:'24'}).target, 'PR');     /* +20% 但只 +4 mm，不算 PD */
  assert.equal(R({rb:'80', rc:'0'}).overall, 'CR');
  assert.equal(R({rb:'80', rc:'0', rnt:'non'}).overall, 'PR');
  assert.equal(R({rb:'80', rc:'50', rnew:true}).overall, 'PD');
  assert.equal(R({rb:'80', rc:'50', rnt:'pd'}).overall, 'PD');
});

test('GCIG CA-125', () => {
  const C = o => M.ca125(S(o));
  assert.equal(C({}), null);
  assert.deepEqual([C({cp:'800', cc:'120'}).resp, C({cp:'800', cc:'120'}).prog], ['PR', false]);
  assert.equal(C({cp:'800', cc:'30'}).resp, 'CR');
  assert.equal(C({cp:'800', cc:'401'}).resp, null);
  assert.equal(C({cp:'60', cc:'20'}).evaluable, false);
  assert.equal(C({cp:'60', cc:'20'}).resp, null);
  assert.equal(C({cp:'800', cn:'20', cc:'70'}).prog, true);       /* 曾正常：2×ULN */
  assert.equal(C({cp:'800', cn:'20', cc:'69'}).prog, false);
  assert.equal(C({cp:'800', cn:'200', cc:'400'}).prog, true);     /* 未曾正常：2×最低值 */
  assert.equal(C({cp:'800', cn:'200', cc:'399'}).prog, false);
  assert.equal(C({cp:'20', cc:'70'}).prog, true);                 /* 治療前正常 */
  assert.equal(C({cp:'800', cn:'20', cc:'70'}).resp, null);       /* 惡化時不同時報反應 */
});

test('英文摘要：只用 ASCII，並帶出期別', () => {
  const E = o => { const s = S(o); return M.enSummary(s, M.staging(s)); };
  assert.equal(E({lat:'bi', perit:'gt2', node:'gt10'}),
    'Ovarian cancer with extrapelvic peritoneal metastases larger than 2 cm and retroperitoneal lymph node metastasis (>10 mm); FIGO 2014 stage IIIC (AJCC 8th edition T3c N1b M0).');
  assert.equal(E({}), 'Ovarian cancer confined to one ovary; FIGO 2014 stage IA (AJCC 8th edition T1a N0 M0).');
  for (const o of [{}, {ic3:true, node:'le10', site:'ft'}, {mLiver:true, mNode:true, m1a:true}, {perit:'gt2', eMes:true, eBrain:true}, {site:'pp', perit:'le2'}, {site:'x', pelvic:'iib'}]) {
    const t = E(o);
    assert.ok(!/[^\x20-\x7E]/.test(t), t);
    assert.ok(t.includes('FIGO 2014 stage ' + M.staging(S(o)).figo), t);
  }
  assert.match(E({perit:'gt2', eMes:true}), /may preclude complete cytoreduction/);
});

test('各指引：五份，不含 NCCN', () => {
  const s = S({perit:'gt2', bio:'brca'});
  const ids = M.guidelines(s, M.staging(s)).map(g => g.id);
  assert.equal(ids.join(','), 'esmo,eu,asco,figo,jsgo');
});
