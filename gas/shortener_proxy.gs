/**
 * Google Apps Script - 縮網址代理服務 (Shortener Proxy)
 *
 * 【部署步驟】
 * 1. 前往 https://script.google.com/ 建立新專案，貼上此檔案內容。
 * 2. 在左側「專案設定」→「指令碼屬性」新增以下屬性：
 *    - REURL_API_KEY : 您的 Reurl API 金鑰（建議重新產生新的金鑰）
 *    - PICSEE_TOKEN  : 您的 PicSee Access Token（建議重新產生新的 Token）
 * 3. 點選右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」：
 *    - 執行身分：我
 *    - 誰可以存取：所有人
 * 4. 複製部署後的網頁應用程式網址（結尾為 /exec），
 *    填入本專案 js/config.js 的 shortener.proxyUrl，並清空 reurlApiKey 與 picseeToken。
 */

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || "{}");
    var longUrl = String(payload.url || "").trim();

    if (!longUrl || !/^https:\/\/www\.google\.com\/calendar\/event\?/.test(longUrl)) {
      return jsonOutput({ ok: false, error: "僅允許縮短 Google Calendar 活動連結" });
    }

    var props = PropertiesService.getScriptProperties();
    var reurlKey = props.getProperty("REURL_API_KEY");
    var picseeToken = props.getProperty("PICSEE_TOKEN");

    // 1. 優先呼叫 Reurl
    if (reurlKey) {
      var reurlRes = tryReurl(longUrl, reurlKey);
      if (reurlRes) {
        return jsonOutput({ ok: true, short_url: reurlRes, provider: "reurl" });
      }
    }

    // 2. 失敗時備援呼叫 PicSee
    if (picseeToken) {
      var picseeRes = tryPicSee(longUrl, picseeToken);
      if (picseeRes) {
        return jsonOutput({ ok: true, short_url: picseeRes, provider: "picsee" });
      }
    }

    return jsonOutput({ ok: false, error: "所有縮網址服務皆失敗" });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function tryReurl(longUrl, apiKey) {
  try {
    var res = UrlFetchApp.fetch("https://api.reurl.cc/shorten", {
      method: "post",
      contentType: "application/json",
      headers: { "reurl-api-key": apiKey },
      payload: JSON.stringify({ url: longUrl }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
      var data = JSON.parse(res.getContentText());
      if (data && data.short_url) return data.short_url;
    }
  } catch (e) {}
  return null;
}

function tryPicSee(longUrl, token) {
  try {
    var url = "https://api.pics.ee/v1/links?access_token=" + encodeURIComponent(token);
    var res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ url: longUrl }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
      var data = JSON.parse(res.getContentText());
      if (data && data.data && data.data.picseeUrl) return data.data.picseeUrl;
    }
  } catch (e) {}
  return null;
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
