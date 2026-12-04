# 高雄市政府勞工局｜新聞及局長行程預約系統 (`klabor`)

部署於 GitHub Pages 的靜態網頁系統，提供新聞稿／採訪通知／局長行程三步驟預約（24 小時制、10 分鐘為單位）、常用公文與申請表下載，以及網址 QR Code 產生工具。

## 專案結構

```text
klabor/
├── index.html               # 首頁（步驟 1：新聞及局長行程預約表單與日曆查詢）
├── news.html                # 相容舊書籤自動導向至首頁 index.html
├── newsmail.html            # 步驟 2：寄信附檔與發送 Telegram 通知
├── newsprint.html           # 步驟 3：QR Code 與紙本陳核檢核表
├── qrcode_image.html        # 純前端網址 QR Code 產生器（橫幅導覽列項目，支援下載 PNG）
├── telegram-widget.html     # Telegram 頻道嵌入頁
├── css/
│   ├── app.css              # 共用響應式樣式（晨光暖橘 × 奶油拿鐵主題）
│   └── print.css            # A4 列印專用樣式
├── js/
│   ├── config.js            # 集中設定檔（信箱、日曆、科室、API 端點）
│   └── app.js               # 三步驟核心邏輯
├── gas/
│   └── shortener_proxy.gs   # Google Apps Script 縮網址代理範本（隱藏 API 金鑰）
├── *.docx                   # 常用申請表與公文格式檔
└── test_news/*.pdf          # 既有教學與流程 PDF（保留相容連結）
```

## 日常維護方式

若有窗口異動、更換聯絡信箱、Google 日曆或科室清單，僅需編輯 [`js/config.js`](js/config.js)，不需逐頁修改 HTML。

## 資安建議：將縮網址金鑰移至 Google Apps Script 後端

目前為了確保您推送後線上服務不中斷，[`js/config.js`](js/config.js) 仍暫時保留既有的 Reurl / PicSee 金鑰作為備援。建議完成以下步驟以徹底保護金鑰：

1. 前往 [Google Apps Script](https://script.google.com/) 建立新專案，貼上 [`gas/shortener_proxy.gs`](gas/shortener_proxy.gs) 內容。
2. 於「專案設定 → 指令碼屬性」新增：
   - `REURL_API_KEY`（建議重新產生新的 Reurl 金鑰）
   - `PICSEE_TOKEN`（建議重新產生新的 PicSee Token）
3. 部署為「網頁應用程式」（執行身分：我；誰可以存取：所有人），取得 `/exec` 網址。
4. 將該網址填入 `js/config.js` 的 `shortener.proxyUrl`，並將 `reurlApiKey` 與 `picseeToken` 改為空字串 `""`。
5. 至 Reurl 與 PicSee 後台撤銷舊金鑰。
