/* 由 nhi 工具的開發測試轉來：直接呼叫頁面裡 <script id="logic"> 的純函式 */
const test = require('node:test'), assert = require('node:assert');
const M = require('./load.js')('nhi/index.html');

test('nhi：邏輯斷言與輸入組合掃描', () => {
  const B={cp:'A',ps:'01',bclc:'',size:'',n:'',bili:'',alb:'',inr:'',asc:'1',he:'1',ehs:false,mvi:'none',afp:false,tace:'no',fl:'none',flst:'on',sl:'none',tx:false,imm:false,ugib:false,deb:'0',cur:false,hbv:false};
  const R=o=>{const s=Object.assign({},B,o),l=M.items(s);return {l,by:Object.fromEntries(l.map(g=>[g.id,g])),p:M.pathway(s,l)}};
  let n=0; const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
  // first line
  let r=R({}); M.FIRST.forEach(d=>eq(r.by[d].st,'bad')); eq(M.FIRST.length,5);
  r=R({ehs:true}); M.FIRST.forEach(d=>eq(r.by[d].st,'ok'));
  r=R({mvi:'pv'}); eq(r.by.sora.st,'ok'); r=R({mvi:'other'}); eq(r.by.sora.st,'bad');
  r=R({tace:'yes'}); eq(r.by.lenva.st,'ok');
  r=R({ehs:true,cp:'B'}); [...M.FIRST,'rego','ramu'].forEach(d=>eq(r.by[d].st,'bad'));
  r=R({ehs:true,ps:'2'}); eq(r.by.sora.st,'ok'); eq(r.by.atezo.st,'bad'); eq(r.by.durva.st,'bad'); eq(r.by.nivo.st,'bad');
  for(const k of ['tx','imm','ugib']){ r=R({ehs:true,[k]:true}); eq(r.by.atezo.st,'bad',k); eq(r.by.durva.st,'bad',k); eq(r.by.nivo.st,'bad',k); eq(r.by.lenva.st,'ok',k); }
  // mutual exclusion
  for(const d of M.FIRST){ r=R({ehs:true,fl:d}); eq(r.by[d].st,'on'); M.FIRST.filter(x=>x!==d).forEach(x=>eq(r.by[x].st,'bad')); eq(r.by.rego.st,'bad'); eq(r.by.ramu.st,'bad'); }
  // second line
  r=R({ehs:true,fl:'sora',flst:'fail'}); eq(r.by.rego.st,'ok'); eq(r.by.ramu.st,'bad'); eq(r.by.sora.st,'bad');
  r=R({ehs:true,fl:'sora',flst:'fail',afp:true}); eq(r.by.rego.st,'ok'); eq(r.by.ramu.st,'ok');
  r=R({ehs:true,fl:'sora',flst:'fail',afp:true,sl:'rego'}); eq(r.by.rego.st,'on'); eq(r.by.ramu.st,'bad');
  r=R({ehs:true,fl:'sora',flst:'fail',afp:true,sl:'ramu'}); eq(r.by.ramu.st,'on'); eq(r.by.rego.st,'bad');
  r=R({ehs:true,fl:'sora',flst:'fail',afp:true,sl:'io'}); eq(r.by.ramu.st,'bad'); eq(r.by.rego.st,'bad');
  r=R({ehs:true,fl:'sora',flst:'fail',afp:true,cp:'B'}); eq(r.by.ramu.st,'bad'); eq(r.by.rego.st,'bad');
  for(const d of ['lenva','atezo','durva','nivo']){ r=R({ehs:true,afp:true,fl:d,flst:'fail'}); eq(r.by.rego.st,'bad',d); eq(r.by.ramu.st,'bad',d); assert(/沒有可以申請的後線/.test(r.p.next)); n++; }
  r=R({ehs:true,fl:'lenva',cp:'B'}); eq(r.by.lenva.st,'na'); r=R({ehs:true,fl:'sora',flst:'fail',sl:'ramu'}); eq(r.by.ramu.st,'on'); eq(r.by.ramu.checks.find(c=>/AFP/.test(c.tx)).st,'na'); r=R({ehs:true,fl:'sora',flst:'fail',sl:'rego',cp:'B'}); eq(r.by.rego.st,'na');
  r=R({ehs:true,fl:'durva'}); assert(/連續兩次 SD/.test(r.by.durva.head)); assert(!/SD/.test(R({ehs:true,fl:'atezo'}).by.atezo.head)); assert(!/SD/.test(R({ehs:true,fl:'nivo'}).by.nivo.head)); n+=3;
  assert(R({ehs:true}).by.atezo.rules.some(x=>/CR、PR、SD 可續用/.test(x))); assert(R({ehs:true}).by.durva.rules.some(x=>/連續兩次都是 SD 不得續用/.test(x))); n+=2;
  // Child-Pugh from labs
  let c=M.childPugh({bili:'1.0',alb:'3.8',inr:'1.1',asc:'1',he:'1'}); eq(c.score,5); eq(c.cls,'A'); eq(c.manual,false);
  c=M.childPugh({bili:'2.5',alb:'3.0',inr:'1.8',asc:'2',he:'1'}); eq(c.score,9); eq(c.cls,'B');
  c=M.childPugh({bili:'3.5',alb:'2.5',inr:'2.5',asc:'3',he:'2'}); eq(c.score,14); eq(c.cls,'C');
  c=M.childPugh({bili:'2',alb:'3.5',inr:'1.7',asc:'1',he:'1'}); eq(c.score,8); eq(c.pts.bili,2); eq(c.pts.alb,2); eq(c.pts.inr,2);
  c=M.childPugh({bili:'3',alb:'2.8',inr:'2.3',asc:'1',he:'1'}); eq(c.pts.bili,2); eq(c.pts.alb,2); eq(c.pts.inr,2);
  c=M.childPugh({bili:'1.9',alb:'3.6',inr:'1.6',asc:'1',he:'1'}); eq(c.score,5);
  c=M.childPugh({bili:'1.0',alb:'3.8',inr:'',cp:'B'}); eq(c.manual,true); eq(c.cls,'B'); eq(c.miss.join(','),'INR');
  r=R({ehs:true,cp:'A',bili:'3.5',alb:'2.5',inr:'2.5'}); eq(r.by.sora.st,'bad'); assert(/Child-Pugh A：目前 C/.test(r.by.sora.head)); n++;
  r=R({ehs:true,cp:'C',bili:'1.0',alb:'3.8',inr:'1.1'}); eq(r.by.sora.st,'ok');
  r=R({ehs:true,cp:'B',bili:'1.0',alb:'3.8'}); eq(r.by.sora.st,'bad');
  // ablation
  eq(R({size:'1.5',n:'3'}).by.abl.st,'ok'); eq(R({size:'1.5',n:'4'}).by.abl.st,'bad'); eq(R({size:'1.9',n:'1'}).by.abl.code,'特材 E210-2');
  eq(R({size:'2',n:'1'}).by.abl.code,'特材 E210-3'); eq(R({size:'3.9',n:'3'}).by.abl.st,'ok'); eq(R({size:'4',n:'1'}).by.abl.code,'特材 E210-4'); eq(R({size:'4',n:'2'}).by.abl.st,'bad'); eq(R({}).by.abl.st,'na');
  // DEB
  const D={bclc:'B',bili:'1.5',alb:'3.2'};
  eq(R({...D,size:'6',n:'5'}).by.deb.st,'ok'); eq(R({...D,size:'6',n:'4'}).by.deb.st,'bad'); eq(R({...D,size:'6',n:'5',deb:'3'}).by.deb.st,'bad'); eq(R({...D,size:'6',n:'5',bclc:'C'}).by.deb.st,'bad');
  eq(R({bclc:'B',bili:'0.6',alb:'4.5',size:'6',n:'5'}).by.deb.st,'bad'); eq(R({bclc:'B',size:'6',n:'5'}).by.deb.st,'na');
  // ALBI
  eq(M.albi({bili:'0.6',alb:'4.5'}).grade,1); eq(M.albi({bili:'1.5',alb:'3.2'}).grade,2); eq(M.albi({bili:'4',alb:'2.2'}).grade,3); eq(M.albi({bili:'',alb:'3'}),null);
  // HAIC, HBV
  eq(R({mvi:'pv'}).by.haic.st,'ok'); eq(R({mvi:'pv',ehs:true}).by.haic.st,'bad'); eq(R({mvi:'other'}).by.haic.st,'na'); eq(R({}).by.haic.st,'bad');
  eq(R({cur:true,hbv:true}).by.hbv.st,'ok'); eq(R({cur:true}).by.hbv.st,'bad');
  // exhaustive: no throw, every item has st/head, invariants
  let combos=0;
  for(const cp of 'ABC') for(const ps of ['01','2']) for(const ehs of [false,true]) for(const mvi of ['none','pv','other']) for(const afp of [false,true]) for(const tace of ['no','yes'])
   for(const fl of ['none',...M.FIRST]) for(const flst of ['on','fail']) for(const sl of ['none','rego','ramu','io']) for(const tx of [false,true]){
    const r=R({cp,ps,ehs,mvi,afp,tace,fl,flst,sl,tx,size:'3',n:'2'}); combos++;
    r.l.forEach(g=>{ assert(M.NST[g.st],g.id); assert(g.head&&g.name&&g.code,g.id); });
    const first=M.FIRST;
    assert(first.filter(d=>r.by[d].st==='on').length<=1);
    if(fl!=='none') assert(first.every(d=>r.by[d].st!=='ok'));
    if(cp!=='A') assert([...M.FIRST,'rego','ramu'].every(d=>r.by[d].st!=='ok'&&r.by[d].st!=='on'));
    if(!(fl==='sora'&&flst==='fail')) assert(r.by.rego.st==='bad'&&r.by.ramu.st==='bad');
    if(r.by.ramu.st==='ok') assert(afp&&cp==='A'); if(r.by.ramu.st==='on') assert(cp==='A'&&sl==='ramu');
    assert(!(r.by.rego.st==='on'&&r.by.ramu.st==='on'));
    assert(r.p.pos&&r.p.next);
   }
  assert.ok(n > 50, '斷言數量不足：' + n);
});
