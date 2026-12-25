/* 攝護腺癌、腎細胞癌、泌尿上皮癌（各有分期版與治療版，共用同一套邏輯）：隨機輸入掃描與情境檢核 */
const test = require('node:test'), assert = require('node:assert');
const load = require('./load.js');
function sweep(APP){
  const optsOf=f=> f.t==='num' ? (f.vals||['','0.5','5','15','25','60']) : f.o.map(o=>o[0]);

function blank(fields, extra){ const b=Object.assign({},extra); fields.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>b[a[0]]=false); else if(f.k&&f.t!=='hint') b[f.k]= f.t==='num'?'':f.o[0][0]; }); return b; }
let n=0; const bad=x=>/undefined|NaN|\[object|null/.test(x);
function rnd(a){ return a[Math.floor(Math.random()*a.length)]; }
// 分期版
{ const P=APP.stage, F=P.fields, B=blank(F,{});
  const one=s=>{ const st=P.staging(s), d=P.dir(s,st), en=P.en(s,st), wk=P.workup(s,st), tl=P.tiles(s,st,d), tb=P.tables(s,st), cs=P.cards?P.cards(s,st):[];
    const all=JSON.stringify([st.title,st.sub,st.big,st.rows,d,en,wk,tl,cs])+tb; assert.ok(!bad(all), all.slice(0,400)+JSON.stringify(s)); assert.ok(/^[\x20-\x7e]+\.$/.test(en), en);
    tl.forEach(t=>assert.ok([...String(t[1])].reduce((w,c)=>w+(c.charCodeAt(0)<128?0.55:1),0)<=7.6, 'tile '+t[1]+JSON.stringify(s))); assert.ok(d.short&&d.long); n++; };
  for(let i=0;i<8000;i++){ const s=Object.assign({},B); F.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>s[a[0]]=Math.random()<0.3); else if(f.k&&f.t!=='hint') s[f.k]=rnd(optsOf(f)); }); one(s); }
  one(Object.assign({},B)); one(Object.assign({},B,P.demo)); }
// 治療版
{ const P=APP.tx, F=P.fields;
  for(const scn of Object.keys(P.SCN)){ const B=blank(F,{scn});
    const one=s=>{ const r=P.pathway(s); if(r.need){ assert.ok(typeof r.need==='string'&&r.need.length>4); n++; return; }
      assert.ok(r.cards.length>=1 && r.head.length>6 && r.short && r.short!=='—' && r.stage, scn+JSON.stringify(s));
      const all=JSON.stringify([r.head,r.short,r.stage,r.big,r.alerts,r.cards.map(c=>[c.name,c.year,c.head,c.basis,c.list,c.notes,c.src])]); assert.ok(!bad(all), all.slice(0,400));
      r.cards.forEach(c=>{ assert.ok(c.head&&c.basis&&c.list.length&&c.src&&c.name&&c.year, scn+c.id); c.list.concat(c.notes).forEach(x=>assert.ok(typeof x==='string'&&x.length>3)); });
      assert.ok([...r.short].reduce((w,c)=>w+(c.charCodeAt(0)<128?0.55:1),0)<=15, r.short); n++; };
    for(let i=0;i<4000;i++){ const s=Object.assign({},B); F.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>s[a[0]]=Math.random()<0.4); else if(f.k&&f.t!=='hint') s[f.k]=rnd(optsOf(f)); }); one(s); }
    one(B); one(Object.assign({},B,P.demo,{scn})); } }
