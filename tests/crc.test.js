/* 由 crc 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('crc/index.html');

test('crc：邏輯斷言與輸入組合掃描', () => {
const B={site:'left',basis:'c',t:'',n:'n0',m:'m0',endo:false,av:'',t3sub:'',mrf:'neg',emvi:'neg',lat:'none',anal:'no',mmr:'unk',ras:'unk',braf:'unk',her2:'unk',mres:'unres',fit:'fit',line:'1',prior1:'ox'};
M.ENDO.concat(M.HRF,M.CRSF).forEach(a=>B[a[0]]=false);
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m); n++;}; const ok=(c,m)=>{assert.ok(c,m); n++;};
const S=o=>Object.assign({},B,o); const stg=o=>M.staging(S(o)).stage;
/* 期別表：對照 NCI／AJCC 8 的文字定義逐格檢查 */
const EXP={ I:[['t1','n0'],['t2','n0']], IIA:[['t3','n0']], IIB:[['t4a','n0']], IIC:[['t4b','n0']],
 IIIA:[['t1','n1a'],['t1','n1b'],['t1','n1c'],['t2','n1a'],['t2','n1b'],['t2','n1c'],['t1','n2a']],
 IIIB:[['t3','n1a'],['t3','n1b'],['t3','n1c'],['t4a','n1a'],['t4a','n1b'],['t4a','n1c'],['t2','n2a'],['t3','n2a'],['t1','n2b'],['t2','n2b']],
 IIIC:[['t4a','n2a'],['t3','n2b'],['t4a','n2b'],['t4b','n1a'],['t4b','n1b'],['t4b','n1c'],['t4b','n2a'],['t4b','n2b']]};
