/* 糖尿病、高血脂、高血壓：指引分級與健保給付檢核的規則測試，加上隨機輸入掃描 */
const test = require('node:test'), assert = require('node:assert');
const load = require('./load.js');
const norm = x => (x && typeof x === 'object') ? JSON.parse(JSON.stringify(x)) : x;
let n = 0; const eq = (a,b,m) => { assert.deepStrictEqual(norm(a), norm(b), m); n++; }, ok = (c,m) => { assert.ok(c,m); n++; };
const blank=A=>{ const b={}; A.fields.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>b[a[0]]=false); else if(f.k) b[f.k]= f.t==='num'?'':f.o[0][0]; }); return b; };

test('lipid：高血脂的規則檢核', () => {
{ const M=load('lipid/index.html'), A=M.APP_LIPID, B=blank(A), S=o=>Object.assign({},B,o), lv=o=>M.lipidRisk(S(o)).lv, nh=(o,id)=>A.calc(S(o)).nhi.find(x=>x.id===id).st;
  // 表一風險分級
  eq(lv({mi1y:true}),'ex'); eq(lv({mi2:true}),'ex'); eq(lv({mvd:true}),'ex'); eq(lv({acs:true,dm:true}),'ex'); eq(lv({acs:true}),'vh');
  eq(lv({cad:true,pad:true}),'ex'); eq(lv({cad:true,carotid:true}),'ex'); eq(lv({pad:true,carotid:true}),'ex'); eq(lv({revasc:true,pad:true}),'ex');
  eq(lv({pad:true}),'vh'); eq(lv({carotid:true}),'vh'); eq(lv({stroke:true}),'vh'); eq(lv({plaque:true}),'vh'); eq(lv({revasc:true}),'vh'); eq(lv({cad:true}),'vh');
  eq(lv({stroke:true,dm:true}),'vh'); eq(lv({stroke:true,pad:true}),'vh');
  eq(lv({dm:true}),'hi'); eq(lv({ckd:true}),'hi'); eq(lv({cac:true}),'hi'); eq(lv({ldl:'190'}),'hi'); eq(lv({ldl:'189'}),'z');
  eq(lv({htn:true,smoke:true}),'mo'); eq(lv({htn:true}),'lo'); eq(lv({}),'z');
  eq(lv({sex:'m',age:'45'}),'lo'); eq(lv({sex:'m',age:'44'}),'z'); eq(lv({sex:'f',age:'54'}),'z'); eq(lv({sex:'f',age:'55'}),'lo');
  eq(lv({sex:'m',hdl:'39'}),'lo'); eq(lv({sex:'m',hdl:'40'}),'z'); eq(lv({sex:'f',hdl:'49'}),'lo'); eq(lv({sex:'f',hdl:'50'}),'z');
  eq(lv({sex:'m',age:'50',hdl:'35'}),'mo'); eq(lv({mets:true,fhx:true}),'mo');
  // 起始值與目標
  const T={ex:[55,55,85],vh:[70,70,100],hi:[100,100,130],mo:[115,115,145],lo:[130,130,160],z:[160,160,null]};
  Object.keys(T).forEach(k=>eq([M.L_LV[k].start,M.L_LV[k].goal,M.L_LV[k].nh],T[k]));
  // 表一 statin
  eq(nh({mi1y:true,ldl:'55'},'t1'),'ok'); eq(nh({mi1y:true,ldl:'54'},'t1'),'no'); eq(nh({acs:true,ldl:'70'},'t1'),'ok'); eq(nh({acs:true,ldl:'69'},'t1'),'no');
  eq(nh({dm:true,ldl:'100'},'t1'),'ok'); eq(nh({dm:true,ldl:'99'},'t1'),'no');
  eq(nh({htn:true,smoke:true,ldl:'115'},'t1'),'chk'); eq(nh({htn:true,smoke:true,ldl:'115',life:true},'t1'),'ok'); eq(nh({htn:true,smoke:true,ldl:'114',life:true},'t1'),'no');
  eq(nh({htn:true,ldl:'130',life:true},'t1'),'ok'); eq(nh({htn:true,ldl:'129',life:true},'t1'),'no'); eq(nh({ldl:'160',life:true},'t1'),'ok'); eq(nh({ldl:'159',life:true},'t1'),'no');
  eq(nh({dm:true},'t1'),'chk');
  // ezetimibe
  eq(nh({dm:true,ldl:'120',tx:'intol'},'ez'),'ok'); eq(nh({dm:true,ldl:'120',tx:'none'},'ez'),'no');
  eq(nh({dm:true,ldl:'120',tx:'mod',dur:'lt6'},'ez'),'no'); eq(nh({dm:true,ldl:'120',tx:'mod',dur:'w6'},'ez'),'ok'); eq(nh({dm:true,ldl:'120',tx:'hi',dur:'m3'},'ez'),'ok');
  eq(nh({dm:true,ldl:'90',tx:'hi',dur:'m3'},'ez'),'no'); eq(nh({dm:true,ldl:'120',tx:'intol'},'ezc'),'no'); eq(nh({dm:true,ldl:'120',tx:'mod',dur:'w6'},'ezc'),'ok'); eq(nh({dm:true,ldl:'120',tx:'mod',dur:'lt6'},'ezc'),'no');
  // PCSK9
  const P={acs:true,mace:true,tx:'hi',dur:'m3',eze:'m3',ldl:'101'};
  eq(nh(P,'pcsk9'),'ok'); eq(nh(Object.assign({},P,{ldl:'100'}),'pcsk9'),'no'); eq(nh(Object.assign({},P,{mace:false}),'pcsk9'),'no'); eq(nh(Object.assign({},P,{eze:'lt3'}),'pcsk9'),'no');
  eq(nh(Object.assign({},P,{dur:'w6'}),'pcsk9'),'no'); eq(nh(Object.assign({},P,{tx:'mod'}),'pcsk9'),'no'); eq(nh(Object.assign({},P,{tx:'intol',dur:'lt6'}),'pcsk9'),'ok'); eq(nh(Object.assign({},P,{tx:'intol',eze:'no'}),'pcsk9'),'no'); eq(nh(Object.assign({},P,{ldl:''}),'pcsk9'),'no');
  // TG
  eq(nh({dm:true,tg:'200',tc:'210',hdl:'41'},'tg'),'ok'); eq(nh({dm:true,tg:'199',tc:'210',hdl:'35'},'tg'),'no'); eq(nh({dm:true,tg:'300',tc:'200',hdl:'45'},'tg'),'no'); eq(nh({dm:true,tg:'300',tc:'200',hdl:'39'},'tg'),'ok');
  eq(nh({tg:'300',tc:'200',hdl:'39'},'tg'),'chk'); eq(nh({tg:'300',tc:'200',hdl:'39',life:true},'tg'),'ok'); eq(nh({tg:'500',tc:'200',hdl:'60'},'tg'),'ok'); eq(nh({tg:'499',tc:'200',hdl:'60'},'tg'),'no');
  eq(nh({tg:'300'},'tg'),'chk'); eq(nh({},'tg'),'chk'); eq(nh({stroke:true,tg:'250',tc:'260',hdl:'50'},'tg'),'ok');
  // 表二
  const t2=o=>M.lipidT2(S(o)).start;
  eq(t2({acs:true}),'LDL-C ≥70'); eq(t2({revasc:true}),'LDL-C ≥70'); eq(t2({dm:true}),'TC ≥160 或 LDL-C ≥100'); eq(t2({cad:true}),'TC ≥160 或 LDL-C ≥100'); eq(t2({stroke:true}),'TC ≥160 或 LDL-C ≥100');
  eq(t2({pad:true}),'LDL-C ≥190'); eq(t2({htn:true,smoke:true}),'TC ≥200 或 LDL-C ≥130'); eq(t2({htn:true}),'TC ≥240 或 LDL-C ≥160'); eq(t2({mets:true}),'LDL-C ≥190'); eq(t2({sex:'f',hdl:'45'}),'LDL-C ≥190'); eq(t2({sex:'f',hdl:'39'}),'TC ≥240 或 LDL-C ≥160');
  // 方向
  const d=o=>A.calc(S(o)).dir.short;
  eq(d({}),'先填 LDL-C'); eq(d({dm:true,ldl:'130'}),'開始 statin'); eq(d({htn:true,ldl:'140'}),'先生活型態'); eq(d({htn:true,ldl:'140',life:true}),'中強度 statin'); eq(d({htn:true,ldl:'100'}),'追蹤即可');
  eq(d({dm:true,ldl:'80',tx:'mod'}),'達標，續用'); eq(d({dm:true,ldl:'120',tx:'mod'}),'加強 statin'); eq(d({dm:true,ldl:'120',tx:'hi'}),'加 ezetimibe'); eq(d({dm:true,ldl:'120',tx:'hi',eze:'lt3'}),'複查血脂'); eq(d(P),'申請 PCSK9'); eq(d(Object.assign({},P,{mace:false})),'調整組合');
  ok(A.calc(S({cad:true})).dir.alerts.some(x=>/只勾了/.test(x))); ok(A.calc(S({ldl:'200'})).dir.alerts.some(x=>/FH/.test(x))); ok(A.calc(S({dm:true})).gl.some(g=>g.id==='dm24')); ok(!A.calc(S({})).gl.some(g=>g.id==='dm24'));
  eq(A.calc(S(A.demo)).main.big,'極高風險');
}
});

