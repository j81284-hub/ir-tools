/* 由 endometrium 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('endometrium/index.html');

test('endometrium：邏輯斷言與輸入組合掃描', () => {
const B={hist:'lg',myo:'none',lvsi:'none',cx:false,adn:'none',serosa:false,vag:false,pperi:false,pln:'none',paln:'none',mucosa:false,aperi:false,mol:'unk',er:'unk',age:'lt60'};
M.METS.forEach(a=>B[a[0]]=false);
const S=o=>{const s=Object.assign({},B,o);const st=M.staging(s);return {s,st,rk:M.risk(s,st),gl:M.guidelines(s,st)}};
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
// FIGO 2023 解剖分期、FIGO 2009、TNM
[[{},'IA1','IA','T1a'],[{myo:'lt50'},'IA2','IA','T1a'],[{myo:'lt50',lvsi:'focal'},'IA2','IA','T1a'],[{myo:'ge50'},'IB','IB','T1b'],[{myo:'ge50',lvsi:'focal'},'IB','IB','T1b'],
 [{adn:'ia3',myo:'lt50'},'IA3','IIIA','T3a'],[{adn:'ia3'},'IA3','IIIA','T3a'],[{adn:'ia3',myo:'ge50'},'IIIA1','IIIA','T3a'],[{adn:'ia3',lvsi:'subst'},'IIIA1','IIIA','T3a'],[{adn:'ia3',hist:'g3'},'IIIA1','IIIA','T3a'],
 [{hist:'serous'},'IC','IA','T1a'],[{hist:'g3'},'IC','IA','T1a'],[{hist:'cs'},'IC','IA','T1a'],
 [{cx:true},'IIA','II','T2'],[{cx:true,myo:'ge50'},'IIA','II','T2'],[{lvsi:'subst',myo:'lt50'},'IIB','IA','T1a'],[{lvsi:'subst',cx:true},'IIB','II','T2'],
 [{hist:'g3',myo:'lt50'},'IIC','IA','T1a'],[{hist:'clear',myo:'ge50'},'IIC','IB','T1b'],[{hist:'serous',cx:true},'IIC','II','T2'],[{hist:'other',myo:'lt50',lvsi:'subst'},'IIC','IA','T1a'],
 [{adn:'yes'},'IIIA1','IIIA','T3a'],[{serosa:true},'IIIA2','IIIA','T3a'],[{serosa:true,adn:'yes'},'IIIA2','IIIA','T3a'],[{vag:true},'IIIB1','IIIB','T3b'],[{pperi:true},'IIIB2','IIIA','T3a'],[{pperi:true,vag:true},'IIIB2','IIIB','T3b'],
 [{mucosa:true},'IVA','IVA','T4']
].forEach(([o,a,f09,T])=>{const r=S(o); eq(r.st.anat,a,JSON.stringify(o)); eq(r.st.f09,f09,JSON.stringify(o)); eq(r.st.T,T,JSON.stringify(o)); eq(r.st.N,'N0'); eq(r.st.M,'M0');});
[[{pln:'micro'},'IIIC1i','IIIC1','N1mi'],[{pln:'macro'},'IIIC1ii','IIIC1','N1a'],[{paln:'micro'},'IIIC2i','IIIC2','N2mi'],[{paln:'macro',pln:'macro'},'IIIC2ii','IIIC2','N2a'],[{pln:'macro',vag:true,hist:'serous'},'IIIC1ii','IIIC1','N1a']
].forEach(([o,a,f09,N])=>{const r=S(o); eq(r.st.anat,a); eq(r.st.f09,f09); eq(r.st.N,N);});
eq(S({mucosa:true,paln:'macro'}).st.anat,'IVA'); eq(S({mucosa:true,paln:'macro'}).st.f09,'IVA');
eq(S({aperi:true}).st.anat,'IVB'); eq(S({aperi:true}).st.f09,'IVB'); eq(S({aperi:true}).st.M,'cM1');
M.METS.forEach(a=>{const r=S({[a[0]]:true,aperi:true}); eq(r.st.anat,'IVC'); eq(r.st.f09,'IVB'); eq(r.rk,'adv');});
// 分子分期
eq(S({hist:'g3',myo:'ge50',mol:'pole'}).st.label,'IAmPOLEmut'); eq(S({cx:true,mol:'pole'}).st.label,'IAmPOLEmut'); eq(S({lvsi:'subst',mol:'pole'}).st.label,'IAmPOLEmut'); eq(S({mol:'pole'}).st.label,'IAmPOLEmut');
eq(S({myo:'lt50',mol:'p53'}).st.label,'IICmp53abn'); eq(S({myo:'ge50',cx:true,mol:'p53'}).st.label,'IICmp53abn'); eq(S({hist:'serous',myo:'lt50',mol:'p53'}).st.label,'IICmp53abn');
eq(S({mol:'p53'}).st.label,'IA1mp53abn'); eq(S({hist:'serous',mol:'p53'}).st.label,'ICmp53abn');
eq(S({myo:'ge50',mol:'mmrd'}).st.label,'IBmMMRd'); eq(S({myo:'lt50',mol:'nsmp'}).st.label,'IA2mNSMP'); eq(S({myo:'lt50'}).st.label,'IA2');
eq(S({pln:'macro',mol:'p53'}).st.label,'IIIC1iimp53abn'); eq(S({pln:'macro',mol:'pole'}).st.stage,'IIIC1ii'); eq(S({adn:'ia3',mol:'pole'}).st.stage,'IA3'); eq(S({serosa:true,mol:'p53'}).st.stage,'IIIA2');
eq(S({hist:'g3',myo:'ge50',mol:'pole'}).st.changed,true); eq(S({myo:'ge50',mol:'mmrd'}).st.changed,false);
// ESGO 2025 風險分組
const rk=(o)=>S(o).rk;
eq(rk({}),'unk'); eq(rk({mol:'mmrd'}),'low'); eq(rk({mol:'p53'}),'low'); eq(rk({mol:'nsmp'}),'low'); eq(rk({hist:'serous',mol:'p53'}),'low'); eq(rk({hist:'g3',mol:'nsmp'}),'low');
eq(rk({myo:'lt50',mol:'pole'}),'low'); eq(rk({myo:'lt50',mol:'mmrd'}),'low'); eq(rk({myo:'lt50',mol:'nsmp',er:'pos'}),'low'); eq(rk({adn:'ia3',mol:'mmrd'}),'low'); eq(rk({myo:'ge50',mol:'pole'}),'low');
eq(rk({hist:'serous',myo:'ge50',cx:true,mol:'pole'}),'low'); eq(rk({lvsi:'subst',mol:'pole'}),'low');
eq(rk({myo:'ge50',mol:'mmrd'}),'int'); eq(rk({myo:'ge50',mol:'nsmp',er:'pos'}),'int'); eq(rk({cx:true,mol:'nsmp',er:'pos'}),'int'); eq(rk({hist:'g3',myo:'lt50',mol:'mmrd'}),'int'); eq(rk({hist:'g3',myo:'ge50',mol:'mmrd',lvsi:'focal'}),'int');
eq(rk({cx:true,mol:'mmrd'}),'hi'); eq(rk({lvsi:'subst',myo:'lt50',mol:'mmrd'}),'hi'); eq(rk({lvsi:'subst',myo:'lt50',mol:'nsmp',er:'pos'}),'hi'); eq(rk({hist:'g3',myo:'lt50',cx:true,mol:'mmrd'}),'hi'); eq(rk({hist:'serous',myo:'lt50',lvsi:'subst',mol:'mmrd'}),'hi');
eq(rk({myo:'lt50',mol:'p53'}),'high'); eq(rk({myo:'ge50',mol:'p53'}),'high'); eq(rk({myo:'lt50',mol:'nsmp',er:'neg'}),'high'); eq(rk({hist:'g3',myo:'lt50',mol:'nsmp',er:'pos'}),'high'); eq(rk({adn:'ia3',mol:'p53'}),'high');
eq(rk({cx:true,mol:'p53'}),'high'); eq(rk({cx:true,mol:'nsmp',er:'neg'}),'high'); eq(rk({pln:'macro',mol:'mmrd'}),'high'); eq(rk({serosa:true,mol:'nsmp',er:'pos'}),'high'); eq(rk({mucosa:true,mol:'p53'}),'high');
eq(rk({pln:'macro',mol:'pole'}),'unc'); eq(rk({mucosa:true,mol:'pole'}),'unc'); eq(rk({myo:'lt50',mol:'nsmp'}),'er'); eq(rk({pln:'macro'}),'unk'); eq(rk({aperi:true}),'adv'); eq(rk({pln:'macro',mol:'nsmp'}),'high');
// 指引
const gl=(o,id)=>S(o).gl.find(g=>g.id===id);
eq(S({}).gl.map(g=>g.id).join(','),'esgo,figo,jsgo');
eq(gl({myo:'lt50',mol:'mmrd'},'esgo').head,'不需要輔助治療'); assert(/陰道近接治療/.test(gl({myo:'ge50',mol:'mmrd'},'esgo').head));n++; assert(/EBRT/.test(gl({cx:true,mol:'mmrd'},'esgo').head));n++;
assert(/同步與輔助化療/.test(gl({myo:'ge50',mol:'p53'},'esgo').head));n++; assert(gl({pln:'macro',mol:'mmrd'},'esgo').list.some(x=>/ICI（± EBRT）/.test(x)));n++; assert(!gl({pln:'macro',mol:'p53'},'esgo').list.some(x=>/ICI（± EBRT）/.test(x)));n++;
assert(/免疫檢查點抑制劑加/.test(gl({mLung:true,mol:'mmrd'},'esgo').head));n++; assert(/可考慮加/.test(gl({mLung:true,mol:'nsmp'},'esgo').head));n++; assert(gl({hist:'serous',myo:'lt50',mol:'p53'},'esgo').list.some(x=>/omentectomy/.test(x)));n++;
eq(gl({myo:'lt50'},'figo').head,'不需要輔助治療'); eq(gl({adn:'ia3'},'figo').head,'不需要輔助治療'); eq(gl({hist:'g3',myo:'ge50',mol:'pole'},'figo').head,'不需要輔助治療');
assert(/陰道近接治療/.test(gl({myo:'ge50',age:'ge60'},'figo').head));n++; eq(gl({myo:'ge50'},'figo').head,'依危險因子個別決定'); eq(gl({hist:'g3',myo:'ge50'},'figo').head,'骨盆 EBRT');
assert(/討論是否加輔助化療/.test(gl({hist:'serous',myo:'lt50'},'figo').head));n++; assert(/討論是否加輔助化療/.test(gl({myo:'lt50',mol:'p53'},'figo').head));n++; eq(gl({hist:'serous'},'figo').head,'依危險因子個別決定');
assert(/輔助化放療或化療/.test(gl({pln:'macro'},'figo').head));n++; assert(gl({aperi:true},'figo').list.some(x=>/cytoreductive/.test(x)));n++; assert(!gl({mLung:true},'figo').list.some(x=>/cytoreductive/.test(x)));n++;
assert(/可省略骨盆淋巴結廓清/.test(gl({myo:'lt50'},'jsgo').head));n++; assert(/加骨盆淋巴結廓清/.test(gl({myo:'ge50'},'jsgo').head));n++; assert(/加骨盆淋巴結廓清/.test(gl({hist:'g3'},'jsgo').head));n++;
assert(gl({vag:true},'jsgo').list.some(x=>/radical hysterectomy/.test(x)));n++; assert(gl({mLung:true,hist:'cs'},'jsgo').list.some(x=>/ifosfamide/.test(x)));n++;
// 全組合
let combos=0; const seen=new Set();
for(const hist of Object.keys(M.HIST)) for(const myo of ['none','lt50','ge50']) for(const lvsi of ['none','focal','subst']) for(const cx of [false,true]) for(const adn of ['none','ia3','yes'])
 for(const serosa of [false,true]) for(const vag of [false,true]) for(const pperi of [false,true]) for(const pln of ['none','micro','macro']) for(const paln of ['none','macro']) for(const mucosa of [false,true]) for(const aperi of [false,true]) for(const mLung of [false,true])
 for(const mol of Object.keys(M.MOL)){ for(const er of (mol==='nsmp'?['unk','pos','neg']:['unk'])){
  const r=S({hist,myo,lvsi,cx,adn,serosa,vag,pperi,pln,paln,mucosa,aperi,mLung,mol,er}); combos++; seen.add(r.st.anat);
  assert(/^(IA1|IA2|IA3|IB|IC|IIA|IIB|IIC|IIIA1|IIIA2|IIIB1|IIIB2|IIIC1i{1,2}|IIIC2i{1,2}|IVA|IVB|IVC)$/.test(r.st.anat), r.st.anat);
  assert(M.F09_ROWS.some(x=>x[0]===r.st.f09)); assert(M.RISK[r.rk]);
  assert(r.gl.length===3 && r.gl.every(g=>g.head&&g.list.length&&g.src&&g.basis), JSON.stringify(r.s));
  const e=M.enSummary(r.s,r.st); assert(/^[\x20-\x7e]+$/.test(e) && e.endsWith('.'), e);
  const a=r.st.anat;
  if(mLung) assert(a==='IVC'); else if(aperi) assert(a==='IVB'); else if(mucosa) assert(a==='IVA'); else if(paln!=='none') assert(/^IIIC2/.test(a)); else if(pln!=='none') assert(/^IIIC1/.test(a));
  if(/^I[ABC]|^II[ABC]/.test(a)){ if(M.HIST[hist][2]) assert(a==='IC'||a==='IIC'); else assert(a!=='IC'&&a!=='IIC'); if(mol==='pole'&&a!=='IA3') assert(r.st.label==='IAmPOLEmut'); if(mol==='pole') assert(r.rk==='low'); }
  if(mol==='unk'&&!mLung&&!aperi) assert(r.rk==='unk');
  if((mol==='p53')&&/^I[ABC]|^II[ABC]/.test(a)&&a!=='IA3'&&myo!=='none') assert(r.st.label==='IICmp53abn'&&r.rk==='high');
 }}
eq(seen.size,18); // 全組合沒有掃 paln 微轉移，IIIC2i 另有單項測試
  assert.ok(n>20, '斷言數 '+n);
});
