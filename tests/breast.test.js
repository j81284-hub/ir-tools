/* 由 breast 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('breast/index.html');

test('breast：邏輯斷言與輸入組合掃描', () => {
const B={side:'l',size:'',tis:false,t0:false,t4a:false,t4b:false,t4d:false,node:'n0',hr:'unk',her2:'unk',lum:'A',meno:'post',brca:'unk',pdl1:'unk'};
M.METS.forEach(a=>B[a[0]]=false);
const S=o=>{const s=Object.assign({},B,o);const st=M.staging(s);return {s,st,gl:M.guidelines(s,st)}};
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
[['0.1','T1mi'],['0.2','T1a'],['0.5','T1a'],['0.6','T1b'],['1','T1b'],['1.1','T1c'],['2','T1c'],['2.1','T2'],['5','T2'],['5.1','T3']].forEach(([z,T])=>eq(S({size:z}).st.T,T,z));
eq(S({size:'1',t4a:true}).st.T,'T4a'); eq(S({size:'1',t4b:true}).st.T,'T4b'); eq(S({size:'1',t4a:true,t4b:true}).st.T,'T4c'); eq(S({size:'1',t4a:true,t4d:true}).st.T,'T4d'); eq(S({tis:true}).st.T,'Tis'); eq(S({t0:true}).st.T,'T0'); eq(S({}).st.T,'TX');
// 解剖分期組合
const SZ={T1:'1.5',T2:'3',T3:'6'};
[['T1','n0','IA'],['T1','n1mi','IB'],['T1','n1','IIA'],['T2','n0','IIA'],['T2','n1mi','IIB'],['T2','n1','IIB'],['T3','n0','IIB'],['T3','n1','IIIA'],['T3','n1mi','IIIA'],
 ['T1','n2a','IIIA'],['T1','n2b','IIIA'],['T2','n2a','IIIA'],['T3','n2b','IIIA'],['T1','n3a','IIIC'],['T2','n3b','IIIC'],['T3','n3c','IIIC']
].forEach(([t,nk,stg])=>eq(S({size:SZ[t],node:nk}).st.stage,stg,t+nk));
eq(S({t0:true,node:'n1mi'}).st.stage,'IB'); eq(S({t0:true,node:'n1'}).st.stage,'IIA'); eq(S({t0:true,node:'n2a'}).st.stage,'IIIA'); eq(S({t0:true}).st.stage,'—'); eq(S({tis:true}).st.stage,'0'); eq(S({}).st.stage,'—');
['n0','n1','n2a','n2b'].forEach(nk=>['t4a','t4b','t4d'].forEach(k=>eq(S({size:'2',[k]:true,node:nk}).st.stage,'IIIB')));
['n3a','n3b','n3c'].forEach(nk=>eq(S({size:'2',t4b:true,node:nk}).st.stage,'IIIC'));
M.METS.forEach(a=>{eq(S({size:'1',[a[0]]:true}).st.stage,'IV'); eq(S({size:'1',[a[0]]:true}).st.M,'M1');});
// 亞型
eq(M.subtype({hr:'pos',her2:'neg',lum:'A'}),'lumA'); eq(M.subtype({hr:'pos',her2:'low',lum:'B'}),'lumB'); eq(M.subtype({hr:'pos',her2:'pos'}),'her2hr'); eq(M.subtype({hr:'low',her2:'pos'}),'her2hr'); eq(M.subtype({hr:'neg',her2:'pos'}),'her2');
eq(M.subtype({hr:'neg',her2:'neg'}),'tn'); eq(M.subtype({hr:'neg',her2:'low'}),'tn'); eq(M.subtype({hr:'low',her2:'neg'}),'low'); eq(M.subtype({hr:'unk',her2:'neg'}),'unk'); eq(M.subtype({hr:'pos',her2:'unk'}),'unk');
// 指引
const head=(o,id)=>S(o).gl.find(g=>g.id===id).head, list=(o,id)=>S(o).gl.find(g=>g.id===id).list;
eq(S({size:'2'}).gl.map(g=>g.id).join(','),'esmo,jbcs'); eq(S({}).gl.length,0);
const LA={hr:'pos',her2:'neg',lum:'A'}, LB={hr:'pos',her2:'neg',lum:'B'}, H={hr:'neg',her2:'pos'}, TN={hr:'neg',her2:'neg'};
assert(/多數不需要化療/.test(head({size:'1.5',...LA},'esmo')));n++; assert(/化療後接內分泌/.test(head({size:'1.5',...LB},'esmo')));n++;
assert(list({size:'1.5',...LA,meno:'pre'},'esmo').some(x=>/OFS ＋ tamoxifen/.test(x)));n++; assert(list({size:'1.5',...LA,meno:'post'},'esmo').some(x=>/停經後：AI/.test(x)));n++;
assert(list({size:'3',node:'n1',...LB},'esmo').some(x=>/abemaciclib/.test(x)));n++; assert(!list({size:'1.5',...LB},'esmo').some(x=>/abemaciclib/.test(x)));n++;
assert(/術前化療併 trastuzumab–pertuzumab/.test(head({size:'3',...H},'esmo')));n++; assert(/術前化療併 trastuzumab–pertuzumab/.test(head({size:'1.5',node:'n1',...H},'esmo')));n++; assert(/先手術/.test(head({size:'0.8',...H},'esmo')));n++; assert(/手術或術前治療/.test(head({size:'1.5',...H},'esmo')));n++;
assert(list({size:'3',hr:'pos',her2:'pos'},'esmo').some(x=>/neratinib/.test(x)));n++;
eq(head({size:'3',...TN},'esmo'),'術前化療併 pembrolizumab'); eq(head({size:'1.5',node:'n1',...TN},'esmo'),'術前化療併 pembrolizumab'); eq(head({size:'1.5',...TN},'esmo'),'術前化療為首選'); eq(head({size:'0.8',...TN},'esmo'),'手術；化療依風險決定');
assert(list({size:'3',hr:'low',her2:'neg'},'esmo').some(x=>/1–9%/.test(x)));n++;
eq(head({size:'3',mBone:true,...LA},'esmo'),'CDK4/6 抑制劑併內分泌治療'); eq(head({size:'3',mBone:true,...H},'esmo'),'Pertuzumab–trastuzumab–docetaxel');
eq(head({size:'3',mBone:true,...TN,pdl1:'pos'},'esmo'),'化療併免疫檢查點抑制劑'); eq(head({size:'3',mBone:true,...TN,pdl1:'neg',brca:'yes'},'esmo'),'PARP inhibitor 或含鉑化療'); eq(head({size:'3',mBone:true,...TN,pdl1:'neg',brca:'no'},'esmo'),'Taxane 單藥化療'); eq(head({size:'3',mBone:true,...TN},'esmo'),'先驗 PD-L1 與 gBRCA');
assert(list({size:'3',mBone:true,hr:'pos',her2:'low'},'esmo').some(x=>/trastuzumab deruxtecan/.test(x)));n++; assert(!list({size:'3',mBone:true,...LA},'esmo').some(x=>/trastuzumab deruxtecan/.test(x)));n++;
assert(list({size:'3',mBrain:true,...H},'esmo').some(x=>/tucatinib/.test(x)&&/腦轉移/.test(x)));n++;
assert(/LH-RH/.test(head({size:'2',...LA,meno:'pre'},'jbcs')));n++; assert(/aromatase/.test(head({size:'2',...LA},'jbcs')));n++; assert(/pertuzumab/.test(head({size:'2',...H},'jbcs')));n++; assert(/含鉑/.test(head({size:'2',...TN},'jbcs')));n++;
assert(/CDK4\/6/.test(head({size:'2',mLung:true,...LA},'jbcs')));n++; assert(/docetaxel/.test(head({size:'2',mLung:true,...H},'jbcs')));n++; assert(/Atezolizumab/.test(head({size:'2',mLung:true,...TN,pdl1:'pos'},'jbcs')));n++;
assert(list({size:'2',mBone:true,...LA},'jbcs').some(x=>/BQ8/.test(x)));n++; assert(!list({size:'2',mLung:true,...LA},'jbcs').some(x=>/BQ8/.test(x)));n++;
eq(head({tis:true},'esmo'),'乳房保留手術加全乳放療，或乳房切除'); eq(head({size:'2'},'esmo'),'先確認 ER、PgR、HER2');
// 全組合
let combos=0;
for(const size of ['','0.05','0.4','0.8','1.5','3','6']) for(const tis of [false,true]) for(const t4a of [false,true]) for(const t4b of [false,true]) for(const t4d of [false,true]) for(const node of Object.keys(M.NODE))
 for(const mBone of [false,true]) for(const mBrain of [false,true]) for(const hr of ['unk','pos','low','neg']) for(const her2 of ['unk','pos','low','neg']) for(const lum of ['A','B']) for(const meno of ['pre','post']) for(const brca of ['unk','yes','no']) for(const pdl1 of ['unk','pos','neg']){
  const r=S({size,tis,t4a,t4b,t4d,node,mBone,mBrain,hr,her2,lum,meno,brca,pdl1}); combos++;
  assert(/^(—|0|IA|IB|IIA|IIB|IIIA|IIIB|IIIC|IV)$/.test(r.st.stage));
  if(r.st.stage!=='—') assert(r.gl.length===2 && r.gl.every(g=>g.head&&g.list.length&&g.src&&g.basis), JSON.stringify(r.s));
  const e=M.enSummary(r.s,r.st); assert(/^[\x20-\x7e]+$/.test(e)&&e.endsWith('.'),e);
  if(mBone||mBrain) assert(r.st.stage==='IV'); else if(/^n3/.test(node)&&r.st.T!=='TX') assert(r.st.stage==='IIIC');
 }
  assert.ok(n>20, '斷言數 '+n);
});