test('htn：高血壓的規則檢核', () => {
{ const M=load('htn/index.html'), A=M.APP_HTN, B=blank(A), S=o=>Object.assign({},B,o), c=o=>A.calc(S(o));
  const g=(a,b)=>M.htnGrade(a,b).g;
  eq(g(119,79),'nl'); eq(g(120,79),'el'); eq(g(129,79),'el'); eq(g(119,80),'g1'); eq(g(130,70),'g1'); eq(g(139,89),'g1'); eq(g(140,70),'g2'); eq(g(120,90),'g2'); eq(M.htnGrade(null,80),null);
  eq(c({sbp:'135',dbp:'85'}).thr,[140,90]); eq(c({sbp:'135',dbp:'85'}).dir.short,'先生活型態'); eq(c({sbp:'135',dbp:'85',dm:true}).thr,[140,90]);
  ['cad','stroke','pad','ckd','hmod','rf3','hf'].forEach(k=>{ const r=c({sbp:'135',dbp:'85',[k]:true}); eq(r.thr,[130,80],k); eq(r.dir.short,'開始藥物',k); });
  eq(c({sbp:'135',dbp:'85',age:'65'}).thr,[130,80]); eq(c({sbp:'135',dbp:'85',age:'64'}).thr,[140,90]);
  eq(c({sbp:'142',dbp:'85'}).dir.short,'開始藥物'); eq(c({sbp:'150',dbp:'85'}).dir.short,'起始合併治療'); eq(c({sbp:'149',dbp:'90'}).dir.short,'起始合併治療'); eq(c({sbp:'149',dbp:'89'}).dir.short,'開始藥物');
  eq(c({sbp:'125',dbp:'75'}).dir.short,'生活型態'); eq(c({sbp:'115',dbp:'75'}).dir.short,'每年追蹤'); eq(c({}).dir.short,'先填血壓');
  eq(c({sbp:'128',dbp:'78',nd:'2'}).dir.short,'達標，續用'); eq(c({sbp:'138',dbp:'78',nd:'2'}).dir.short,'加藥或複方'); eq(c({sbp:'138',dbp:'78',nd:'3'}).dir.short,'排除假性阻抗'); eq(c({sbp:'138',dbp:'78',nd:'3',opt:true}).dir.short,'阻抗性高血壓');
  eq(c({sbp:'138',dbp:'78',nd:'4'}).dir.short,'阻抗性高血壓'); eq(c({sbp:'125',dbp:'75',nd:'4'}).dir.short,'達標，續用'); ok(/阻抗性/.test(c({sbp:'125',dbp:'75',nd:'4'}).dir.long));
  ok(/減量/.test(c({sbp:'108',dbp:'68',nd:'2'}).dir.long)); ok(!/減量/.test(c({sbp:'112',dbp:'68',nd:'2'}).dir.long));
  eq(c({sbp:'138',dbp:'88',preg:true}).tgt,[140,90]); eq(c({sbp:'138',dbp:'88',preg:true,ckd:true}).thr,[140,90]); eq(c({sbp:'145',dbp:'88',preg:true}).dir.short,'開始藥物'); ok(c({preg:true}).dir.alerts.some(x=>/ACEI/.test(x)));
  ok(c({sbp:'152',dbp:'90'}).dir.alerts.some(x=>/醛固酮/.test(x))); ok(!c({sbp:'150',dbp:'90'}).dir.alerts.some(x=>/醛固酮/.test(x))); ok(c({sbp:'135',dbp:'85',age:'28'}).dir.alerts.some(x=>/醛固酮/.test(x)));
  ok(c({age:'70'}).gl.some(x=>x.id==='ths26')); ok(!c({age:'60'}).gl.some(x=>x.id==='ths26')); ok(/≥80/.test(c({age:'82'}).gl.find(x=>x.id==='ths26').head));
  const nh=(o,id)=>{ const x=c(o).nhi.find(x=>x.id===id); return x?x.st:null; };
  eq(nh({},'epl'),'no'); eq(nh({hf:true},'epl'),'chk'); eq(nh({},'meto'),'no'); eq(nh({hf:true},'meto'),'ok'); eq(nh({},'arni'),'no'); eq(nh({},'sglt2'),null); eq(nh({ckd:true},'sglt2'),'chk'); eq(nh({},'first'),'info'); eq(nh({},'ami'),'no');
  eq(c(S(A.demo)).main.big,'第 2 級高血壓'); eq(c(S(A.demo)).dir.short,'起始合併治療');
  ok(c({ckd:true}).cards[0].rows.some(r=>/SBP <130（I, B）/.test(r[1]))); ok(c({stroke:true}).cards[0].rows.some(r=>/IIa, A/.test(r[1])));
}
});

