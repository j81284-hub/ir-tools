/* 六個癌別「治療路徑」的情境規格（TXX）：每個情境、每種欄位組合都要回傳完整的方向與指引卡；
   同時確認分拆後兩個頁面的邏輯仍在、互相連得到 */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const load = require('./load.js');
const KEYS = ['ovary', 'pancreas', 'cervix', 'endometrium', 'lung', 'breast'];
const SCN = { ovary: ['rps', 'rpr', 'mnt'], pancreas: ['adj', 'l2', 'rec'], cervix: ['adj', 'rec', 'sys'], endometrium: ['loc', 'sys'], lung: ['adj', 'cons', 'pd', 'pn'], breast: ['post', 'm1', 'm2', 'loc'] };
const W = x => [...String(x)].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? (c === ' ' ? 0.3 : 0.6) : 1), 0);
let seed = 20261225; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

for (const key of KEYS) test(key + '-tx：情境掃描', () => {
  const T = load(key + '-tx/index.html').TXX;
  assert.deepEqual(Object.keys(T.SCN), SCN[key]);
  assert.ok(T.name && T.first.length === 3 && T.foot.length >= 2);
  const B = {}; T.fields.forEach(f => { if (f.t === 'chks') f.items.forEach(a => B[a[0]] = false); else if (f.k) B[f.k] = f.t === 'num' ? '' : f.o[0][0]; });
  for (const scn of Object.keys(T.SCN)) {
    assert.ok(T.SCN[scn].length === 3 && T.fields.some(f => f.show && f.show(Object.assign({}, B, {scn}))), scn + ' 沒有自己的欄位');
    for (let i = 0; i < 1500; i++) {
      const s = Object.assign({}, B, {scn});
      T.fields.forEach(f => { if (f.t === 'chks') f.items.forEach(a => s[a[0]] = rnd() < 0.35); else if (f.k) s[f.k] = f.t === 'num' ? ['', '1', '5', '20'][i % 4] : f.o[Math.floor(rnd() * f.o.length)][0]; });
      const r = T.pathway(s), all = JSON.stringify([r.short, r.head, r.rows, r.alerts, r.cards]);
      assert.ok(!/undefined|NaN|\[object|null/.test(all), scn + ' ' + JSON.stringify(s));
      assert.ok(r.short && W(r.short) <= 17, 'short 過長：' + r.short);
      assert.ok(r.head.length > 10 && r.cards.length >= 1, scn);
      for (const c of r.cards) {
        assert.ok(c.id && c.name && c.year && c.src && c.head && c.basis && c.list.length && Array.isArray(c.notes), scn + ' ' + c.id);
        for (const x of c.list.concat(c.notes)) assert.ok(typeof x === 'string' && x.length > 6, scn + ' ' + c.id);
      }
      assert.equal(new Set(r.cards.map(c => c.id)).size, r.cards.length);
    }
  }
});

test('分拆後：分期頁與治療頁互相連結，原本的分期邏輯兩邊都在', () => {
  for (const key of KEYS) {
    const st = fs.readFileSync(path.join(__dirname, '..', key, 'index.html'), 'utf8');
    const tx = fs.readFileSync(path.join(__dirname, '..', key + '-tx', 'index.html'), 'utf8');
    assert.ok(st.includes('href="../' + key + '-tx/"'), key + ' 分期頁缺少治療路徑連結');
    assert.ok(tx.includes('href="../' + key + '/"'), key + ' 治療頁缺少分期連結');
    assert.match(st, /<title>[^<]*分期與療效<\/title>/); assert.match(tx, /<title>[^<]*治療路徑<\/title>/);
    assert.ok(st.includes('section[aria-labelledby="h-gl"]{display:none!important}'), key + ' 分期頁應隱藏治療建議');
    assert.ok(/section\[aria-labelledby="h-rs"\],section\[aria-labelledby="h-tb"\]\{display:none!important\}/.test(tx), key + ' 治療頁應隱藏療效與分期表');
    const a = load(key + '/index.html'), b = load(key + '-tx/index.html');
    assert.ok(!a.TXX && b.TXX, key + ' 情境規格只在治療頁');
    for (const fn of Object.keys(a)) assert.ok(fn in b, key + ' 治療頁缺少 ' + fn);
  }
});
