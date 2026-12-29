# IR 小工具

介入放射與放射科的臨床小工具（純靜態網頁，可安裝到主畫面、可離線使用）。

- `index.html`：工具首頁與安裝說明
- `coag/`：術前凝血與停藥查詢
- `hcc/`：HCC 分期與療效
- `hcc-stage/`：HCC 分期（個管師版，只有分期）。**2026-12-25 定版，不再修改**；`tests/hcc-stage-frozen.test.js` 會擋下任何改動
- `lirads/`：LI-RADS 判讀（CT/MRI v2018 診斷、TRA v2024）
- `nhi/`：HCC 健保給付查詢（藥品與特材給付條件、後線路徑、送審檢核表）
- `ovary/`：卵巢癌分期與療效
- `ovary-tx/`：卵巢癌治療路徑（情境式：初次治療、術後、復發與各線）
- `pancreas/`：胰臟癌分期與療效
- `pancreas-tx/`：胰臟癌治療路徑（情境式：初次治療、術後、復發與各線）
- `hcc-tx/`：HCC 治療路徑
- `cervix/`：子宮頸癌分期與療效
- `cervix-tx/`：子宮頸癌治療路徑（情境式：初次治療、術後、復發與各線）
- `endometrium/`：子宮內膜癌分期與療效
- `endometrium-tx/`：子宮內膜癌治療路徑（情境式：初次治療、術後、復發與各線）
- `lung/`：肺癌分期與療效
- `lung-tx/`：肺癌治療路徑（情境式：初次治療、術後、復發與各線）
- `breast/`：乳癌分期與療效
- `breast-tx/`：乳癌治療路徑（情境式：初次治療、術後、復發與各線）
- `crc/`：大腸直腸癌分期與療效
- `crc-tx/`：大腸直腸癌治療路徑
- `pca/`：攝護腺癌分期與療效
- `pca-tx/`：攝護腺癌治療路徑
- `rcc/`：腎細胞癌分期與療效
- `rcc-tx/`：腎細胞癌治療路徑
- `uc/`：泌尿上皮癌分期與療效
- `uc-tx/`：泌尿上皮癌治療路徑
- `dm/`：糖尿病：目標、選藥與健保給付
- `lipid/`：高血脂：風險分級與健保給付
- `htn/`：高血壓：分級、目標與健保給付
- `electrolyte/`：電解質與酸鹼小幫手（鈉、鉀、氯、鈣、鎂、磷、酸鹼判讀與尿液指標）。多檔結構：`assets/calc.js` 是純計算、`assets/app.js` 是介面與判讀文字
- `tace/`：TACE 規劃
- `liver-lesion/`：不明肝腫瘤 CT／MRI 判讀
- `spleen-lesion/`：脾臟腫瘤 CT／MRI 判讀
- `pancreas-lesion/`：胰臟腫瘤 CT／MRI 判讀
- `biliary/`：膽道 CT／MRI 判讀
- `endometrium-mr/`：子宮內膜 CT／MRI 判讀
- `ovary-lesion/`：卵巢腫瘤 CT／MRI 判讀
- `lesion-mr/`：沉浸式 MR 病灶教學原型（合成假體 CT、三維模型、Quest 3 的 MR 模式、多人連線）。自成一個專案，有自己的 `README.md`、測試與房間伺服器；不列入 `sw.js` 的預先快取，也不在首頁列出
- `sw.js`：離線快取。**每次更新內容後，請把檔案裡的 `VERSION` 改成新的字串**，使用者才會清掉舊快取
- `icons/`、`*.webmanifest`：主畫面圖示與安裝設定

## 放上 GitHub Pages

1. 在 GitHub 建立一個公開的 repository，例如 `ir-tools`
2. 把這個資料夾裡的所有檔案上傳到 repository 根目錄（包含 `.nojekyll`）
3. 到 Settings → Pages，Source 選 Deploy from a branch，Branch 選 `main`、資料夾選 `/ (root)`，儲存
4. 等一兩分鐘，網址會是 `https://<你的帳號>.github.io/ir-tools/`

其他靜態網站空間（Netlify、Cloudflare Pages、醫院或自己的網域）做法相同：整個資料夾原樣上傳即可。離線功能需要 HTTPS。

## 開發與部署流程

- 版本控制：所有更動都進 `main`，一個更動一個 commit。
- 測試：`node --test`（Node 20 以上，不需安裝套件）。`tests/` 會直接取出各頁面 `<script id="logic">` 裡的純函式來驗證分期與判讀邏輯，並檢查首頁連結、manifest、圖示與 `sw.js` 的離線快取清單有沒有漏。
- `lesion-mr/tests/` 的單元測試也會被 `node --test` 一起跑到；它的瀏覽器測試另外由 `.github/workflows/lesion-mr-browser.yml` 執行，只在 `lesion-mr/` 有更動時跑，不影響部署。
- CI/CD：`.github/workflows/deploy.yml`。推到 `main` 後 GitHub Actions 先跑測試，通過才把 `main` 發佈到 `gh-pages`，GitHub Pages 從 `gh-pages` 上線；測試沒過就不會部署。
- 新增或修改頁面時，記得把檔案加進 `sw.js` 的 `CORE`，並把 `VERSION` 往上加，使用者才會拿到新版；漏加清單時測試會擋下來。
