/* 從工具頁面取出 <script id="logic"> 的純函式，讓測試直接呼叫 */
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load(rel){
  const html = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  const m = html.match(/<script id="logic">([\s\S]*?)<\/script>/);
  if(!m) throw new Error('找不到 logic script：' + rel);
  const mod = { exports: {} };
  vm.runInNewContext(m[1], { module: mod, console });
  return mod.exports;
};
