/* 卵巢腫瘤 CT／MRI 判讀：O-RADS MRI 計分與 CT 偶發附件病灶流程的規則檢查 */
const test = require('node:test'), assert = require('node:assert/strict');
const load = require('./load.js');
test('卵巢腫瘤判讀：O-RADS MRI 計分、CT 偶發附件病灶、英文摘要', () => {
  const M = load('ovary-lesion/index.html'), A = M.APP_ORADS;
  const B = {}; A.fields.forEach(f => { if (f.t === 'chks') f.items.forEach(a => B[a[0]] = false); else if (f.k) B[f.k] = f.d !== undefined ? f.d : (f.t === 'num' ? '' : f.o[0][0]); });
  let n = 0; const eq = (a, b, m) => { assert.equal(JSON.stringify(a), JSON.stringify(b), m); n++; };
const S=o=>M.oradsMri(Object.assign({},B,{mode:'mri'},o)).score, NA=o=>M.oradsMri(Object.assign({},B,{mode:'mri'},o)).na;
// 0 分、非附件、腹膜
eq(S({q:'inc'}),0); eq(S({q:'inc',perit:true,mtype:'solid'}),0); eq(S({origin:'non'}),null); eq(NA({origin:'non'}),'非附件來源');
for(const t of ['phys','uni','multi','lipid','tube','para','solid']) eq(S({perit:true,mtype:t}),5,'perit '+t);
// 1 分
eq(S({mtype:'phys',pk:'norm',meno:'post'}),1); eq(S({mtype:'phys',pk:'cyst',meno:'pre',size:'3'}),1); eq(S({mtype:'phys',pk:'cyst',meno:'pre',size:''}),1);
eq(S({mtype:'phys',pk:'cyst',meno:'pre',size:'3.1'}),null); eq(S({mtype:'phys',pk:'cyst',meno:'post',size:'2'}),null); eq(NA({mtype:'phys',pk:'cyst',meno:'post',size:'2'}),'請改選類型');
// 單房
for(const f of ['simple','endo','other']) eq(S({mtype:'uni',fluid:f,wall:'none'}),2,'uni none '+f);
eq(S({mtype:'uni',fluid:'simple',wall:'smooth'}),2); eq(S({mtype:'uni',fluid:'endo',wall:'smooth'}),2); eq(S({mtype:'uni',fluid:'other',wall:'smooth'}),3);
// 多房、脂肪、卵巢旁
eq(S({mtype:'multi'}),3); eq(S({mtype:'lipid',lsolid:'none'}),2); eq(S({mtype:'lipid',lsolid:'large'}),4); eq(S({mtype:'para'}),2);
// 輸卵管
eq(S({mtype:'tube',tfluid:'simple',twall:'thin'}),2); eq(S({mtype:'tube',tfluid:'nons',twall:'thin'}),3); eq(S({mtype:'tube',tfluid:'simple',twall:'thick'}),3); eq(S({mtype:'tube',tfluid:'nons',twall:'thick'}),null); eq(NA({mtype:'tube',tfluid:'nons',twall:'thick'}),'計分表未列');
// 實質組織
eq(S({mtype:'solid',dark:true,dce:'yes',tic:'high'}),2); eq(S({mtype:'solid',dark:true,dce:'no',nd:'gt'}),2);
eq(S({mtype:'solid',dce:'yes',tic:'low'}),3); eq(S({mtype:'solid',dce:'yes',tic:'int'}),4); eq(S({mtype:'solid',dce:'yes',tic:'high'}),5);
eq(S({mtype:'solid',dce:'no',nd:'le'}),4); eq(S({mtype:'solid',dce:'no',nd:'gt'}),5);
eq(M.oradsMri(Object.assign({},B,{mode:'mri',mtype:'solid',dce:'no',nd:'le'})).warn.length,1);
// 每個分數的依據都對得到條件表
for(const o of [{q:'inc'},{mtype:'phys',pk:'norm'},{mtype:'uni'},{mtype:'multi'},{mtype:'lipid',lsolid:'large'},{mtype:'solid',dce:'yes',tic:'high'},{perit:true}]){ const r=M.oradsMri(Object.assign({},B,{mode:'mri'},o)); assert.ok(M.OR_CRIT[r.crit[0]][r.crit[1]]); eq(r.crit[0],r.score); }
eq(M.OR_PPV,{2:'<0.5%',3:'約 5%',4:'約 50%',5:'約 90%'});
// CT：ACR 2020
const C=o=>M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'simple',assess:'adq'},o)).act;
for(const k of ['xsym','xprior','xstable','xgen','xmen']) eq(C({[k]:true,size:'6'}),'na',k);
eq(C({size:'1'}),'na'); eq(C({size:'0.8'}),'na'); eq(C({size:''}),'need');
// 停經前
for(const a of ['lim','adq','mr']){ eq(C({meno:'pre',size:'3',assess:a}),'none'); eq(C({meno:'pre',size:'5',assess:a}),'none'); eq(C({meno:'pre',size:'10',assess:a}),'char'); eq(C({meno:'pre',size:'12',assess:a}),'char'); }
eq(C({meno:'pre',size:'5.1',assess:'lim'}),'char'); eq(C({meno:'pre',size:'5.1',assess:'adq'}),'fu612'); eq(C({meno:'pre',size:'5.1',assess:'mr'}),'none'); eq(C({meno:'pre',size:'7',assess:'mr'}),'none'); eq(C({meno:'pre',size:'7.1',assess:'mr'}),'fu612'); eq(C({meno:'pre',size:'9.9',assess:'adq'}),'fu612');
// 停經後
for(const a of ['lim','adq','mr']){ eq(C({meno:'post',size:'1.1',assess:a}),'none'); eq(C({meno:'post',size:'3',assess:a}),'none'); eq(C({meno:'post',size:'10',assess:a}),'char'); }
eq(C({meno:'post',size:'3.1',assess:'lim'}),'char'); eq(C({meno:'post',size:'3.1',assess:'adq'}),'fu612'); eq(C({meno:'post',size:'3.1',assess:'mr'}),'none'); eq(C({meno:'post',size:'5',assess:'mr'}),'none'); eq(C({meno:'post',size:'5.1',assess:'mr'}),'fu612');
eq(M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'simple',assess:'mr',meno:'pre',size:'6'})).thr,7); eq(M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'simple',assess:'adq',meno:'post',size:'2'})).thr,3);
// 特定診斷
const D=o=>M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'char'},o)).act;
eq(D({cdx:'hem',meno:'pre',size:'5'}),'none'); eq(D({cdx:'hem',meno:'pre',size:'5.1'}),'fu23'); eq(D({cdx:'hem',meno:'pre',size:''}),'need'); eq(D({cdx:'hem',meno:'post',size:'2'}),'char'); eq(D({cdx:'hem',meno:'post',size:''}),'char');
for(const k of ['endo','derm']) for(const m of ['pre','post']) eq(D({cdx:k,meno:m,size:'4'}),'gyn');
for(const k of ['para','pic','hydro','fib','myoma']) for(const m of ['pre','post']) eq(D({cdx:k,meno:m,size:'4'}),'clin');
eq(M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'unc',size:'4'})).act,'char'); eq(M.ifcCt(Object.assign({},B,{mode:'ct',ctype:'mal',size:'4'})).act,'char');
// 指引卡與下一步
const K=o=>A.calc(Object.assign({},B,o));
eq(K({mode:'mri',mtype:'solid',dce:'yes',tic:'high'}).gl.map(g=>g.id),['orads','esur','cons','esmo']); eq(K({mode:'mri',mtype:'uni'}).gl.map(g=>g.id),['orads','esur','cons']);
eq(K({mode:'ct',ctype:'mal',size:'5'}).gl.map(g=>g.id),['ifc','esur','cons','esmo']); eq(K({mode:'ct',ctype:'simple',size:'2'}).gl.map(g=>g.id),['ifc','cons']);
eq(K({mode:'mri',mtype:'solid',dce:'yes',tic:'high'}).sus,true); eq(K({mode:'mri',mtype:'multi'}).sus,false); eq(K({mode:'ct',ctype:'mal',xsym:true}).sus,false);
eq(K({mode:'mri',mtype:'solid',dce:'yes',tic:'int',side:'b'}).dir.alerts.length,2); eq(K({mode:'mri',mtype:'uni',size:'12'}).dir.alerts.length,1);
for(const sc of [[{q:'inc'},'補做檢查'],[{mtype:'phys',pk:'norm'},'不需處理'],[{mtype:'uni'},'婦科門診'],[{mtype:'multi'},'婦科評估'],[{mtype:'lipid',lsolid:'large'},'轉婦癌科'],[{perit:true},'轉婦癌科'],[{origin:'non'},'另行評估']]) eq(K(Object.assign({mode:'mri'},sc[0])).tiles[2][1],sc[1]);
// 英文摘要
eq(K(Object.assign({},A.demo)).en,'Left adnexal lesion, 6.5 cm: enhancing solid tissue with an intermediate-risk time-intensity curve. O-RADS MRI 4 (intermediate risk).');
eq(K({mode:'mri',mtype:'phys',pk:'norm'}).en,'Normal ovaries; O-RADS MRI 1.');
eq(K({mode:'mri',perit:true,side:'b',size:'8'}).en,'Bilateral adnexal lesion, 8 cm with peritoneal, mesenteric or omental nodularity or irregular thickening; O-RADS MRI 5 (high risk).');
eq(K({mode:'ct',ctype:'simple',meno:'pre',size:'4',side:'r'}).en,'Incidentally detected 4 cm simple-appearing right adnexal cyst in a premenopausal woman. No further imaging is necessary.');
eq(K({mode:'ct',ctype:'char',cdx:'hem',meno:'pre',size:'6',side:'l'}).en,'Incidentally detected 6 cm left adnexal lesion with features of hemorrhagic cyst in a premenopausal woman. Follow-up pelvic ultrasound in 2–3 months is recommended.');
  assert.ok(n > 100);
  assert.match(A.foot.join(''), /本工具不是 ACR 的產品/);
});
