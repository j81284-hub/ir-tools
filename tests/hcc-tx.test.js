/* 由 hcc-tx 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('hcc-tx/index.html');

test('hcc-tx：邏輯斷言與輸入組合掃描', () => {
const B={scn:'first',n:'',s1:'',s2:'',s3:'',vi:'none',n1:false,m1:false,ps:'0',bili:'',alb:'',inr:'',asc:'1',he:'1',cpManual:'A',decomp:false,lt:false,afp:'',adjPrior:'res',adjHigh:false,hbv:false,recPrior:'res',recPat:'intra',ltWait:true,pltTime:'ge1',pltPat:'sol',pltTki:false,taceN:'1',taceResp:'or',taceUns:false,taceLiver:false,sysPrior:'ab',sysWhy:'pd',sysLine:'2',u_sor:false,u_len:false,u_rego:false,u_cabo:false,u_ram:false,u_ici:false,u_pd1:false};
const P=o=>M.pathway(Object.assign({},B,o));
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++}; const ok=(c,m)=>{assert(c,m);n++};
const ids=r=>r.cards.map(c=>c.id).join(','), head=(r,id)=>r.cards.find(c=>c.id===id).head;
// 需要腫瘤資料的情境
['first','rec','lt','tace'].forEach(s=>{ok(P({scn:s}).need); eq(P({scn:s}).cards.length,0);});
['adj','postlt','sys'].forEach(s=>{eq(P({scn:s}).need,null); ok(P({scn:s}).cards.length>=4);});
// 首次治療：沿用分期工具的卡，不含 NCCN
let r=P({n:'1',s1:'3'}); ok(!/nccn/.test(ids(r))); ok(/bclc/.test(ids(r))&&/tlca/.test(ids(r))); eq(r.restage.stage,'A'); ok(/^BCLC A/.test(r.head));
eq(P({n:'4',s1:'4'}).restage.stage,'B'); eq(P({n:'1',s1:'3',vi:'macro'}).restage.stage,'C'); eq(P({n:'1',s1:'3',cpManual:'C'}).restage.stage,'D');
// 根治治療後
r=P({scn:'adj'}); eq(ids(r),'esmo,aasld,bclc,klca,cnlc,tlca,jsh,apasl'); ok(/不建議輔助/.test(head(r,'esmo'))); ok(/2025 更新/.test(head(r,'aasld'))); eq(r.alerts.length,0);
ok(r.cards.find(c=>c.id==='aasld').list.some(x=>/HR 0\.90/.test(x))); ok(r.cards.find(c=>c.id==='aasld').list.some(x=>/二手資料/.test(x)));
eq(P({scn:'adj',hbv:true}).alerts.length,1); ok(/高復發風險者建議/.test(head(P({scn:'adj',adjHigh:true}),'cnlc')));
// 復發
r=P({scn:'rec',n:'1',s1:'2.5',lt:true}); ok(/救援性肝移植/.test(r.head)); eq(head(r,'aasld'),'救援性肝移植'); ok(r.k.milan);
r=P({scn:'rec',n:'1',s1:'2.5'}); eq(r.head,'再切除或消融'); eq(head(r,'aasld'),'局部治療 (LRT)');
r=P({scn:'rec',n:'4',s1:'4',lt:true}); ok(!r.k.milan); ok(/降期/.test(r.head));
r=P({scn:'rec',n:'2',s1:'3',m1:true}); ok(/全身性治療/.test(r.head)); eq(r.restage.stage,'C'); ok(r.alerts.some(x=>/BCLC C/.test(x)));
r=P({scn:'rec',n:'1',s1:'2',recPrior:'abl',recPat:'local'}); ok(/SBRT/.test(head(r,'esmo'))); ok(r.alerts.some(x=>/再消融/.test(x)));
eq(P({scn:'rec',n:'1',s1:'2',cpManual:'C'}).head,'最佳支持療法');
// Milan 界線
ok(P({scn:'lt',n:'1',s1:'5'}).k.milan); ok(!P({scn:'lt',n:'1',s1:'5.1'}).k.milan); ok(P({scn:'lt',n:'3',s1:'3'}).k.milan); ok(!P({scn:'lt',n:'3',s1:'3.1'}).k.milan); ok(!P({scn:'lt',n:'4',s1:'2'}).k.milan); ok(!P({scn:'lt',n:'1',s1:'3',vi:'macro'}).k.milan); ok(!P({scn:'lt',n:'1',s1:'3',n1:true}).k.milan);
// 移植候選
r=P({scn:'lt',n:'1',s1:'4',lt:true}); ok(/橋接/.test(r.head)); eq(r.alerts.length,0); eq(P({scn:'lt',n:'1',s1:'4',lt:true,ltWait:false}).head,'列入移植');
ok(/降期/.test(P({scn:'lt',n:'3',s1:'6',lt:true}).head)); ok(/AFP >1,000/.test(P({scn:'lt',n:'1',s1:'4',afp:'1500'}).head)); ok(!/AFP >1,000/.test(P({scn:'lt',n:'1',s1:'4',afp:'1000'}).head));
r=P({scn:'lt',n:'1',s1:'4',vi:'macro'}); ok(/不適合移植/.test(r.head)); ['aasld','esmo','klca'].forEach(i=>ok(/不符合 Milan/.test(head(r,i))));
eq(P({scn:'lt',n:'1',s1:'4'}).alerts.length,1);
// 移植後復發
r=P({scn:'postlt'}); eq(r.head,'切除，或局部治療'); ok(/免疫檢查點/.test(head(r,'aasld'))); ok(r.alerts.some(x=>/避免免疫檢查點/.test(x)));
ok(/TKI/.test(P({scn:'postlt',pltPat:'multi'}).head)&&/避免免疫治療/.test(P({scn:'postlt',pltPat:'multi'}).head)); ok(/ramucirumab/.test(P({scn:'postlt',pltPat:'multi',pltTki:true,afp:'400'}).head)); ok(!/ramucirumab/.test(P({scn:'postlt',pltPat:'multi',pltTki:true,afp:'399'}).head));
ok(/個別討論/.test(P({scn:'postlt',pltTime:'lt1'}).head)); ok(/沒有明確建議/.test(head(P({scn:'postlt',pltTime:'lt1'}),'esmo')));
// TACE
const T={scn:'tace',n:'4',s1:'4'};
ok(/重複 TACE/.test(P(T).head)); ok(/可再做一次/.test(P({...T,taceResp:'none'}).head)); ok(/可再做一次/.test(P({...T,taceResp:'pd'}).head));
ok(/停止 TACE/.test(P({...T,taceN:'2',taceResp:'none'}).head)); ok(/停止 TACE/.test(P({...T,taceN:'2',taceResp:'pd'}).head)); ok(/重複 TACE/.test(P({...T,taceN:'2',taceResp:'or'}).head));
ok(/停止 TACE/.test(P({...T,vi:'macro'}).head)); ok(/停止 TACE/.test(P({...T,m1:true}).head)); ok(/停止 TACE/.test(P({...T,taceUns:true}).head)); ok(/停止 TACE/.test(P({...T,taceLiver:true}).head)); eq(P({...T,cpManual:'C'}).head,'最佳支持療法');
ok(/免疫治療為第一線/.test(head(P({...T,taceN:'2',taceResp:'none'}),'tlca'))); ok(/不適合 TACE/.test(head(P({scn:'tace',n:'6',s1:'6'}),'tlca'))); ok(/TACE，可併/.test(head(P({scn:'tace',n:'5',s1:'6'}),'tlca'))); ok(/血管侵犯或肝外轉移/.test(head(P({...T,vi:'major'}),'tlca')));
ok(P({scn:'tace',n:'6',s1:'6'}).cards.find(c=>c.id==='tlca').list.some(x=>/＝12，超出/.test(x))); ok(P({scn:'tace',n:'5',s1:'6'}).cards.find(c=>c.id==='tlca').list.some(x=>/＝11，在 up-to-11 內/.test(x)));
// 全身性治療之後
['ab','dt','ni'].forEach(p=>{r=P({scn:'sys',sysPrior:p}); ok(/lenvatinib 或 sorafenib/.test(r.head)); ok(/Lenvatinib/.test(head(r,'esmo'))); eq(head(r,'aasld'),'Sorafenib 或 lenvatinib');});
r=P({scn:'sys',sysPrior:'sor'}); ok(/Regorafenib 或 cabozantinib/.test(r.head)&&!/ramucirumab/.test(r.head)); ok(/ramucirumab/.test(P({scn:'sys',sysPrior:'sor',afp:'400'}).head));
ok(/Sorafenib/.test(P({scn:'sys',sysPrior:'len'}).head)); ok(/Cabozantinib 或 regorafenib/.test(head(P({scn:'sys',sysPrior:'len'}),'aasld')));
r=P({scn:'sys',cpManual:'C'}); eq(r.head,'最佳支持療法'); ok(r.cards.every(c=>/支持療法|不在第二線/.test(c.head)));
ok(P({scn:'sys',ps:'2'}).alerts.some(x=>/ECOG 2/.test(x))); ok(P({scn:'sys',cpManual:'B'}).alerts.some(x=>/Child-Pugh B/.test(x))); ok(P({scn:'sys'}).alerts.some(x=>/健保/.test(x)));
// JSH 2021
const K=o=>M.core(Object.assign({},B,o));
eq(M.jshAlgo(K({n:'1',s1:'3'})),'切除或 RFA'); eq(M.jshAlgo(K({n:'1',s1:'3.1'})),'切除'); eq(M.jshAlgo(K({n:'3',s1:'3'})),'切除或經皮消融'); eq(M.jshAlgo(K({n:'2',s1:'4'})),'切除；其次栓塞');
ok(/^栓塞/.test(M.jshAlgo(K({n:'4',s1:'2'})))); ok(/可切除就切除/.test(M.jshAlgo(K({n:'1',s1:'2',vi:'macro'})))); eq(M.jshAlgo(K({n:'1',s1:'2',m1:true})),'藥物治療');
ok(/肝移植/.test(M.jshAlgo(K({n:'5',s1:'5',cpManual:'C',afp:'500'})))); ok(/緩和/.test(M.jshAlgo(K({n:'5',s1:'5',cpManual:'C',afp:'501'})))); ok(/緩和/.test(M.jshAlgo(K({n:'6',s1:'2',cpManual:'C'})))); ok(/肝移植/.test(M.jshAlgo(K({n:'1',s1:'5',cpManual:'C',afp:'900'}))));
['adj','rec','lt','postlt','tace','sys'].forEach(sc=>ok(P({scn:sc,n:'2',s1:'3'}).cards.some(c=>c.id==='jsh'), sc));
ok(/照初發的演算法：切除或經皮消融/.test(head(P({scn:'rec',n:'2',s1:'3'}),'jsh')));
ok(/符合條件：肝移植/.test(head(P({scn:'lt',n:'4',s1:'4',decomp:true}),'jsh'))); ok(/失代償/.test(head(P({scn:'lt',n:'4',s1:'4'}),'jsh'))); ok(/超出 Milan 與 5-5-500/.test(head(P({scn:'lt',n:'4',s1:'4',afp:'600'}),'jsh'))); ok(/不符合 Milan/.test(head(P({scn:'lt',n:'1',s1:'3',vi:'macro'}),'jsh')));
ok(/可切除就切除/.test(head(P({scn:'postlt'}),'jsh'))); ok(/mTOR/.test(head(P({scn:'postlt',pltPat:'multi'}),'jsh')));
ok(/不應答/.test(head(P({...T,taceN:'2',taceResp:'none'}),'jsh'))&&/改藥物治療/.test(head(P({...T,taceN:'2',taceResp:'none'}),'jsh'))); ok(/兩次後/.test(head(P(T),'jsh'))); ok(/改藥物治療/.test(head(P({...T,vi:'macro'}),'jsh')));
ok(/Regorafenib/.test(head(P({scn:'sys',sysPrior:'sor'}),'jsh'))); ok(/lenvatinib、regorafenib.*值得考慮/.test(head(P({scn:'sys',sysPrior:'ab'}),'jsh'))); ok(/^Sorafenib、regorafenib.*值得考慮/.test(head(P({scn:'sys',sysPrior:'len'}),'jsh'))); ok(P({scn:'sys',sysPrior:'ab'}).cards.find(c=>c.id==='jsh').notes[0].includes('流程'));
// 全組合：每張卡都有標題、條文、出處
let combos=0;
for(const scn of Object.keys(M.SCN)) for(const nn of ['','1','3','5']) for(const s1 of ['','2','4','8']) for(const vi of ['none','macro','major']) for(const m1 of [false,true]) for(const cp of ['A','B','C']) for(const ps of ['0','1','2','3']) for(const lt of [false,true]) for(const afp of ['','500','2000'])
 for(const x of [0,1,2,3,4,5]){
  const o={scn,n:nn,s1,vi,m1,cpManual:cp,ps,lt,afp, adjPrior:x%2?'abl':'res',adjHigh:x>2,hbv:x>3,recPrior:x%2?'abl':'res',recPat:x%3?'local':'intra',ltWait:x%2===0,pltTime:x%2?'lt1':'ge1',pltPat:x%3?'multi':'sol',pltTki:x>3,taceN:x%2?'2':'1',taceResp:['or','none','pd'][x%3],taceUns:x===5,taceLiver:x===4,sysPrior:['ab','dt','ni','len','sor','sor'][x],sysWhy:x%2?'intol':'pd',sysLine:['2','3','4'][x%3],u_sor:x===2,u_len:x===4,u_rego:x>3,u_cabo:x===5,u_ram:x===1,u_ici:x===3,u_pd1:x===0};
  const r=P(o); combos++;
  if(r.need){ assert(['first','rec','lt','tace'].includes(scn) && (nn===''||s1==='')); continue; }
  assert(r.head && r.head!=='—', JSON.stringify(o)); assert(r.cards.length>=4, scn);
  r.cards.forEach(c=>assert(c.name&&c.year&&c.head&&c.list&&c.list.length&&c.src, scn+' '+c.id+' '+JSON.stringify(o)));
  assert(!r.cards.some(c=>c.id==='nccn'));
 }
// 第三線以後
r=P({scn:'sys',sysLine:'2'}); ok(!r.left);
r=P({scn:'sys',sysPrior:'sor',sysLine:'3',u_rego:true}); eq(r.head,'Cabozantinib，或臨床試驗'); ok(r.left[0].startsWith('臨床試驗')); ok(r.left.some(x=>/CELESTIAL 收的病人/.test(x))); ok(!r.left.some(x=>/^Regorafenib/.test(x))); ok(!r.left.some(x=>/^Sorafenib/.test(x))); ok(r.left.some(x=>/^Lenvatinib/.test(x))); ok(r.left.some(x=>/nivolumab–ipilimumab 或 pembrolizumab/.test(x))); ok(r.left.some(x=>/請在第 2 節填 AFP/.test(x)));
eq(r.cards.length,7); ok(/第三線：cabozantinib/.test(head(r,'bclc'))); ok(/唯一/.test(head(r,'aasld'))); ok(/只寫到第二線/.test(head(r,'tlca'))); ok(r.alerts.some(x=>/自費或臨床試驗/.test(x))); ok(/^第三線；第一線 sorafenib；用過 sorafenib、regorafenib/.test(r.cards[0].basis));
r=P({scn:'sys',sysPrior:'sor',sysLine:'3',u_rego:true,afp:'500'}); ok(r.left.some(x=>/^Ramucirumab：AFP ≥400 ng\/mL 符合/.test(x)));
r=P({scn:'sys',sysPrior:'sor',sysLine:'3',u_rego:true,afp:'100'}); ok(!r.left.some(x=>/^Ramucirumab/.test(x)));
r=P({scn:'sys',sysPrior:'sor',sysLine:'4',u_rego:true,u_pd1:true}); eq(r.head,'臨床試驗，或依序用還沒用過的藥'); ok(r.left.some(x=>/第四線以後沒有資料/.test(x))); ok(r.left.some(x=>/再挑戰/.test(x))); ok(r.alerts.some(x=>/第四線以後沒有隨機試驗/.test(x)));
r=P({scn:'sys',sysPrior:'sor',sysLine:'3',u_cabo:true}); eq(r.head,'臨床試驗，或依序用還沒用過的藥'); ok(!r.left.some(x=>/^Cabozantinib/.test(x))); ok(r.left.some(x=>/^Regorafenib：RESORCE/.test(x)));
r=P({scn:'sys',sysPrior:'ab',sysLine:'3',u_len:true}); eq(r.head,'臨床試驗，或依序用還沒用過的藥'); ok(r.left.some(x=>/沒用過 sorafenib 時，KLCA/.test(x))); ok(r.left.some(x=>/^Sorafenib：/.test(x))); ok(!r.left.some(x=>/^Lenvatinib/.test(x))); ok(r.left.some(x=>/再挑戰/.test(x))); ok(r.left.some(x=>/沒用過 sorafenib 時沒有第三期證據/.test(x)));
r=P({scn:'sys',sysPrior:'ab',sysLine:'3',u_sor:true}); eq(r.head,'Cabozantinib，或臨床試驗');
r=P({scn:'sys',sysPrior:'len',sysLine:'3',u_sor:true}); eq(r.head,'Cabozantinib，或臨床試驗'); ok(/用過 lenvatinib、sorafenib/.test(r.cards[0].basis));
r=P({scn:'sys',sysLine:'3',cpManual:'C'}); eq(r.head,'最佳支持療法'); eq(r.left.length,0); ok(r.alerts.some(x=>/Child-Pugh C 或 ECOG ≥3/.test(x)));
ok(P({scn:'sys',sysLine:'3',ps:'2'}).alerts.some(x=>/ECOG 2/.test(x))); ok(P({scn:'sys',sysLine:'3',cpManual:'B'}).alerts.some(x=>/Child-Pugh B/.test(x)));
['3','4'].forEach(L=>['ab','dt','ni','len','sor'].forEach(p=>{ const q=P({scn:'sys',sysLine:L,sysPrior:p}); eq(q.cards.length,7); ok(q.left.length>=5); ok(!/undefined|null|NaN/.test(JSON.stringify([q.head,q.left,q.alerts,q.cards.map(c=>[c.head,c.list,c.notes,c.basis])]))); }));
eq(M.FOLLOW.length,6); eq(M.TERMS.length,7);
  assert.ok(n>20, '斷言數 '+n);
});
