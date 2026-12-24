/* 由 pancreas 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('pancreas/index.html');

test('pancreas：邏輯斷言與輸入組合掃描', () => {
  const B={loc:'head',size:'',sma:'none',ca:'none',cha:'none',ao:false,pv:'none',t4rule:'any',node:'n0',lnp:false,msus:false,ca199:'',ps:'01',bili:false,brca:false,msi:false,ntrk:false,rb:'',rn:'',rc:'',rnt:'none',rnew:false,uln:'37',cp:'',cc:''};
  M.METS.forEach(a=>B[a[0]]=false);
  const S=o=>Object.assign({},B,o);
  let n=0; const eq=(a,b,m)=>{ n++; assert.strictEqual(a,b,m); };
  // T by size
  [[0.5,'T1a','IA'],[0.6,'T1b','IA'],[0.99,'T1b','IA'],[1,'T1c','IA'],[2,'T1c','IA'],[2.1,'T2','IB'],[4,'T2','IB'],[4.1,'T3','IIA']].forEach(([z,T,st])=>{ const r=M.staging(S({size:String(z)})); eq(r.T,T,'size '+z); eq(r.stage,st); });
  eq(M.staging(S({})).T,'TX'); eq(M.staging(S({})).stage,'—');
  eq(M.staging(S({size:'3',node:'n1'})).stage,'IIB'); eq(M.staging(S({size:'3',node:'n2'})).stage,'III');
  eq(M.staging(S({node:'n1'})).stage,'IIB'); eq(M.staging(S({size:'1',mLiver:true})).stage,'IV');
  // T4 rule
  eq(M.staging(S({size:'3',sma:'lt'})).T,'T4'); eq(M.staging(S({size:'3',sma:'lt'})).stage,'III');
  eq(M.staging(S({size:'3',sma:'lt',t4rule:'ge'})).T,'T2'); eq(M.staging(S({size:'3',sma:'ge',t4rule:'ge'})).T,'T4');
  eq(M.staging(S({size:'3',cha:'c',t4rule:'ge'})).T,'T2'); eq(M.staging(S({size:'3',cha:'ext',t4rule:'ge'})).T,'T4');
  eq(M.staging(S({size:'3',pv:'beyond'})).T,'T2'); eq(M.staging(S({size:'3',ao:true})).T,'T2');
  // resectability
  const R=o=>M.resect(S(o));
  eq(R({}).label,'R'); eq(R({pv:'lt'}).label,'R'); eq(R({pv:'uni'}).label,'R');
  eq(R({pv:'ge'}).label,'BR-PV'); eq(R({pv:'bi'}).label,'BR-PV'); eq(R({pv:'beyond'}).label,'UR-LA');
  eq(R({sma:'lt'}).label,'BR-A'); eq(R({ca:'lt'}).label,'BR-A'); eq(R({cha:'c'}).label,'BR-A'); eq(R({sma:'lt',pv:'ge'}).label,'BR-A');
  eq(R({sma:'ge'}).label,'UR-LA'); eq(R({ca:'ge'}).label,'UR-LA'); eq(R({cha:'ext'}).label,'UR-LA'); eq(R({ao:true}).label,'UR-LA');
  eq(R({sma:'ltd'}).label,'UR-LA'); assert.ok(R({sma:'ltd'}).notes.length===1);
  eq(R({mLung:true,sma:'ge'}).label,'UR-M'); eq(R({mNode:true}).cls,'UR-M');
  eq(R({ca199:'500'}).label,'R'); eq(R({ca199:'501'}).label,'BR type B'); eq(R({lnp:true,node:'n1'}).label,'BR type B');
  eq(R({ps:'2'}).label,'BR type C'); eq(R({ps:'34',ca199:'900'}).label,'BR type BC');
  eq(R({pv:'ge',ca199:'900'}).label,'BR-PV type AB'); eq(R({sma:'lt',ps:'2',lnp:true}).label,'BR-A type ABC');
  eq(R({sma:'ge',ca199:'900'}).label,'UR-LA'); eq(R({pv:'ge',ca199:'900'}).cls,'BR');
  eq(R({msus:true}).label,'BR type B'); eq(R({msus:true,mLiver:true}).label,'UR-M'); eq(R({msus:true,sma:'lt'}).label,'BR-A type AB');
  assert.ok(R({pv:'lt'}).notes.some(x=>/JPS/.test(x))); assert.ok(!R({pv:'uni'}).notes.length);
  assert.ok(R({ca:'ge'}).notes.some(x=>/DP-CAR/.test(x))); assert.ok(!R({ca:'ge',ao:true}).notes.some(x=>/DP-CAR/.test(x))); assert.ok(!R({ca:'ge',sma:'ge'}).notes.some(x=>/DP-CAR/.test(x)));
  assert.ok(R({ps:'34'}).notes.some(x=>/PS 3–4/.test(x))); assert.ok(R({ps:'2'}).notes.some(x=>/prehabilitation/.test(x)));
  // guidelines: all combos produce 4 well-formed cards
  let combos=0;
  for(const sma of ['none','lt','ltd','ge']) for(const pv of ['none','lt','ge','beyond']) for(const cha of ['none','c','ext']) for(const m of [false,true])
   for(const ps of ['01','2','34']) for(const ca199 of ['','900']) for(const fl of [{},{bili:true},{brca:true,msi:true,ntrk:true},{loc:'tail',t4rule:'ge'},{msus:true}]){
    const s=S(Object.assign({size:'3',sma,pv,cha,mLiver:m,ps,ca199},fl)), st=M.staging(s), rs=M.resect(s), gl=M.guidelines(s,st,rs);
    assert.strictEqual(gl.map(g=>g.id).join(','),'esmo,asco,jps,tps');
    for(const g of gl){ assert.ok(g.head&&g.basis&&g.list.length&&g.src, g.id+JSON.stringify(s)); assert.ok(!JSON.stringify(g).includes('undefined'), g.id); }
    const en=M.enSummary(s,st,rs); assert.ok(/^[\x20-\x7e]+$/.test(en), en); assert.ok(!en.includes('undefined')); assert.ok(en.split('. ').length===1, en);
    combos++; }
  const G=o=>{ const s=S(o), st=M.staging(s), rs=M.resect(s); return Object.fromEntries(M.guidelines(s,st,rs).map(g=>[g.id,g])); };
  let g=G({size:'2'}); assert.ok(/直接手術/.test(g.esmo.head)); assert.ok(/直接手術/.test(g.asco.head)); assert.ok(/gemcitabine ＋ S-1/.test(g.jps.head)); assert.ok(/手術 ＋ 術後輔助化療/.test(g.tps.head));
  g=G({size:'2',pv:'lt'}); assert.ok(/直接手術/.test(g.esmo.head)); assert.ok(/術前治療/.test(g.asco.head));
  g=G({size:'2',ca199:'900'}); assert.ok(/Induction/.test(g.esmo.head)); assert.ok(/術前治療/.test(g.asco.head)); eq(g.jps.basis,'Resectable（解剖學）'); assert.ok(/高風險/.test(g.tps.head));
  g=G({size:'2',msus:true}); assert.ok(/Induction/.test(g.esmo.head)); assert.ok(g.asco.list.some(x=>/胰臟外病灶/.test(x)&&/本例/.test(x)));
  g=G({size:'3',sma:'lt'}); assert.ok(/Induction/.test(g.esmo.head)); assert.ok(/BR-A/.test(g.jps.basis)); assert.ok(/neoadjuvant/.test(g.tps.head));
  g=G({size:'3',sma:'ge'}); assert.ok(/6 個月/.test(g.esmo.head)); assert.ok(/CRT 或 SBRT/.test(g.asco.head)); assert.ok(/Chemoradiotherapy/.test(g.jps.head)); assert.ok(/Induction/.test(g.tps.head));
  g=G({mLiver:true}); assert.ok(/NALIRIFOX/.test(g.esmo.head)); assert.ok(/FOLFIRINOX/.test(g.asco.head)); assert.ok(/FOLFIRINOX/.test(g.jps.head)); assert.ok(/合併化療/.test(g.tps.head));
  g=G({mLiver:true,ps:'2'}); assert.ok(/KPS/.test(g.esmo.head)); assert.ok(/Gemcitabine 單藥/.test(g.asco.head)); assert.ok(/S-1/.test(g.jps.head)); assert.ok(/單藥/.test(g.tps.head));
  g=G({mLiver:true}); eq(g.jps.year,'2025'); assert.ok(g.jps.list.some(x=>/NALIRIFOX/.test(x))&&g.jps.notes.some(x=>/selpercatinib/.test(x))); g=G({size:'3',sma:'lt'}); assert.ok(g.jps.list.some(x=>/SMA 切除不建議/.test(x))); g=G({size:'2'}); assert.ok(g.jps.list.some(x=>/staging laparoscopy/.test(x)));
  g=G({mLiver:true,ps:'34'}); assert.ok(/症狀治療/.test(g.esmo.head)); assert.ok(/支持性/.test(g.asco.head));
  g=G({mLiver:true,brca:true,msi:true,ntrk:true}); assert.ok(g.esmo.list.some(x=>/olaparib/.test(x))&&g.esmo.list.some(x=>/pembrolizumab/.test(x))&&g.esmo.list.some(x=>/repotrectinib/.test(x)));
  assert.ok(g.asco.list.some(x=>/16 週/.test(x))); assert.ok(g.jps.list.some(x=>/pembrolizumab/.test(x)));
  g=G({size:'2'}); assert.ok(g.asco.list.some(x=>/Recommendation 2\.1/.test(x))&&g.asco.list.some(x=>/Recommendation 4\.3/.test(x))); g=G({size:'2',pv:'lt'}); assert.ok(g.asco.list.some(x=>/Recommendation 3\.3/.test(x))&&g.asco.list.some(x=>/本例符合/.test(x)));
  // response
  eq(M.recist(S({rb:'60',rc:'40'})).overall,'PR'); eq(M.recist(S({rb:'60',rc:'60',rn:'40'})).overall,'PD'); eq(M.recist(S({rb:'60',rc:'0',rnt:'non'})).overall,'PR'); eq(M.recist(S({rb:'60',rc:'50',rnew:true})).overall,'PD');
  let c=M.ca199change(S({cp:'800',cc:'30'})); eq(c.normal,true); eq(Math.round(c.change),-96); eq(M.ca199change(S({cp:'',cc:'30'})),null);
  // samples
  for(const o of [{size:'3.2',sma:'lt',pv:'ge'},{loc:'tail',size:'2.5'},{loc:'body',size:'4.5',ca:'ge',node:'n1'},{size:'2',ca199:'900',ps:'2'},{size:'3',pv:'bi',lnp:true,node:'n1'},{loc:'body',mLiver:true,mPeri:true,sma:'ge'},{pv:'uni'},{size:'2.4',msus:true}]){ const s=S(o), st=M.staging(s), rs=M.resect(s); console.log(st.stage, st.T,st.N,st.M,'|',rs.label,'\n  '+M.enSummary(s,st,rs)); }
  assert.ok(n > 50, '斷言數量不足：' + n);
});