test('dm：糖尿病的規則檢核', () => {
{ const M=load('dm/index.html'), A=M.APP_DM, B=blank(A), S=o=>Object.assign({},B,o), c=o=>A.calc(S(o)), nh=(o,id)=>c(o).nhi.find(x=>x.id===id);
  const dx=o=>M.dmDx(S(o)).k;
  eq(dx({}),'na'); eq(dx({a1c:'6.5'}),'one'); eq(dx({a1c:'6.5',fpg:'126'}),'dm'); eq(dx({a1c:'6.4',fpg:'125'}),'pre'); eq(dx({a1c:'5.6',fpg:'99'}),'nl'); eq(dx({a1c:'5.7'}),'pre'); eq(dx({fpg:'100'}),'pre'); eq(dx({ogtt:'140'}),'pre'); eq(dx({ogtt:'139'}),'nl');
  eq(dx({ogtt:'200'}),'one'); eq(dx({rnd:'200',sym:true}),'dm'); eq(dx({rnd:'200'}),'nl'); eq(dx({rnd:'199',sym:true}),'nl'); eq(dx({fpg:'126',ogtt:'200'}),'dm');
  const tg=o=>M.dmTarget(S(o)).v; eq(tg({}),7.0); eq(tg({hf:'r'}),7.5); eq(tg({hf:'m'}),7.5); eq(tg({young:true}),6.5); eq(tg({frail:true}),8.0); eq(tg({frail:true,hf:'r'}),8.0);
  const st=o=>M.dmStep(S(o)); eq(st({hf:'r',egfr:'40',stroke:true}).n,1); eq(st({egfr:'60'}).first,'SGLT2i'); eq(st({egfr:'61'}).n,0); eq(st({egfr:'19'}).first,'GLP-1 RA'); eq(st({egfr:'20'}).first,'SGLT2i');
  eq(st({stroke:true,ascvd:true}).n,3); eq(st({ascvd:true}).n,4); eq(st({mrf:true}).n,5); eq(st({}).first,'Metformin'); eq(st({egfr:'50',stroke:true}).n,2);
  // 口服三類
  ['sglt2','dpp4','tzd'].forEach(id=>{ eq(nh({met:'max',a1c:'8'},id).st,'ok',id); eq(nh({met:'max'},id).st,'ok',id); eq(nh({met:'sub',a1c:'8'},id).st,'no',id); eq(nh({met:'none',a1c:'8'},id).st,'no',id); eq(nh({met:'ci',a1c:'8'},id).st,'chk',id); eq(nh({met:'max',a1c:'6.8'},id).st,'chk',id); });
  eq(nh({met:'max',a1c:'8',sglt2:true,dpp4:true},'sglt2').st,'chk'); eq(nh({met:'max',a1c:'8',sglt2:true,dpp4:true},'dpp4').st,'chk'); eq(nh({met:'max',a1c:'8',sglt2:true,dpp4:true},'tzd').st,'ok');
  // GLP-1
  const G={met:'max',dpp4:true,m6:true,a1c:'8.6'};
  eq(nh(G,'glp1').st,'ok'); eq(nh(G,'glp1').tag,undefined); eq(nh(Object.assign({},G,{a1c:'8.5'}),'glp1').tag,'限 Ozempic'); eq(nh(Object.assign({},G,{a1c:'8.1'}),'glp1').st,'ok'); eq(nh(Object.assign({},G,{a1c:'8.0'}),'glp1').st,'no');
  eq(nh(Object.assign({},G,{m6:false}),'glp1').st,'no'); eq(nh(Object.assign({},G,{dpp4:false}),'glp1').st,'no'); eq(nh(Object.assign({},G,{dpp4:false,basal:true}),'glp1').st,'ok'); eq(nh(Object.assign({},G,{dpp4:false,sglt2:true}),'glp1').st,'ok');
  eq(nh(Object.assign({},G,{met:'sub'}),'glp1').st,'no'); eq(nh(Object.assign({},G,{met:'sub',su:true}),'glp1').st,'ok'); eq(nh(Object.assign({},G,{met:'ci',su:true}),'glp1').st,'ok');
  eq(nh({met:'max',mace:true,a1c:'7.4'},'glp1').tag,'心血管事件途徑'); eq(nh({met:'max',mace:true,a1c:'6.9'},'glp1').st,'no'); eq(nh({met:'sub',mace:true,a1c:'9'},'glp1').st,'no'); eq(nh({met:'max',mace:true},'glp1').st,'no');
  ok(/原本的要停/.test(nh(G,'glp1').why));
  // Soliqua、SGLT2+DPP4 複方
  eq(nh(Object.assign({},G,{a1c:'8.1'}),'soliqua').st,'ok'); eq(nh(Object.assign({},G,{a1c:'8.0'}),'soliqua').st,'no'); eq(nh(Object.assign({},G,{a1c:'7.6'}),'sd').st,'ok'); eq(nh(Object.assign({},G,{a1c:'7.5'}),'sd').st,'no');
  eq(nh(Object.assign({},G,{dpp4:false,basal:true}),'sd').st,'no'); eq(nh(Object.assign({},G,{met:'sub',su:true}),'sd').st,'no'); eq(nh(Object.assign({},G,{m6:false}),'sd').st,'no');
  // 2.16
  eq(nh({hf:'r'},'s216').st,'chk'); eq(nh({hf:'m'},'s216').st,'chk'); ok(/住院/.test(nh({hf:'m'},'s216').why)); eq(nh({},'s216').st,'no');
  eq(nh({egfr:'25',uacr:'200'},'s216').st,'chk'); eq(nh({egfr:'60',uacr:'5000'},'s216').st,'chk'); eq(nh({egfr:'24',uacr:'300'},'s216').st,'no'); eq(nh({egfr:'61',uacr:'300'},'s216').st,'no'); eq(nh({egfr:'40',uacr:'199'},'s216').st,'no'); eq(nh({egfr:'40',uacr:'5001'},'s216').st,'no');
  // 胰島素
  eq(nh({met:'max',su:true,dpp4:true,a1c:'8'},'ins').tag,'宜考慮'); eq(nh({met:'max',su:true,a1c:'8'},'ins').tag,'說明'); eq(nh({met:'max',su:true,dpp4:true,a1c:'6.5'},'ins').tag,'說明');
  // 方向
  const d=o=>c(o).dir.short;
  eq(d({hf:'r',a1c:'8'}),'SGLT2 抑制劑'); eq(d({egfr:'15',a1c:'8'}),'GLP-1 RA'); eq(d({stroke:true}),'GLP-1 RA'); eq(d({ascvd:true}),'兩類擇一'); eq(d({mrf:true}),'算 10 年風險');
  eq(d({a1c:'8'}),'Metformin'); eq(d({a1c:'8',met:'sub'}),'調 metformin'); eq(d({a1c:'8',met:'max'}),'加 SGLT2i'); eq(d({a1c:'6.5',met:'max'}),'達標，續用'); eq(d(Object.assign({},G,{mrf:false})),'可用 GLP-1 RA'); eq(d({a1c:'8',met:'max',dpp4:true}),'加第三種藥');
  ok(c({hf:'r',a1c:'8'}).dir.alerts.some(x=>/落差/.test(x))); ok(!c({hf:'r',a1c:'8',met:'max'}).dir.alerts.some(x=>/落差/.test(x))); ok(/2\.16/.test(c({hf:'r',a1c:'8'}).dir.long));
  eq(c({mode:'dx',a1c:'6.6',fpg:'130'}).tiles[0][1],'糖尿病'); eq(c({mode:'dx',a1c:'6.6'}).dir.short,'再驗一次'); eq(c(S(A.demo)).S.n,2); eq(c(S(A.demo)).dir.short,'SGLT2 抑制劑');
  eq(c({hf:'r'}).gl.find(x=>x.id==='t20').head.slice(0,3),'心衰竭'); eq(c({egfr:'50'}).gl.find(x=>x.id==='t20').basis,'慢性腎臟病');
}
});

