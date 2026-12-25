/* 由 crc-tx 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('crc-tx/index.html');

test('crc-tx：邏輯斷言與輸入組合掃描', () => {
const B={scn:'first',site:'left',mmr:'unk',t:'',n:'n0',av:'',t3sub:'',mrf:'neg',emvi:'neg',lat:'none',anal:'no',resp:'ccr',preop:'no',mm:'m1a',mres:'unres',ras:'unk',braf:'unk',her2:'unk',fit:'fit',line:'1',prior1:'ox',recType:'local',recRes:'yes',recRT:'no'};
M.ENDO.concat(M.HRF,M.CRSF).forEach(a=>B[a[0]]=false);
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++}; const ok=(c,m)=>{assert.ok(c,m);n++};
const P=o=>M.pathway(Object.assign({},B,o)); const H=(r,id)=>r.cards.find(c=>c.id===id).head; const ids=r=>r.cards.map(c=>c.id).join(',');
let r;
// 需要 T
ok(P({scn:'first'}).need); ok(P({scn:'adj'}).need); ok(!P({scn:'endo'}).need); ok(!P({scn:'meta'}).need); ok(!P({scn:'rec'}).need); ok(!P({scn:'post'}).need);
ok(P({scn:'first',t:'tis',n:'n1a'}).need);
// 初次治療
r=P({scn:'first',t:'t3',n:'n1a'}); eq(r.stage,'IIIB'); eq(r.short,'手術'); eq(ids(r),'jsccr,csco'); ok(r.alerts.some(x=>/M0/.test(x))); eq(r.tnm,'cT3 N1a M0');
r=P({scn:'first',site:'rectum',av:'6',t:'t3',n:'n1b',mrf:'pos'}); eq(r.short,'術前治療或手術'); ok(/術前同步化放療/.test(H(r,'csco'))); ok(/直接手術/.test(H(r,'jsccr')));
r=P({scn:'first',site:'rectum',av:'6',t:'t3',mmr:'d'}); eq(r.short,'術前治療／免疫');
r=P({scn:'first',t:'t1'}); eq(r.short,'內視鏡或手術'); r=P({scn:'first',t:'tis'}); eq(r.stage,'0');
// m 被固定成 M0，不受殘留狀態影響
r=P({scn:'first',t:'t3',m:'m1c'}); eq(r.stage,'IIA');
// 內視鏡切除後
r=P({scn:'endo'}); eq(r.stage,'I'); eq(r.short,'追蹤'); r=P({scn:'endo',e_lvi:true}); eq(r.short,'考慮追加切除'); ok(/弱建議追加/.test(H(r,'jsccr'))&&/預後不良/.test(H(r,'csco')));
r=P({scn:'endo',t:'t4b',n:'n2b'}); eq(r.stage,'I');
// 手術後
r=P({scn:'adj',t:'t3',n:'n1a'}); eq(r.stage,'IIIB'); eq(r.short,'輔助化療'); eq(r.tnm,'pT3 N1a M0'); ok(/CAPOX/.test(H(r,'jsccr')));
r=P({scn:'adj',t:'t3',mmr:'p',h_pni:true}); eq(r.short,'考慮輔助化療'); r=P({scn:'adj',t:'t2'}); eq(r.short,'追蹤');
r=P({scn:'adj',site:'rectum',av:'6',t:'t3',n:'n1a'}); ok(/輔助化放療/.test(H(r,'csco'))); ok(r.alerts.some(x=>/沒有做術前治療/.test(x)));
r=P({scn:'adj',site:'rectum',av:'6',t:'t3',n:'n1a',preop:'yes'}); eq(r.short,'輔助化療'); ok(/周術期總療程 6 個月/.test(H(r,'csco'))); ok(/沒有針對/.test(H(r,'jsccr'))); ok(/ypT3 N1a/.test(r.cards[0].basis));
r=P({scn:'adj',site:'rectum',av:'6',t:'t2',preop:'yes'}); ok(/≤ypII/.test(H(r,'csco')));
r=P({scn:'adj',site:'rectum',av:'12',t:'t3',n:'n1a',preop:'yes'}); ok(/CAPEOX/.test(H(r,'csco')));   // 高位直腸比照結腸
r=P({scn:'adj',site:'left',t:'t3',n:'n1a',preop:'yes'}); ok(/CAPEOX/.test(H(r,'csco')));
// 直腸術前治療後
r=P({scn:'post',site:'rectum'}); eq(ids(r),'jsccr,csco'); ok(/Grade II/.test(H(r,'csco'))); ok(/前瞻性試驗/.test(H(r,'jsccr'))); eq(r.short,'手術或 watch-and-wait'); eq(r.alerts.length,0);
r=P({scn:'post',site:'rectum',anal:'yes'}); eq(H(r,'csco'),'Watch-and-wait（Grade I）');
r=P({scn:'post',site:'rectum',resp:'res'}); eq(r.short,'手術 (TME)'); ok(/根治手術/.test(H(r,'csco')));
ok(P({scn:'post',site:'left'}).alerts.some(x=>/只適用直腸癌/.test(x)));
// 第四期
r=P({scn:'meta'}); eq(r.stage,'IVA'); eq(ids(r),'jsccr,csco,esmo'); ok(/^Stage IVA，/.test(r.cards[0].basis)); ok(!/T N|undefined/.test(JSON.stringify(r.cards.map(c=>c.basis))));
r=P({scn:'meta',mm:'m1c',mres:'res',c_n:true,c_dfi:true,c_num:true}); eq(r.stage,'IVC'); ok(/CRS 高/.test(H(r,'csco'))); eq(r.short,'切除轉移');
r=P({scn:'meta',mmr:'d'}); eq(r.short,'免疫治療'); r=P({scn:'meta',mres:'pot'}); eq(r.short,'轉化治療');
r=P({scn:'meta',site:'left',mmr:'p',ras:'wt',braf:'wt'}); ok(/anti-EGFR/.test(H(r,'esmo'))); r=P({scn:'meta',site:'right',mmr:'p',ras:'wt',braf:'wt'}); ok(/bevacizumab/.test(H(r,'esmo')));
r=P({scn:'meta',line:'2',braf:'mut',ras:'wt'}); ok(/encorafenib/.test(H(r,'esmo'))); r=P({scn:'meta',fit:'frail'}); eq(ids(r),'jsccr,csco'); eq(r.short,'支持療法');
r=P({scn:'meta',site:'rectum',lat:'pos',t:'t1'}); ok(!r.alerts.some(x=>/側方淋巴結/.test(x)));
// 復發
r=P({scn:'rec',site:'rectum'}); eq(r.stage,'復發'); eq(ids(r),'jsccr,csco'); eq(r.short,'手術；可先化放療'); ok(/同步化放療 → 手術/.test(H(r,'csco'))); ok(/CQ14/.test(H(r,'jsccr')));
r=P({scn:'rec',site:'rectum',recRT:'yes'}); ok(/^手術 ± 術後化療/.test(H(r,'csco'))); eq(r.short,'手術 (R0)');
r=P({scn:'rec',site:'rectum',recRes:'no'}); ok(/^化放療/.test(H(r,'csco'))); ok(/CQ15/.test(H(r,'jsccr'))); eq(r.short,'化放療');
r=P({scn:'rec',site:'rectum',recRes:'no',recRT:'yes'}); ok(/緩和性治療/.test(H(r,'csco'))); eq(r.short,'全身／緩和治療');
ok(P({scn:'rec',site:'left'}).alerts.some(x=>/針對直腸癌/.test(x)));
r=P({scn:'rec',recType:'mres'}); eq(ids(r),'jsccr,csco,esmo'); ok(/CRS 低：切除轉移灶/.test(H(r,'csco'))); ok(!r.cards[1].list.some(x=>/結腸切除/.test(x))); ok(/術後轉移復發/.test(r.cards[1].basis)&&/術後轉移復發/.test(r.cards[2].basis)); eq(r.stage,'復發');
r=P({scn:'rec',recType:'mres',c_n:true,c_num:true,c_size:true}); ok(/CRS 高/.test(H(r,'csco'))); ok(/CRS 3/.test(r.cards[0].basis));
r=P({scn:'rec',recType:'munres',mmr:'d'}); ok(/pembrolizumab/.test(H(r,'csco'))); ok(/^術後轉移復發/.test(r.cards[0].basis)); ok(r.alerts.some(x=>/conversion/.test(x))); ok(r.cards[0].notes[0].includes('沿用')); ok(!r.cards.some(c=>c.notes.some(x=>/同時性轉移的直腸癌/.test(x))));
r=P({scn:'rec',recType:'munres',mres:'res'}); ok(/第一線/.test(H(r,'jsccr')));   // 殘留的 mres 不影響
r=P({scn:'rec',recType:'perit'}); eq(ids(r),'jsccr,csco,esmo'); ok(/cytoreductive/.test(H(r,'esmo')));
// 全組合
let combos=0;
for(const scn of Object.keys(M.SCN)) for(const site of ['right','left','rectum']) for(const t of ['','tis','t1','t2','t3','t4a','t4b']) for(const nn of ['n0','n1c','n2a','n2b']) for(const mmr of ['unk','p','d'])
 for(const rb of [['unk','unk'],['wt','wt'],['mut','wt'],['wt','mut']]) for(const mres of ['res','pot','unres']) for(const line of ['1','2','3']) for(const recType of Object.keys(M.RECT)) for(const x of [0,1,2,3]){
  const o=Object.assign({},B,{scn,site,t,n:nn,mmr,ras:rb[0],braf:rb[1],mres,line,recType,fit:['fit','vul','frail','fit'][x],prior1:x%2?'iri':'ox',her2:x>1?'pos':'neg',av:['','4','7','12'][x],t3sub:['','a','c','d'][x],mrf:x%2?'pos':'neg',emvi:x>1?'pos':'neg',lat:['none','susp','pos','none'][x],anal:x===1?'yes':'no',resp:x%2?'res':'ccr',preop:x>1?'yes':'no',mm:['m1a','m1b','m1c','m1a'][x],recRes:x%2?'no':'yes',recRT:x>1?'yes':'no',e_sm:x===2,e_vm:x===3,h_lvi:x===1,c_n:x>0,c_num:x>1,c_size:x>2});
  const q=M.pathway(o); combos++;
  if(q.need){ assert.ok((scn==='first'||scn==='adj') && (t===''||(t==='tis'&&nn!=='n0')), JSON.stringify(o)); continue; }
  assert.ok(q.cards.length>=2, JSON.stringify(o)); assert.ok(q.head.length>8 && q.short && q.short!=='—', scn+JSON.stringify(o));
  assert.ok([...q.short].reduce((w,ch)=>w+(ch.charCodeAt(0)<128?0.55:1),0)<=14, q.short);
  const all=JSON.stringify([q.head,q.short,q.stage,q.tnm,q.alerts,q.cards.map(c=>[c.head,c.basis,c.list,c.notes,c.src])]);
  assert.ok(!/undefined|NaN|null|T N M/.test(all), all.slice(0,300));
  q.cards.forEach(c=>assert.ok(c.head&&c.basis&&c.list.length&&c.src&&c.name&&c.year, c.id));
  if(scn==='meta') assert.ok(/^IV[ABC]$/.test(q.stage)); if(scn==='rec') assert.strictEqual(q.stage,'復發');
  if(['first','endo','adj','post'].includes(scn)) assert.ok(!q.cards.some(c=>c.id==='esmo'));
 }
// 分期版的方向
const S=o=>Object.assign({site:'left',basis:'c',t:'',n:'n0',m:'m0',av:'',t3sub:'',mrf:'neg',emvi:'neg',lat:'none'},o); const SD=o=>{const s=S(o); return M.stageDir(s,M.staging(s));};
eq(SD({}).short,'—'); eq(SD({t:'tis'}).short,'內視鏡切除'); eq(SD({t:'t1'}).short,'內視鏡或手術'); eq(SD({t:'t3'}).short,'手術'); eq(SD({t:'t3',basis:'p'}).short,'依危險因子'); eq(SD({t:'t2',basis:'p'}).short,'追蹤'); eq(SD({t:'t3',n:'n1a',basis:'p'}).short,'輔助化療');
eq(SD({site:'rectum',av:'6',t:'t3'}).short,'術前治療或手術'); eq(SD({site:'rectum',av:'6',t:'t2'}).short,'手術 (TME)'); eq(SD({site:'rectum',av:'12',t:'t3'}).short,'手術'); eq(SD({t:'t3',m:'m1a'}).short,'MDT：能否切除'); ok(/術後放療/.test(SD({site:'rectum',av:'6',t:'t3',basis:'p'}).long));
for(const site of ['right','left','rectum']) for(const basis of ['c','p']) for(const t of ['','tis','t1','t2','t3','t4a','t4b']) for(const nn of ['n0','n1a','n2b']) for(const m of ['m0','m1a','m1c']) for(const av of ['','4','12']){ const d=SD({site,basis,t,n:nn,m,av}); assert.ok(d.short&&d.long&&[...d.short].reduce((w,ch)=>w+(ch.charCodeAt(0)<128?0.55:1),0)<=7.05, d.short); combos++; }
  assert.ok(n>20, '斷言數 '+n);
});
