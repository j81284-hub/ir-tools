/* 由 cervix 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('cervix/index.html');

test('cervix：邏輯斷言與輸入組合掃描', () => {
const B={micro:false,depth:'le3',size:'',vag:'none',param:false,wall:false,hydro:false,mucosa:false,pln:false,paln:false,nb:'r',hist:'scc',lvsi:'unk',fert:false,pdl1:'unk'};
M.METS.forEach(a=>B[a[0]]=false);
const S=o=>{const s=Object.assign({},B,o);const st=M.staging(s);return {s,st,gl:M.guidelines(s,st)}};
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
// FIGO 2018 界線
[[{micro:true,depth:'le3'},'IA1','T1a1'],[{micro:true,depth:'le5'},'IA2','T1a2'],[{micro:true,depth:'gt5',size:'1'},'IB1','T1b1'],
 [{size:'0.5'},'IB1','T1b1'],[{size:'2'},'IB1','T1b1'],[{size:'2.1'},'IB2','T1b2'],[{size:'4'},'IB2','T1b2'],[{size:'4.1'},'IB3','T1b3'],
 [{size:'4',vag:'up'},'IIA1','T2a1'],[{size:'4.1',vag:'up'},'IIA2','T2a2'],[{size:'2',param:true},'IIB','T2b'],[{size:'2',param:true,vag:'up'},'IIB','T2b'],
 [{vag:'low'},'IIIA','T3a'],[{vag:'low',param:true},'IIIA','T3a'],[{wall:true},'IIIB','T3b'],[{hydro:true,vag:'low'},'IIIB','T3b'],
 [{mucosa:true,wall:true},'IVA','T4'],[{},'IB','T1b'],[{vag:'up'},'IIA','T2a']
].forEach(([o,stg,T])=>{const r=S(o); eq(r.st.stage,stg,JSON.stringify(o)); eq(r.st.T,T); eq(r.st.N,'N0'); eq(r.st.M,'M0');});
// 淋巴結：IIIC 不論 T；r/p
eq(S({size:'1',pln:true}).st.stage,'IIIC1r'); eq(S({size:'1',pln:true,nb:'p'}).st.stage,'IIIC1p');
eq(S({size:'1',pln:true,paln:true}).st.stage,'IIIC2r'); eq(S({size:'1',paln:true}).st.N,'N2'); eq(S({wall:true,pln:true}).st.stage,'IIIC1r');
eq(S({mucosa:true,paln:true}).st.stage,'IVA'); eq(S({mucosa:true,paln:true}).st.N,'N2');
// 遠端轉移
M.METS.forEach(a=>{const r=S({size:'1',[a[0]]:true}); eq(r.st.stage,'IVB'); eq(r.st.M,'cM1'); eq(r.st.cat,'met');});
// 治療分類
eq(S({micro:true}).st.cat,'IA1'); eq(S({micro:true,depth:'le5'}).st.cat,'IA2'); eq(S({size:'3'}).st.cat,'early'); eq(S({size:'3',vag:'up'}).st.cat,'early');
eq(S({size:'5'}).st.cat,'bulky'); eq(S({size:'5',vag:'up'}).st.cat,'bulky'); eq(S({size:'1',param:true}).st.cat,'lacc'); eq(S({size:'1',pln:true}).st.cat,'lacc'); eq(S({mucosa:true}).st.cat,'lacc');
// 指引內容
const head=(o,id)=>S(o).gl.find(g=>g.id===id);
eq(S({}).gl.length,3); eq(S({}).gl.map(g=>g.id).join(','),'esgo,figo,jsgo');
assert(/conization/.test(head({micro:true},'esgo').head));n++;
assert(head({micro:true,lvsi:'yes'},'esgo').list.some(x=>/SLN/.test(x)&&/LVSI 陽性/.test(x)));n++;
assert(/骨盆淋巴結廓清/.test(head({micro:true,lvsi:'yes'},'jsgo').head));n++;
eq(head({micro:true,lvsi:'no'},'jsgo').head,'Simple hysterectomy');
assert(/CCRT/.test(head({size:'5'},'figo').head));n++;
assert(/多專科/.test(head({size:'5'},'esgo').head));n++;
assert(/IGBT/.test(head({size:'3',param:true},'esgo').head));n++;
assert(head({size:'3',param:true,paln:true},'figo').list.some(x=>/extended field/.test(x)));n++;
assert(head({size:'3',param:true,paln:true},'figo').list.some(x=>/排除了主動脈旁/.test(x)));n++;
assert(!head({size:'3',param:true},'figo').list.some(x=>/排除了主動脈旁/.test(x)));n++;
assert(head({mucosa:true},'figo').list.some(x=>/exenteration/.test(x)));n++;
assert(/延伸照野/.test(head({size:'3',paln:true},'jsgo').head));n++;
eq(head({size:'3',pln:true},'jsgo').head,'CCRT 或手術'); eq(head({wall:true,pln:true},'jsgo').head,'CCRT；不建議手術'); eq(head({size:'3',param:true},'jsgo').head,'CCRT');
assert(head({mLung:true,pdl1:'neg'},'esgo').list.some(x=>/CPS <1/.test(x)));n++;
assert(head({mLung:true,pdl1:'pos'},'esgo').list.some(x=>/加 pembrolizumab/.test(x)));n++;
// 保留生育
assert(head({size:'1.5',fert:true},'esgo').notes.some(x=>/<2 cm 的鱗狀細胞癌/.test(x)));n++;
assert(head({size:'3',fert:true},'esgo').notes.some(x=>/已 ≥2 cm/.test(x)));n++;
assert(head({size:'1.5',fert:true,hist:'nec'},'esgo').notes.some(x=>/不建議/.test(x)));n++;
assert(!head({size:'3',param:true,fert:true},'esgo').notes.some(x=>/保留生育/.test(x)));n++;
// 英文摘要：ASCII、一句
let combos=0;
for(const micro of [false,true]) for(const depth of ['le3','le5','gt5']) for(const size of ['','1','2','3','4','5']) for(const vag of ['none','up','low'])
 for(const param of [false,true]) for(const wall of [false,true]) for(const hydro of [false,true]) for(const mucosa of [false,true])
 for(const pln of [false,true]) for(const paln of [false,true]) for(const mLung of [false,true]) for(const fert of [false,true]) for(const lvsi of ['unk','yes']){
  const r=S({micro,depth,size,vag,param,wall,hydro,mucosa,pln,paln,mLung,fert,lvsi}); combos++;
  assert(/^(IA1|IA2|IB|IB1|IB2|IB3|IIA|IIA1|IIA2|IIB|IIIA|IIIB|IIIC1[rp]|IIIC2[rp]|IVA|IVB)$/.test(r.st.stage), r.st.stage);
  assert(r.gl.length===3 && r.gl.every(g=>g.head&&g.list.length&&g.src&&g.basis));
  const e=M.enSummary(r.s,r.st); assert(/^[\x20-\x7e]+$/.test(e) && e.endsWith('.') && (e.match(/\. /g)||[]).length===0, e);
  if(mLung) assert(r.st.stage==='IVB'); else if(mucosa) assert(r.st.stage==='IVA'); else if(paln) assert(/^IIIC2/.test(r.st.stage)); else if(pln) assert(/^IIIC1/.test(r.st.stage));
 }
// RECIST
eq(M.recist({rb:'100',rc:'70',rnt:'none'}).overall,'PR'); eq(M.recist({rb:'100',rc:'71',rnt:'none'}).overall,'SD'); eq(M.recist({rb:'100',rn:'50',rc:'60',rnt:'none'}).overall,'PD');
eq(M.recist({rb:'100',rc:'0',rnt:'non'}).overall,'PR'); eq(M.recist({rb:'100',rc:'0',rnt:'cr'}).overall,'CR'); eq(M.recist({rb:'100',rc:'50',rnew:true}).overall,'PD'); eq(M.recist({rb:'',rc:'5'}),null);
  assert.ok(n>20, '斷言數 '+n);
});