const W=x=>[...String(x)].reduce((w,c)=>w+(c.charCodeAt(0)<128?(c===' '?0.3:0.6):1),0), bad=x=>/undefined|NaN|\[object|null/.test(x), rnd=a=>a[Math.floor(Math.random()*a.length)];
for (const [dir, name] of [['lipid','APP_LIPID'],['htn','APP_HTN'],['dm','APP_DM']]) {
  test(dir + '：隨機輸入掃描（每張卡完整、沒有 undefined、摘要格不超寬）', () => {
    const A=load(dir+'/index.html')[name], F=A.fields, CAP=[4.6,5.9,7.6];
    const B={}; F.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>B[a[0]]=false); else if(f.k) B[f.k]= f.t==='num'?'':f.o[0][0]; });
    const one=s=>{ const r=A.calc(s);
      const all=JSON.stringify([r.main.title,r.main.sub,r.main.big,r.main.rows,r.cards.map(c=>[c.h,c.sub,c.rows]),r.dir,r.tiles,r.gl.map(c=>[c.id,c.name,c.year,c.head,c.basis,c.list,c.notes,c.src]),r.nhi.map(x=>[x.id,x.name,x.sec,x.st,x.why,x.rules])]);
      if(bad(all)) assert.fail(all.match(/.{0,80}(undefined|NaN|\[object|null).{0,80}/)[0]+JSON.stringify(s));
      assert.ok(r.tiles.length===3); r.tiles.forEach((t,i)=>assert.ok(t[0]&&t[1]&&W(t[1])<=CAP[i], 'tile'+i+' '+t[1]));
      assert.ok(r.dir.short&&r.dir.long.length>8);
      r.gl.forEach(c=>{ assert.ok(c.head&&c.basis&&c.list.length&&c.src&&c.name&&c.year, c.id); });
      r.nhi.forEach(x=>assert.ok(['ok','no','chk','info'].includes(x.st)&&x.why.length>5&&x.rules.length&&x.sec&&x.name, x.id)); };
    for(let i=0;i<20000;i++){ const s=Object.assign({},B); F.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>s[a[0]]=Math.random()<0.25); else if(f.k) s[f.k]=rnd(f.t==='num'?f.vals:f.o.map(o=>o[0])); }); one(s); }
    one(Object.assign({},B)); one(Object.assign({},B,A.demo));
  });
}
