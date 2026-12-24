# IR 小工具

介入放射與放射科的臨床小工具（純靜態網頁，可安裝到主畫面、可離線使用）。

- `index.html`：工具首頁與安裝說明
- `coag/`：術前凝血與停藥查詢
- `hcc/`：HCC 分期與療效
- `hcc-stage/`：HCC 分期（個管師版，只有分期）
- `sw.js`：離線快取。**每次更新內容後，請把檔案裡的 `VERSION` 改成新的字串**，使用者才會清掉舊快取
- `icons/`、`*.webmanifest`：主畫面圖示與安裝設定

## 放上 GitHub Pages

1. 在 GitHub 建立一個公開的 repository，例如 `ir-tools`
2. 把這個資料夾裡的所有檔案上傳到 repository 根目錄（包含 `.nojekyll`）
3. 到 Settings → Pages，Source 選 Deploy from a branch，Branch 選 `main`、資料夾選 `/ (root)`，儲存
4. 等一兩分鐘，網址會是 `https://<你的帳號>.github.io/ir-tools/`

其他靜態網站空間（Netlify、Cloudflare Pages、醫院或自己的網域）做法相同：整個資料夾原樣上傳即可。離線功能需要 HTTPS。
