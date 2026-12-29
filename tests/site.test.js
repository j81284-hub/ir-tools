const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const TOOLS = ['coag', 'hcc', 'hcc-stage', 'lirads', 'nhi', 'ovary', 'pancreas', 'hcc-tx', 'cervix', 'endometrium', 'lung', 'breast', 'crc', 'crc-tx', 'pca', 'pca-tx', 'rcc', 'rcc-tx', 'uc', 'uc-tx', 'dm', 'lipid', 'htn', 'ovary-tx', 'cervix-tx', 'endometrium-tx', 'pancreas-tx', 'lung-tx', 'breast-tx', 'electrolyte', 'tace', 'liver-lesion', 'spleen-lesion', 'pancreas-lesion', 'biliary', 'endometrium-mr', 'ovary-lesion'];
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('每個工具都有頁面、manifest、圖示，首頁有連結', () => {
  const home = read('index.html');
  for (const t of TOOLS) {
    const appJs = path.join(root, t, 'assets/app.js');
    const html = read(t + '/index.html') + (fs.existsSync(appJs) ? fs.readFileSync(appJs, 'utf8') : '');
    assert.ok(home.includes('href="' + t + '/"'), '首頁缺少 ' + t);
    assert.ok(html.includes('rel="manifest"') && html.includes("register('../sw.js')"), t + ' 缺少 manifest 或 service worker');
    const m = JSON.parse(read(t + '/manifest.webmanifest'));
    assert.ok(m.name && m.icons.length >= 2, t + ' manifest');
    for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, t, i.src)), t + ' 圖示不存在：' + i.src);
  }
});

test('離線快取清單涵蓋所有要上線的檔案', () => {
  const sw = read('sw.js');
  const core = new Set(JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"')));
  assert.match(sw, /const VERSION = 'ir-tools-\d{4}-\d{2}-\d{2}-\d+'/);
  // lesion-mr 是獨立的 3D 教學原型（含約 2 MB 的 three.js），不預先放進離線快取；開過一次後 sw.js 仍會把它存起來
  const skip = new Set(['.git', '.github', 'tests', 'README.md', '.nojekyll', 'sw.js', 'lesion-mr']);
  const files = [];
  (function walk(dir, rel){
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      if (!rel && skip.has(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      e.isDirectory() ? walk(path.join(dir, e.name), r) : files.push(r);
    }
  })(root, '');
  for (const f of files) assert.ok(core.has(f), 'sw.js 的 CORE 缺少 ' + f);
  for (const f of core) if (!f.endsWith('/')) assert.ok(fs.existsSync(path.join(root, f)), 'CORE 列了不存在的檔案 ' + f);
});
