/* 每個癌別的分期工具都有「淋巴結：區域與非區域」附註；HCC 個管師版已定版，不加 */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = d => fs.readFileSync(path.join(__dirname, '..', d, 'index.html'), 'utf8');
const TOOLS = ['hcc', 'ovary', 'pancreas', 'cervix', 'endometrium', 'lung', 'breast', 'crc', 'pca', 'rcc', 'uc'];
for (const d of TOOLS) test(d + '：有淋巴結附註', () => {
  const h = read(d), m = h.match(/<section class="sec" id="lnnote"[\s\S]*?<\/section>/g);
  assert.equal(m && m.length, 1);
  for (const k of ['分界', '區域', '非區域', '容易錯', '依據']) assert.ok(m[0].includes('<dt>' + k + '</dt>'), k);
  assert.ok(h.indexOf('id="lnnote"') < h.indexOf('<footer class="foot">'));
  assert.ok(!/undefined|null/.test(m[0]));
});
test('攝護腺癌與膀胱癌的總髂淋巴結歸類不同', () => {
  assert.match(read('pca'), /M1a：總髂 \(common iliac\)/); assert.match(read('uc'), /總髂 \(common iliac\) 是 N3/); assert.match(read('cervix'), /總髂 \(common iliac\)、薦前/);
});
test('HCC 個管師版沒有被加上附註', () => { assert.ok(!read('hcc-stage').includes('id="lnnote"')); });