return n;
}
for (const [dir, name] of [['pca','APP_PCA'],['rcc','APP_RCC'],['uc','APP_UC']]) {
  test(dir + '：分期版與治療版頁面的邏輯一致，隨機輸入掃描', () => {
    const A = load(dir + '/index.html')[name], B = load(dir + '-tx/index.html')[name];
    assert.strictEqual(JSON.stringify(A.tx.fields.map(f=>f.k||f.id)), JSON.stringify(B.tx.fields.map(f=>f.k||f.id)));
    assert.ok(sweep(A) > 1000); assert.ok(sweep(B) > 1000);
  });
}
test('pca-tx：mCRPC 不適合化療、放射核種治療的條件', () => {
  const A = load('pca-tx/index.html').APP_PCA.tx;
  const B={}; A.fields.forEach(f=>{ if(f.t==='chks') f.items.forEach(a=>B[a[0]]=false); else if(f.k&&f.t!=='hint') B[f.k]=f.t==='num'?'':f.o[0][0]; });
  const p=o=>A.pathway(Object.assign({},B,{scn:'mcrpc'},o)), eq=(a,b)=>assert.strictEqual(a,b), ok=c=>assert.ok(c);
  const lu=o=>p(o).rows[0][1], ra=o=>p(o).rows[1][1];
  eq(p({}).rows[0][0],'177Lu-PSMA'); ok(/缺：PSMA PET 陽性、用過一種 ARPI、用過一種 taxane/.test(lu({})));
  ok(/缺：PSMA PET 陽性、用過一種 ARPI。/.test(lu({doc:'yes',unfit:true}))); ok(/缺：用過一種 ARPI。/.test(lu({doc:'yes',unfit:true,psma:true})));
  ok(/缺：PSMA PET 陽性。/.test(lu({doc:'yes',arpi:'yes'}))); ok(/^符合/.test(lu({doc:'yes',arpi:'yes',psma:true}))); ok(/缺：用過一種 taxane/.test(lu({arpi:'yes',psma:true})));
  ok(/^符合/.test(lu({doc:'yes',arpi:'yes',psma:true,visc:true})));
  ok(/^不適用：骨轉移沒有症狀/.test(ra({}))); ok(/^不適用：有內臟轉移/.test(ra({visc:true}))); ok(/^不適用：有內臟轉移/.test(ra({visc:true,bonesx:true,doc:'yes'})));
  ok(/^符合.*用過 taxane/.test(ra({bonesx:true,doc:'yes'}))); ok(/^符合.*不適合化療/.test(ra({bonesx:true,unfit:true}))); ok(/^ESMO 的條件符合/.test(ra({bonesx:true})));
  eq(p({doc:'yes',unfit:true}).short,'ARPI'); ok(/排在這一步之後/.test(p({doc:'yes',unfit:true}).head));
  eq(p({doc:'yes',unfit:true,bonesx:true}).short,'ARPI 或 Radium-223'); eq(p({doc:'yes',unfit:true,bonesx:true,visc:true}).short,'ARPI');
  eq(p({doc:'yes',arpi:'yes',unfit:true,bonesx:true}).short,'Radium-223'); ok(/Cabazitaxel 是化療/.test(p({doc:'yes',arpi:'yes',unfit:true,bonesx:true}).head));
  eq(p({doc:'yes',arpi:'yes',unfit:true,bonesx:true,psma:true}).short,'Radium-223 或 Lu-PSMA'); eq(p({doc:'yes',arpi:'yes',unfit:true,bonesx:true,visc:true,psma:true}).short,'Lu-PSMA');
  eq(p({doc:'yes',arpi:'yes',unfit:true,psma:true,hrr:'brca'}).short,'Olaparib 或 Lu-PSMA'); eq(p({doc:'yes',arpi:'yes',unfit:true}).short,'先補檢查');
  eq(p({doc:'no',arpi:'yes',unfit:true,psma:true}).short,'先補檢查'); ok(p({doc:'no',arpi:'yes',unfit:true,psma:true}).alerts.some(x=>/沒用過 taxane/.test(x)));
  eq(p({doc:'yes',arpi:'yes'}).short,'Cabazitaxel 或 Lu-PSMA'); eq(p({doc:'yes'}).short,'ARPI 或 docetaxel'); eq(p({arpi:'yes'}).short,'Docetaxel');
  ok(p({doc:'yes',unfit:true}).alerts.some(x=>/骨髓/.test(x))); ok(p({visc:true}).alerts.some(x=>/沒有排除內臟轉移/.test(x))); ok(p({}).alerts.some(x=>/不需要止痛放療/.test(x)));
  ok(A.folds[0][0]==='放射治療與放射核種治療');
});
