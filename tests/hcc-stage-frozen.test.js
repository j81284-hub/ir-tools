/* HCC 分期（個管師版）已於 2026-12-25 定版（內容為 commit 59c54a2），之後不再修改。
   這個測試鎖住頁面、安裝設定與圖示的內容；任何一個位元組被改到，測試就不過、CI 不會部署。
   除非使用者明確要求解除定版，否則不要更新下面的雜湊值。 */
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const LOCK = {
  "hcc-stage/index.html": "07cb0f02ee6bd3f811b60c171bc6fe5365990819e716ee37a49ed57fdb3040ed",
  "hcc-stage/manifest.webmanifest": "7fdcf8346ab46bafb3afbd2707b44045ee13c6ab6c5c5459557bee9db846f75b",
  "icons/hccs-180.png": "1f71f134359f9cc1f44ed8d75c91f108f89cd5843ff04d42ec48b189631af4a5",
  "icons/hccs-192.png": "937b9b770f4f5dcde73a51a52c15d11b3e4be708104301e7e5847e5776f85202",
  "icons/hccs-512.png": "a2b97762389d57d715006c1f3480e2055c9856c6870cd63d1ea4893ce5a42094"
};

test('HCC 分期（個管師版）已定版，內容不可變動', () => {
  for (const [f, want] of Object.entries(LOCK)) {
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', f))).digest('hex');
    assert.equal(got, want, f + ' 被改動了：個管師版已定版，請還原這個檔案');
  }
});
