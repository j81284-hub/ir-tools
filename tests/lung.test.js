/* 由 lung 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('lung/index.html');

test('lung：邏輯斷言與輸入組合掃描', () => {
const B={lobe:'rul',hist:'nsq',spec:'none',size:'',node:'n0',ext:'none',drv:'unk',pdl1:'unk',ps:'a',op:'res'};
const FE=M.T2F.concat(M.T3F,M.T4F,M.M1A); FE.forEach(a=>B[a[0]]=false);
const S=o=>{const s=Object.assign({},B,o);const st=M.staging(s);return {s,st,gl:M.guidelines(s,st)}};
let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
// T 的大小界線
[['0.5','T1a'],['1','T1a'],['1.1','T1b'],['2','T1b'],['2.1','T1c'],['3','T1c'],['3.1','T2a'],['4','T2a'],['4.1','T2b'],['5','T2b'],['5.1','T3'],['7','T3'],['7.1','T4']].forEach(([z,T])=>eq(S({size:z}).st.T,T,z));
M.T2F.forEach(a=>{eq(S({size:'1',[a[0]]:true}).st.T,'T2a'); eq(S({size:'4.5',[a[0]]:true}).st.T,'T2b');});
M.T3F.forEach(a=>{eq(S({size:'1',[a[0]]:true}).st.T,'T3'); eq(S({size:'8',[a[0]]:true}).st.T,'T4');});
M.T4F.forEach(a=>eq(S({size:'1',[a[0]]:true}).st.T,'T4'));
eq(S({spec:'tis'}).st.stage,'0'); eq(S({spec:'mi'}).st.stage,'IA1'); eq(S({}).st.stage,'—'); eq(S({vpl:true}).st.T,'T2a');
// 第 9 版期別對照表（依 BJR 2025 的表）
const TAB={T1a:'IA1 IIA IIB IIIA IIIB',T1b:'IA2 IIA IIB IIIA IIIB',T1c:'IA3 IIA IIB IIIA IIIB',T2a:'IB IIB IIIA IIIB IIIB',T2b:'IIA IIB IIIA IIIB IIIB',T3:'IIB IIIA IIIA IIIB IIIC',T4:'IIIA IIIA IIIB IIIB IIIC'};
const SZ={T1a:'1',T1b:'2',T1c:'3',T2a:'4',T2b:'5',T3:'6',T4:'8'}, NK=['n0','n1','n2a','n2b','n3'];
Object.keys(TAB).forEach(t=>TAB[t].split(' ').forEach((stg,i)=>{const r=S({size:SZ[t],node:NK[i]}); eq(r.st.T,t); eq(r.st.stage,stg,t+NK[i]);}));
// 第 8 版：N2a 與 N2b 同一格
Object.keys(M.G8).forEach(t=>eq(M.G8[t][2],M.G8[t][3]));
eq(S({size:'2',node:'n1'}).st.stage8,'IIB'); eq(S({size:'2',node:'n2a'}).st.stage8,'IIIA'); eq(S({size:'6',node:'n2a'}).st.stage8,'IIIB'); eq(S({size:'4.5',node:'n2b'}).st.stage8,'IIIA');
// M
eq(S({size:'2',mContra:true}).st.M,'M1a'); eq(S({size:'2',mPl:true}).st.stage,'IVA'); eq(S({size:'2',ext:'single'}).st.M,'M1b'); eq(S({size:'2',ext:'single'}).st.stage,'IVA');
eq(S({size:'2',ext:'multi1'}).st.M,'M1c1'); eq(S({size:'2',ext:'multi1'}).st.stage,'IVB'); eq(S({size:'2',ext:'multi2'}).st.M,'M1c2'); eq(S({size:'2',ext:'multi2',mPl:true}).st.stage,'IVB');
// 指引
const ids=o=>S(o).gl.map(g=>g.id).join(','), head=(o,id)=>S(o).gl.find(g=>g.id===id).head;
eq(ids({size:'2'}),'esmoE'); eq(head({size:'2'},'esmoE'),'手術切除'); eq(ids({size:'2',op:'inop'}),'esmoE,csco'); assert(/SBRT/.test(head({size:'2',op:'inop'},'esmoE')));n++;
assert(/術前或圍手術期/.test(head({size:'4.5',node:'n1'},'esmoE')));n++; assert(/osimertinib 3 年/.test(head({size:'4.5',node:'n1',drv:'egfr'},'esmoE')));n++; assert(/alectinib 2 年/.test(head({size:'4.5',node:'n1',drv:'alk'},'esmoE')));n++;
assert(/durvalumab/.test(head({size:'4.5',node:'n2b',op:'inop'},'esmoE')));n++; assert(/osimertinib 鞏固/.test(head({size:'4.5',node:'n2b',op:'inop',drv:'egfr'},'esmoE')));n++;
eq(head({size:'4.5',node:'n3'},'esmoE'),'先由多專科判定可切除性'); assert(/無法手術/.test(head({size:'4.5',op:'inop'},'esmoE')));n++;
assert(S({size:'3.5',drv:'egfr'}).gl[0].list.some(x=>/IB 期/.test(x)));n++; assert(!S({size:'2',drv:'egfr'}).gl[0].list.some(x=>/IB 期/.test(x)));n++;
eq(ids({size:'2',ext:'single',drv:'egfr'}),'esmoO'); eq(ids({size:'2',ext:'single',drv:'none'}),'esmoN'); eq(ids({size:'2',ext:'single',drv:'unk'}),'esmoN'); eq(ids({size:'2',ext:'single',drv:'kras'}),'esmoO,esmoN'); eq(ids({size:'2',ext:'single',drv:'alk'}),'esmoO,csco'); eq(ids({size:'2',ext:'single',drv:'none',ps:'b'}),'esmoN,csco');
eq(head({size:'2',ext:'multi1',drv:'none',pdl1:'hi'},'esmoN'),'Pembrolizumab 單用'); assert(/anti-PD/.test(head({size:'2',ext:'multi1',drv:'none',pdl1:'lt1'},'esmoN')));n++; assert(/支持療法/.test(head({size:'2',ext:'multi1',drv:'none',ps:'c'},'esmoN')));n++;
assert(S({size:'2',ext:'multi1',drv:'none',pdl1:'mid',hist:'sq'}).gl[0].list.some(x=>/paclitaxel 或 nab-paclitaxel/.test(x)));n++; assert(!S({size:'2',ext:'multi1',drv:'none',pdl1:'mid',hist:'sq'}).gl[0].list.some(x=>/pemetrexed ＋ platinum/.test(x)));n++;
Object.keys(M.DRV).forEach(d=>{const r=S({size:'2',ext:'multi2',drv:d}); assert(r.gl.length>=1 && r.gl.every(g=>g.head&&g.list.length&&g.src&&g.basis),d);n++;});
eq(ids({size:'2',hist:'sclc'}),''); eq(ids({spec:'tis'}),''); eq(ids({}),'');
// 全組合
let combos=0;
for(const size of ['','0.8','2.5','3.5','4.5','6','8']) for(const node of NK) for(const ext of ['none','single','multi1','multi2']) for(const mPl of [false,true]) for(const f of [null,'vpl','t3wall','t3nod','t4med','t4nod'])
 for(const drv of Object.keys(M.DRV)) for(const pdl1 of ['unk','lt1','hi']) for(const ps of ['a','b','c']) for(const op of ['res','inop']) for(const hist of ['nsq','sq']){
  const o={size,node,ext,mPl,drv,pdl1,ps,op,hist}; if(f) o[f]=true; const r=S(o); combos++;
  assert(/^(—|0|IA1|IA2|IA3|IB|IIA|IIB|IIIA|IIIB|IIIC|IVA|IVB)$/.test(r.st.stage));
  if(r.st.stage!=='—') assert(r.gl.length>=1 && r.gl.every(g=>g.head&&g.list.length&&g.src&&g.basis), JSON.stringify(o));
  const e=M.enSummary(r.s,r.st); assert(/^[\x20-\x7e]+$/.test(e)&&e.endsWith('.'),e);
  if(ext!=='none'||mPl) assert(r.st.stage[0]==='I'&&r.st.stage[1]==='V'); 
 }
eq(M.recist({rb:'100',rc:'70',rnt:'none'}).overall,'PR'); eq(M.recist({rb:'100',rn:'50',rc:'60',rnt:'none'}).overall,'PD');
  assert.ok(n>20, '斷言數 '+n);
});