let cells=0; for(const k in EXP) EXP[k].forEach(([t,nn])=>{ eq(stg({t,n:nn}),k,t+nn); cells++; });
eq(cells,30,'5 T x 6 N');
eq(stg({t:'tis'}),'0'); eq(stg({t:'tis',n:'n1a'}),'—'); eq(stg({}),'—');
['t1','t3','t4b','tis'].forEach(t=>['n0','n2b'].forEach(nn=>{ eq(stg({t,n:nn,m:'m1a'}),'IVA'); eq(stg({t,n:nn,m:'m1b'}),'IVB'); eq(stg({t,n:nn,m:'m1c'}),'IVC'); }));
eq(M.staging(S({t:'t3',basis:'p'})).pre,'p'); eq(M.staging(S({t:'t3'})).group,'II'); eq(M.staging(S({t:'t3',m:'m1c'})).group,'IV');
/* 直腸 */
eq(M.rect(S({site:'rectum',av:'4'})).level,'low'); eq(M.rect(S({site:'rectum',av:'5'})).level,'low'); eq(M.rect(S({site:'rectum',av:'8'})).level,'mid'); eq(M.rect(S({site:'rectum',av:'10'})).level,'mid'); eq(M.rect(S({site:'rectum',av:'11'})).level,'high'); eq(M.rect(S({site:'rectum'})).level,null);
eq(M.rect(S({site:'rectum',t:'t4a',n:'n2a',emvi:'pos',mrf:'pos',lat:'pos'})).hr.length,5); eq(M.rect(S({site:'rectum',t:'t3',n:'n1a'})).hr.length,0); eq(M.rect(S({site:'left',t:'t4a'})).hr.length,0);
/* 情境 */
const sc=o=>{const s=S(o); return M.scenario(s,M.staging(s));};
eq(sc({}),'none'); eq(sc({t:'tis'}),'s0'); eq(sc({t:'t1'}),'t1'); eq(sc({t:'t1',endo:true}),'t1_endo'); eq(sc({t:'t1',basis:'p'}),'loc_p'); eq(sc({t:'t1',n:'n1a'}),'loc_c');
eq(sc({t:'t3'}),'loc_c'); eq(sc({t:'t3',basis:'p'}),'loc_p'); eq(sc({site:'rectum',t:'t2',av:'6'}),'rect_early'); eq(sc({site:'rectum',t:'t3',av:'6'}),'rect_la'); eq(sc({site:'rectum',t:'t2',n:'n1a',av:'6'}),'rect_la');
eq(sc({site:'rectum',t:'t3',av:'12'}),'loc_c'); eq(sc({site:'rectum',t:'t3'}),'rect_la'); eq(sc({site:'rectum',t:'t3',av:'6',basis:'p'}),'rect_p'); eq(sc({site:'rectum',t:'t1',av:'6'}),'t1');
eq(sc({t:'t3',m:'m1a',mres:'res'}),'m_res'); eq(sc({t:'t3',m:'m1a',mres:'pot'}),'m_pot'); eq(sc({t:'t3',m:'m1c'}),'m_unres');
/* 指引卡 */
const G=o=>{const s=S(o), st=M.staging(s); const g=M.guidelines(s,st); return Object.fromEntries(g.map(x=>[x.id,x]));};
const D=o=>{const s=S(o); return M.direction(s,M.staging(s));};
let g=G({t:'t1',endo:true}); ok(/沒有危險因子/.test(g.jsccr.head)); ok(/預後良好/.test(g.csco.head)); eq(D({t:'t1',endo:true}).short,'追蹤');
g=G({t:'t1',endo:true,e_sm:true}); ok(/弱建議追加/.test(g.jsccr.head)); ok(/預後良好/.test(g.csco.head)); ok(g.csco.notes.some(x=>/個別討論/.test(x)));
g=G({t:'t1',endo:true,e_vm:true}); ok(/沒有危險因子/.test(g.jsccr.head)); ok(/預後不良/.test(g.csco.head)); ok(g.jsccr.notes.some(x=>/Fig\. 11/.test(x))); eq(D({t:'t1',endo:true,e_vm:true}).short,'考慮追加切除');
g=G({t:'t1',endo:true,e_lvi:true}); ok(/弱建議追加/.test(g.jsccr.head)&&/預後不良/.test(g.csco.head));
g=G({t:'t3',n:'n1a',basis:'p'}); ok(/CAPOX/.test(g.jsccr.head)); ok(/CAPEOX/.test(g.csco.head)); ok(g.csco.list.some(x=>/這位是低風險第三期/.test(x))); ok(g.jsccr.list.some(x=>/低復發風險/.test(x))); eq(Object.keys(g).length,2);
g=G({t:'t4a',n:'n2a',basis:'p'}); ok(g.csco.list.some(x=>/不屬於低風險/.test(x)));
g=G({t:'t3',basis:'p',mmr:'d'}); ok(/低風險/.test(g.csco.head)); eq(D({t:'t3',basis:'p',mmr:'d'}).short,'追蹤'); eq(D({t:'t3',basis:'p',mmr:'d',h_lvi:true}).short,'追蹤');
g=G({t:'t3',basis:'p',mmr:'p'}); ok(/一般風險/.test(g.csco.head)); ok(/沒有高風險因子/.test(g.jsccr.head)); eq(D({t:'t3',basis:'p',mmr:'p'}).short,'個別決定');
g=G({t:'t3',basis:'p',mmr:'p',h_pni:true}); ok(/^高風險/.test(g.csco.head)); ok(/沒有高風險因子/.test(g.jsccr.head)); eq(D({t:'t3',basis:'p',mmr:'p',h_pni:true}).short,'考慮輔助化療');
g=G({t:'t3',basis:'p',mmr:'p',h_ln12:true}); ok(/高風險第二期/.test(g.jsccr.head));
g=G({t:'t4a',basis:'p',mmr:'d'}); ok(/^高風險/.test(g.csco.head)); ok(/高風險第二期/.test(g.jsccr.head));
g=G({t:'t3',basis:'p'}); ok(/^若為 pMMR/.test(g.csco.head));
g=G({t:'t2',basis:'p'}); ok(/觀察/.test(g.csco.head)); eq(D({t:'t2',basis:'p'}).short,'追蹤');
g=G({t:'t4b',mmr:'d'}); ok(/免疫/.test(g.csco.head)); g=G({t:'t4b',mmr:'p'}); ok(g.csco.list.some(x=>/轉化藥物治療/.test(x)));
/* 直腸局部進行 */
g=G({site:'rectum',av:'6',t:'t3',n:'n1a'}); ok(/cT3 MRF−/.test(g.csco.basis)); ok(g.csco.list.some(x=>/符合選擇性放療/.test(x))); ok(g.csco.list.some(x=>/Grade III/.test(x)));
g=G({site:'rectum',av:'4',t:'t3',n:'n1a'}); ok(!g.csco.list.some(x=>/符合選擇性放療/.test(x)));
g=G({site:'rectum',t:'t3',n:'n1a'}); ok(!g.csco.list.some(x=>/符合選擇性放療/.test(x))); ok(g.csco.notes.some(x=>/請填離肛門緣/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',n:'n2a'}); ok(!g.csco.list.some(x=>/符合選擇性放療/.test(x))); ok(g.csco.notes.some(x=>/cN2/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',n:'n0',t3sub:'b'}); ok(g.csco.list.some(x=>/這位是局部低復發風險/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',n:'n0',t3sub:'c'}); ok(!g.csco.list.some(x=>/這位是局部低復發風險/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',mrf:'pos'}); ok(/cT3 MRF\+ 或 cT4/.test(g.csco.basis)); eq(g.csco.list.length,4);
g=G({site:'rectum',av:'6',t:'t3',anal:'yes'}); eq(g.csco.list.length,4); ok(/保肛困難/.test(g.csco.basis));
g=G({site:'rectum',av:'6',t:'t4a',lat:'pos'}); ok(g.csco.notes.some(x=>/側方淋巴結廓清/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',mmr:'d'}); ok(/免疫/.test(g.csco.head)); eq(D({site:'rectum',av:'6',t:'t3',mmr:'d'}).short,'術前治療／免疫');
g=G({site:'rectum',av:'6',t:'t2'}); ok(/根治手術/.test(g.csco.head)); ok(/TME/.test(g.jsccr.head));
g=G({site:'rectum',av:'6',t:'t1',anal:'yes'}); ok(/經肛門局部切除/.test(g.csco.head)); ok(g.jsccr.list.some(x=>/Houston/.test(x)));
g=G({site:'rectum',av:'12',t:'t3',n:'n1a'}); ok(/結腸切除/.test(g.csco.head)); ok(D({site:'rectum',av:'12',t:'t3',n:'n1a'}).alerts.some(x=>/>10 cm/.test(x)));
g=G({site:'rectum',av:'6',t:'t3',n:'n1a',basis:'p'}); ok(/輔助化放療/.test(g.csco.head)); ok(g.jsccr.notes.some(x=>/RM1/.test(x)));
g=G({site:'rectum',av:'6',t:'t2',basis:'p'}); eq(g.csco.head,'觀察');
g=G({site:'rectum',av:'6',t:'tis'}); ok(/經肛門切除/.test(g.csco.head)); g=G({site:'rectum',av:'10',t:'tis'}); ok(/^內視鏡切除/.test(g.csco.head));
/* 第四期 */
g=G({t:'t3',m:'m1a',mres:'res'}); eq(Object.keys(g).length,3); ok(/CRS 低/.test(g.csco.head));
g=G({t:'t3',m:'m1a',mres:'res',c_n:true,c_dfi:true,c_num:true}); ok(/CRS 高/.test(g.csco.head)); ok(/CRS 3/.test(g.csco.basis));
g=G({t:'t3',m:'m1a',mmr:'d'}); ok(/pembrolizumab/.test(g.jsccr.head)&&/pembrolizumab/.test(g.csco.head)&&/pembrolizumab/.test(g.esmo.head)); eq(D({t:'t3',m:'m1a',mmr:'d'}).short,'免疫治療');
g=G({site:'left',t:'t3',m:'m1a',mmr:'p',ras:'wt',braf:'wt'}); ok(/anti-EGFR/.test(g.jsccr.head)); ok(/cetuximab/.test(g.csco.head)); ok(/anti-EGFR \[I, A\]/.test(g.esmo.head));
g=G({site:'right',t:'t3',m:'m1a',mmr:'p',ras:'wt',braf:'wt'}); ok(/bevacizumab/.test(g.jsccr.head)); ok(/doublet ± bevacizumab/.test(g.csco.head)); ok(/bevacizumab/.test(g.esmo.head)); ok(g.jsccr.list.some(x=>/這位是右側/.test(x)));
g=G({site:'rectum',t:'t3',m:'m1a',mmr:'p',ras:'wt',braf:'wt'}); ok(/cetuximab/.test(g.csco.head)); ok(g.csco.notes.some(x=>/同時性轉移的直腸癌/.test(x)));
g=G({t:'t3',m:'m1a',mmr:'p',ras:'mut',braf:'wt'}); ok(/doublet ± bevacizumab/.test(g.csco.head)); ok(!g.jsccr.list.some(x=>/cetuximab/.test(x)));
g=G({t:'t3',m:'m1a',mmr:'p',ras:'wt',braf:'mut'}); eq(M.rasState(S({ras:'wt',braf:'mut'})),'mut');
g=G({t:'t3',m:'m1a',mmr:'p'}); ok(/先驗 RAS/.test(g.csco.head)); ok(/先驗 RAS/.test(g.esmo.head)); ok(D({t:'t3',m:'m1a',mmr:'p'}).alerts.some(x=>/RAS 或 BRAF/.test(x)));
g=G({t:'t3',m:'m1a',fit:'vul',mmr:'p',ras:'wt',braf:'wt'}); ok(/5-FU 類單方/.test(g.jsccr.head)&&/5-FU 類單方/.test(g.csco.head)&&/5-FU 類單方/.test(g.esmo.head)); ok(g.esmo.list.some(x=>/anti-EGFR 單方/.test(x)));
g=G({t:'t3',m:'m1a',fit:'frail'}); eq(Object.keys(g).length,2); ok(/支持療法/.test(g.jsccr.head)); eq(D({t:'t3',m:'m1a',fit:'frail'}).short,'支持療法');
g=G({t:'t3',m:'m1a',line:'2',braf:'mut',ras:'wt',mmr:'p'}); ok(/encorafenib/.test(g.esmo.head)); ok(g.jsccr.list[0].includes('encorafenib')); ok(g.csco.list.some(x=>/vemurafenib/.test(x)));
g=G({t:'t3',m:'m1a',line:'2',prior1:'iri',braf:'mut',ras:'wt',mmr:'p'}); ok(!g.csco.list.some(x=>/vemurafenib/.test(x))); ok(/FOLFOX/.test(g.csco.head)); ok(g.esmo.list.some(x=>/bevacizumab＋FOLFOX/.test(x)));
g=G({t:'t3',m:'m1a',line:'3',ras:'wt',braf:'wt',her2:'pos',mmr:'p'}); ok(g.jsccr.list.some(x=>/pertuzumab/.test(x))); ok(g.csco.list.some(x=>/anti-HER2/.test(x))); ok(g.esmo.list.some(x=>/HER2 雙重阻斷/.test(x)));
g=G({t:'t3',m:'m1a',mres:'pot',ras:'wt',braf:'wt',mmr:'p',fit:'vul'}); ok(/doublet＋anti-EGFR/.test(g.esmo.head)); ok(g.jsccr.list.some(x=>/Doublet＋bevacizumab/.test(x)));
g=G({site:'right',t:'t3',m:'m1a',mres:'pot',ras:'wt',braf:'wt',mmr:'p'}); ok(/FOLFOXIRI/.test(g.esmo.head)); ok(g.csco.list.some(x=>/野生型、右側/.test(x)));
/* 英文摘要：只有 ASCII、一句 */
const en=o=>{const s=S(o); return M.enSummary(s,M.staging(s));};
eq(en({site:'rectum',av:'6',t:'t3',t3sub:'c',n:'n1b',mrf:'pos',emvi:'pos'}),'Rectal cancer, 6 cm from the anal verge, cT3c N1b M0 (AJCC 8th edition stage IIIB), mesorectal fascia involved, EMVI positive, no suspicious lateral pelvic lymph nodes.');
eq(en({site:'right',t:'t4a',n:'n2a',m:'m1c',basis:'p'}),'Right-sided colon cancer, pT4a N2a M1c (AJCC 8th edition stage IVC), with peritoneal metastasis.');
eq(en({}),'Stage not assignable: T category not entered.');
/* 全組合掃描 */
let combos=0;
const ts=['','tis','t1','t2','t3','t4a','t4b'], ns=['n0','n1a','n1c','n2a','n2b'], ms=['m0','m1a','m1b','m1c'];
for(const site of ['right','left','rectum']) for(const basis of ['c','p']) for(const t of ts) for(const nn of ns) for(const m of ms)
 for(const mmr of ['unk','p','d']) for(const rb of [['unk','unk'],['wt','wt'],['mut','wt'],['wt','mut']]) for(const mres of ['res','pot','unres']) for(const fit of ['fit','vul','frail']) for(const line of ['1','2','3'])
 for(const x of [0,1,2,3]){
  const s=S({site,basis,t,n:nn,m,mmr,ras:rb[0],braf:rb[1],mres,fit,line,prior1:x%2?'iri':'ox',her2:x>1?'pos':'neg',av:['','4','7','12'][x],t3sub:['','a','c','d'][x],mrf:x%2?'pos':'neg',emvi:x>1?'pos':'neg',lat:['none','susp','pos','none'][x],anal:x===1?'yes':'no',endo:x===2,e_sm:x===2,e_vm:x===3,h_lvi:x===1,c_n:x>0,c_num:x>1,c_size:x>2});
  const st=M.staging(s), d=M.direction(s,st), gl=M.guidelines(s,st), wk=M.workup(s,st), e=M.enSummary(s,st);
  assert.ok(/^[\x20-\x7e]+\.$/.test(e), e);
  assert.ok(d.short && d.long && !/undefined|NaN/.test(d.short+d.long+d.alerts.join()), JSON.stringify(s));
  assert.ok([...d.short].reduce((w,ch)=>w+(ch.charCodeAt(0)<128?0.55:1),0)<=7.05, d.short);
  if(st.stage==='—') assert.strictEqual(gl.length,0); else assert.ok(gl.length>=2, JSON.stringify(s));
  gl.forEach(c=>{ const txt=[c.head,c.basis,c.src].concat(c.list,c.notes).join('|'); assert.ok(c.head&&c.list.length&&c.basis&&c.src, c.id+JSON.stringify(s)); assert.ok(!/undefined|NaN|null/.test(txt), txt); c.list.concat(c.notes).forEach(x=>assert.ok(typeof x==='string'&&x.length>3, c.id+':'+x)); });
  if(st.group!=='IV') assert.ok(!gl.some(c=>c.id==='esmo'));
  assert.ok(wk.length>=7 && wk.every(x=>x[0]&&x[1]));
  combos++;
 }
  assert.ok(n>20, '斷言數 '+n);
});
