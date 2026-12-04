/**
 * 高雄市政府勞工局 新聞及局長行程預約系統 - 核心邏輯
 * 採用原生 ES6+ 與 URLSearchParams，支援 24 小時制（10 分鐘為單位）時間選擇。
 */
(function () {
  "use strict";

  const CFG = window.KLABOR_CONFIG;

  /* ======================== 通用工具函式 ======================== */

  function isMobileOrLine() {
    const ua = (navigator.userAgent || "").toLowerCase();
    return /ipad|iphone|ipod|android|mobile|windows phone|line\//i.test(ua);
  }

  function buildGmailWebUrl({ to, cc = "", subject, body }) {
    const params = new URLSearchParams({
      view: "cm",
      fs: "1",
      tf: "1",
      to: to,
      su: subject || "",
      body: body || ""
    });
    if (cc) params.set("cc", cc);
    return "https://mail.google.com/mail/u/0/?" + params.toString();
  }

  function buildMailtoUrl({ to, cc = "", subject, body }) {
    const parts = [];
    if (cc) parts.push("cc=" + encodeURIComponent(cc));
    if (subject) parts.push("subject=" + encodeURIComponent(subject));
    if (body) parts.push("body=" + encodeURIComponent(body));
    return "mailto:" + to + (parts.length ? "?" + parts.join("&") : "");
  }

  function buildMailUrl(spec) {
    return isMobileOrLine() ? buildMailtoUrl(spec) : buildGmailWebUrl(spec);
  }

  function applyMailLink(el, spec) {
    if (!el) return;
    if (isMobileOrLine()) {
      el.href = buildMailtoUrl(spec);
      // 手機／LINE 瀏覽器點 mailto 時移除 target="_blank"，避免多開空白分頁
      el.removeAttribute("target");
      el.removeAttribute("rel");
    } else {
      el.href = buildGmailWebUrl(spec);
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
    }
  }

  function escapeIcsText(str) {
    return String(str || "")
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function addOneDayYmd(ymd) {
    const y = Number(ymd.slice(0, 4));
    const m = Number(ymd.slice(4, 6)) - 1;
    const d = Number(ymd.slice(6, 8));
    const next = new Date(y, m, d + 1);
    return next.getFullYear() + pad2(next.getMonth() + 1) + pad2(next.getDate());
  }

  function buildIcsContent({ title, dates, location, description, isAllDay }) {
    const parts = String(dates || "").split("/");
    if (parts.length !== 2 || parts[0].length < 8 || parts[1].length < 8) return "";

    const now = new Date();
    const dtStamp =
      now.getUTCFullYear() +
      pad2(now.getUTCMonth() + 1) +
      pad2(now.getUTCDate()) +
      "T" +
      pad2(now.getUTCHours()) +
      pad2(now.getUTCMinutes()) +
      pad2(now.getUTCSeconds()) +
      "Z";
    const uid = "klabor-" + Date.now() + "@pingfulin.github.io";

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KCG Labor Bureau//klabor//ZH",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];

    if (!isAllDay) {
      lines.push(
        "BEGIN:VTIMEZONE",
        "TZID:Asia/Taipei",
        "BEGIN:STANDARD",
        "DTSTART:19700101T000000",
        "TZOFFSETFROM:+0800",
        "TZOFFSETTO:+0800",
        "TZNAME:CST",
        "END:STANDARD",
        "END:VTIMEZONE"
      );
    }

    lines.push("BEGIN:VEVENT", "UID:" + uid, "DTSTAMP:" + dtStamp);

    if (isAllDay) {
      const startYmd = parts[0].slice(0, 8);
      const endYmd = addOneDayYmd(parts[1].slice(0, 8));
      lines.push("DTSTART;VALUE=DATE:" + startYmd);
      lines.push("DTEND;VALUE=DATE:" + endYmd);
    } else {
      lines.push("DTSTART;TZID=Asia/Taipei:" + parts[0]);
      lines.push("DTEND;TZID=Asia/Taipei:" + parts[1]);
    }

    lines.push("SUMMARY:" + escapeIcsText(title));
    if (location) lines.push("LOCATION:" + escapeIcsText(location));
    if (description) lines.push("DESCRIPTION:" + escapeIcsText(description));
    lines.push("END:VEVENT", "END:VCALENDAR", "");

    return lines.join("\r\n");
  }

  function downloadIcsFile(filename, content) {
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function showToast(message) {
    let el = document.getElementById("appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      el.classList.remove("show");
    }, 2600);
  }

  function setLoading(show, text) {
    const overlay = document.getElementById("loadingOverlay");
    if (!overlay) return;
    const label = overlay.querySelector(".loading-text");
    if (label && text) label.textContent = text;
    overlay.classList.toggle("show", Boolean(show));
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // fallback below
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function todayDateString() {
    const d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function formatDateInputValue(dateObj) {
    return dateObj.getFullYear() + "-" + pad2(dateObj.getMonth() + 1) + "-" + pad2(dateObj.getDate());
  }

  function populateTimeSelects(hourEl, minEl, defaultHour, defaultMin) {
    if (hourEl && hourEl.options.length === 0) {
      for (let h = 0; h < 24; h++) {
        const opt = document.createElement("option");
        opt.value = pad2(h);
        opt.textContent = pad2(h) + " 時";
        hourEl.appendChild(opt);
      }
    }
    if (minEl && minEl.options.length === 0) {
      for (let m = 0; m < 60; m += 10) {
        const opt = document.createElement("option");
        opt.value = pad2(m);
        opt.textContent = pad2(m) + " 分";
        minEl.appendChild(opt);
      }
    }
    if (hourEl && defaultHour !== undefined) hourEl.value = pad2(defaultHour);
    if (minEl && defaultMin !== undefined) minEl.value = pad2(defaultMin);
  }

  function buildDateTime(dateStr, hourEl, minEl, includeTime) {
    if (!dateStr) return null;
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    if (!includeTime) {
      return new Date(y, mo, d, 0, 0, 0);
    }
    const h = hourEl ? Number(hourEl.value) : 0;
    const mi = minEl ? Number(minEl.value) : 0;
    return new Date(y, mo, d, h, mi, 0);
  }

  function formatCalendarStamp(dateObj) {
    return (
      dateObj.getFullYear() +
      pad2(dateObj.getMonth() + 1) +
      pad2(dateObj.getDate()) +
      "T" +
      pad2(dateObj.getHours()) +
      pad2(dateObj.getMinutes()) +
      "00"
    );
  }

  function isTuesdayMorningConflict(startDate, endDate) {
    if (startDate.getDay() === 2 && startDate.getHours() < 12) return true;
    if (
      endDate.getDay() === 2 &&
      (endDate.getHours() < 12 ||
        (endDate.getHours() === 12 &&
          endDate.getMinutes() === 0 &&
          startDate.getDay() === 2 &&
          startDate.getHours() < 12))
    ) {
      return true;
    }
    return false;
  }

  async function shortenUrl(longUrl) {
    const sc = CFG.shortener;

    // 1. 優先使用 GAS 代理（金鑰存於後端，最安全）
    if (sc.proxyUrl) {
      try {
        const res = await fetch(sc.proxyUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ url: longUrl })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.short_url) return data.short_url;
        }
      } catch (err) {
        console.warn("GAS 縮網址代理呼叫失敗，嘗試備援服務:", err);
      }
    }

    // 2. Reurl API
    if (sc.reurlApiKey) {
      try {
        const res = await fetch(sc.reurlEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "reurl-api-key": sc.reurlApiKey
          },
          body: JSON.stringify({ url: longUrl })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.short_url) return data.short_url;
        }
      } catch (err) {
        console.warn("Reurl 縮網址失敗，改用 PicSee 備援:", err);
      }
    }

    // 3. PicSee API 備援
    if (sc.picseeToken) {
      try {
        const url = sc.picseeEndpoint + "?access_token=" + encodeURIComponent(sc.picseeToken);
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: longUrl })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.data && data.data.picseeUrl) return data.data.picseeUrl;
        }
      } catch (err) {
        console.warn("PicSee 縮網址失敗:", err);
      }
    }

    throw new Error("縮網址服務暫時無法連線，請稍後再試或洽管理者。");
  }

  /* ======================== 橫幅導覽列共用初始化 ======================== */

  function initNavbar() {
    const toggle = document.getElementById("navToggle");
    const navList = document.getElementById("navList");
    if (toggle && navList) {
      toggle.addEventListener("click", function () {
        navList.classList.toggle("open");
      });
    }

    document.querySelectorAll(".nav-item > button.nav-link").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        const item = btn.parentElement;
        const wasOpen = item.classList.contains("open");
        document.querySelectorAll(".nav-item.open").forEach(function (el) {
          el.classList.remove("open");
        });
        if (!wasOpen) item.classList.add("open");
      });
    });

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".nav-item")) {
        document.querySelectorAll(".nav-item.open").forEach(function (el) {
          el.classList.remove("open");
        });
      }
    });

    const mailMap = {
      mail_to: {
        ...CFG.emails.news,
        subject: "[新聞稿核定檔及照片]",
        body: "寄送新聞稿核定檔案及照片"
      },
      mail_to1: {
        ...CFG.emails.news,
        subject: "[採訪通知核定檔]",
        body: "寄送採訪通知核定檔案"
      },
      mail_to2: {
        ...CFG.emails.chief,
        subject: "[局長行程核定資料]",
        body: "寄送局長行程核定資料"
      },
      mail_to3: {
        ...CFG.emails.news,
        subject: "[廠商新聞稿初稿檔案]",
        body: "新聞稿初稿(廠商發稿)"
      },
      news_back: {
        ...CFG.emails.publicOpinion,
        subject: "[輿情回應表]",
        body: "請填寫承辦單位、承辦人、電話："
      }
    };

    Object.keys(mailMap).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) applyMailLink(el, mailMap[id]);
    });
  }

  /* ======================== 步驟 1：首頁 index.html ======================== */

  function initBookingPage() {
    const form = document.getElementById("myForm");
    if (!form) return;

    const noJsAlert = document.getElementById("noJsAlert");
    if (noJsAlert) noJsAlert.style.display = "none";

    // 填入科室清單
    const departSel = document.getElementById("depart");
    if (departSel && departSel.options.length <= 1) {
      CFG.departments.forEach(function (dept) {
        const opt = document.createElement("option");
        opt.value = dept;
        opt.textContent = dept;
        departSel.appendChild(opt);
      });
    }

    // 填入常用地址 datalist
    const adrList = document.getElementById("commonAddresses");
    if (adrList) {
      CFG.commonAddresses.forEach(function (addr) {
        const opt = document.createElement("option");
        opt.value = addr;
        adrList.appendChild(opt);
      });
    }

    const kindSel = document.getElementById("kind_s");
    const startInput = document.getElementById("m_date");
    const endInput = document.getElementById("m_date_en");
    const startDateLabelText = document.getElementById("startDateLabelText");
    const endDateLabelText = document.getElementById("endDateLabelText");
    const endDateBadge = document.getElementById("endDateBadge");
    const startHour = document.getElementById("m_hour");
    const startMin = document.getElementById("m_min");
    const endHour = document.getElementById("m_hour_en");
    const endMin = document.getElementById("m_min_en");
    const startTimeWrap = document.getElementById("startTimeWrap");
    const endTimeWrap = document.getElementById("endTimeWrap");
    const chiefWarningBox = document.getElementById("chiefWarningBox");
    const topicInput = document.getElementById("tw_cnam");
    const adrInput = document.getElementById("tw_adr");
    const othInput = document.getElementById("tw_oth");
    const adrBadge = document.getElementById("adrBadge");
    const othBadge = document.getElementById("othBadge");
    const dateHint = document.getElementById("dateModeHint");
    const formError = document.getElementById("formError");
    const backToTopLink = document.getElementById("backToTopLink");

    if (backToTopLink) {
      backToTopLink.addEventListener("click", function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // 初始化 24 小時制（00~23 時）與 10 分鐘單位（00~50 分）下拉選單
    populateTimeSelects(startHour, startMin, 9, 0);
    populateTimeSelects(endHour, endMin, 10, 0);

    function showFormError(msg) {
      if (!formError) {
        if (msg) alert(msg);
        return;
      }
      if (!msg) {
        formError.style.display = "none";
        formError.textContent = "";
      } else {
        formError.textContent = "⚠️ " + msg;
        formError.style.display = "block";
        formError.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    function isChiefSelected() {
      return kindSel.value === "局長行程";
    }

    function isNewsOrNoticeSelected() {
      return kindSel.value === "新聞稿" || kindSel.value === "採訪通知";
    }

    function updateKindMode() {
      showFormError("");
      const chief = isChiefSelected();
      const newsOrNotice = isNewsOrNoticeSelected();
      const today = todayDateString();

      startInput.value = "";
      endInput.value = "";
      startInput.min = today;
      endInput.min = today;

      if (chief) {
        if (startDateLabelText) startDateLabelText.textContent = "開始日期／時間";
        if (endDateLabelText) endDateLabelText.textContent = "結束日期／時間";
        if (endDateBadge) {
          endDateBadge.textContent = "必填";
          endDateBadge.className = "badge-req";
        }
        endInput.disabled = false;

        if (startTimeWrap) startTimeWrap.style.display = "inline-flex";
        if (endTimeWrap) endTimeWrap.style.display = "inline-flex";
        if (startHour) startHour.disabled = false;
        if (startMin) startMin.disabled = false;
        if (endHour) endHour.disabled = false;
        if (endMin) endMin.disabled = false;
        populateTimeSelects(startHour, startMin, 9, 0);
        populateTimeSelects(endHour, endMin, 10, 0);

        if (chiefWarningBox) chiefWarningBox.style.display = "block";
        if (dateHint) {
          dateHint.textContent = "時間採 24 小時制、每 10 分鐘為單位（例如 14 時 30 分）。";
        }

        othInput.disabled = false;
        othInput.required = true;
        othInput.classList.add("req");
        othInput.classList.remove("opt");

        adrInput.required = true;
        adrInput.classList.add("req");
        adrInput.classList.remove("opt");

        if (adrBadge) {
          adrBadge.textContent = "必填";
          adrBadge.className = "badge-req";
        }
        if (othBadge) {
          othBadge.textContent = "必填";
          othBadge.className = "badge-req";
        }
      } else {
        if (newsOrNotice) {
          if (startDateLabelText) startDateLabelText.textContent = "發布日期";
          if (endDateLabelText) endDateLabelText.textContent = "發布日期";
          if (endDateBadge) {
            endDateBadge.textContent = "與上方相同（已鎖定）";
            endDateBadge.className = "badge-opt";
          }
          endInput.disabled = true;
        } else {
          if (startDateLabelText) startDateLabelText.textContent = "開始日期／時間";
          if (endDateLabelText) endDateLabelText.textContent = "結束日期／時間";
          if (endDateBadge) {
            endDateBadge.textContent = "必填";
            endDateBadge.className = "badge-req";
          }
          endInput.disabled = false;
        }

        if (startTimeWrap) startTimeWrap.style.display = "none";
        if (endTimeWrap) endTimeWrap.style.display = "none";
        if (startHour) startHour.disabled = true;
        if (startMin) startMin.disabled = true;
        if (endHour) endHour.disabled = true;
        if (endMin) endMin.disabled = true;

        if (chiefWarningBox) chiefWarningBox.style.display = "none";
        if (dateHint) {
          dateHint.textContent = newsOrNotice
            ? "新聞稿及採訪通知僅需選擇「發布日期」，第二欄將自動鎖定並與發布日期相同。"
            : "新聞稿及採訪通知僅需選擇「發布日期」即可，無需選擇時間。";
        }

        othInput.value = "";
        othInput.disabled = true;
        othInput.required = false;
        othInput.classList.add("opt");
        othInput.classList.remove("req");

        adrInput.required = false;
        adrInput.classList.add("opt");
        adrInput.classList.remove("req");

        if (adrBadge) {
          adrBadge.textContent = "選填";
          adrBadge.className = "badge-opt";
        }
        if (othBadge) {
          othBadge.textContent = "局長行程專用";
          othBadge.className = "badge-opt";
        }
      }
    }

    function syncEndFromStart() {
      showFormError("");
      const chief = isChiefSelected();
      const newsOrNotice = isNewsOrNoticeSelected();

      if (!startInput.value) {
        if (newsOrNotice) endInput.value = "";
        return;
      }
      endInput.min = startInput.value;

      const s = buildDateTime(startInput.value, startHour, startMin, chief);
      if (!s) return;

      if (newsOrNotice) {
        // 新聞稿／採訪通知：鎖定結束日期並一律與發布日期相同
        endInput.value = startInput.value;
      } else if (!chief) {
        if (!endInput.value || endInput.value < startInput.value) {
          endInput.value = startInput.value;
        }
      } else {
        const e = buildDateTime(endInput.value, endHour, endMin, true);
        if (!e || e < s) {
          const suggested = new Date(s.getTime() + 60 * 60 * 1000);
          endInput.value = formatDateInputValue(suggested);
          endHour.value = pad2(suggested.getHours());
          endMin.value = pad2(suggested.getMinutes());
        }
        const curEnd = buildDateTime(endInput.value, endHour, endMin, true);
        if (curEnd && isTuesdayMorningConflict(s, curEnd)) {
          showFormError("週二上午為市政會議，請勿安排局長行程！");
        }
      }
    }

    function validateEndSelection() {
      showFormError("");
      if (!startInput.value || !endInput.value) return;
      const chief = isChiefSelected();
      const s = buildDateTime(startInput.value, startHour, startMin, chief);
      const e = buildDateTime(endInput.value, endHour, endMin, chief);
      if (s && e && e < s) {
        showFormError("結束時間不可早於開始時間，請重新選擇！");
        return;
      }
      if (chief && s && e && isTuesdayMorningConflict(s, e)) {
        showFormError("週二上午為市政會議，請勿安排局長行程！");
      }
    }

    kindSel.addEventListener("change", updateKindMode);
    startInput.addEventListener("input", syncEndFromStart);
    startInput.addEventListener("change", syncEndFromStart);
    if (startHour) startHour.addEventListener("change", syncEndFromStart);
    if (startMin) startMin.addEventListener("change", syncEndFromStart);
    endInput.addEventListener("change", validateEndSelection);
    if (endHour) endHour.addEventListener("change", validateEndSelection);
    if (endMin) endMin.addEventListener("change", validateEndSelection);

    updateKindMode();

    // 公開／不公開主題
    document.querySelectorAll('input[name="name_radio"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (this.value === "name_n") {
          topicInput.value = "主題不公開";
          topicInput.readOnly = true;
        } else {
          if (topicInput.value === "主題不公開") topicInput.value = "";
          topicInput.readOnly = false;
        }
      });
    });

    // 公開／不公開地址
    document.querySelectorAll('input[name="adr_radio"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (this.value === "adr_n") {
          adrInput.value = "地址不公開";
          adrInput.readOnly = true;
        } else {
          if (adrInput.value === "地址不公開") adrInput.value = "";
          adrInput.readOnly = false;
        }
      });
    });

    // 清除重填
    form.addEventListener("reset", function () {
      setTimeout(function () {
        topicInput.readOnly = false;
        adrInput.readOnly = false;
        updateKindMode();
        showFormError("");
      }, 0);
    });

    // 日曆頁籤切換
    initCalendarTabs();

    // 表單送出
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showFormError("");

      const chief = isChiefSelected();
      const kindVal = kindSel.value;
      const kindIndex = kindSel.selectedIndex;
      const deptVal = departSel.value;
      const topicVal = topicInput.value.trim();
      const adrVal = adrInput.value.trim();
      const man1Name = document.getElementById("tw_man1").value.trim();
      const man1Tel = document.getElementById("tw_teln1").value.trim();
      const man1Cell = document.getElementById("tw_tel1").value.trim();
      const man2Name = document.getElementById("tw_man2").value.trim();
      const man2Tel = document.getElementById("tw_teln2").value.trim();
      const man2Cell = document.getElementById("tw_tel2").value.trim();
      const othVal = othInput.value.trim();

      if (!kindVal) return showFormError("請先選擇「排程種類」。");
      if (!deptVal) return showFormError("請選擇「業務單位」。");
      if (isNewsOrNoticeSelected() && startInput.value) {
        endInput.value = startInput.value;
      }
      if (!startInput.value || !endInput.value) {
        return showFormError(
          isNewsOrNoticeSelected()
            ? "請選擇「發布日期」。"
            : "請完整選擇「開始」與「結束」日期" + (chief ? "及時間。" : "。")
        );
      }

      const startDate = buildDateTime(startInput.value, startHour, startMin, chief);
      const endDate = buildDateTime(endInput.value, endHour, endMin, chief);
      if (!startDate || !endDate) return showFormError("日期或時間格式不正確，請重新點選。");
      if (endDate < startDate) return showFormError("結束時間不可早於開始時間，請重新選擇！");
      if (chief && isTuesdayMorningConflict(startDate, endDate)) {
        return showFormError("週二上午為市政會議，請勿安排局長行程！");
      }

      if (!topicVal) return showFormError("請輸入「主題」。");
      if (!man1Name) return showFormError("請輸入「主要承辦人」姓名。");
      if (!man1Tel) return showFormError("請輸入「電話 1」。");

      const telPattern = /^07[2-9][0-9]{6},[0-9]+$/;
      const cellPattern = /^09\d{8}$/;
      if (!telPattern.test(man1Tel)) {
        return showFormError("電話 1 格式不符！請輸入 07XXXXXXX,分機（無分機請在逗號後輸入 9）。");
      }
      if (man1Cell && !cellPattern.test(man1Cell)) {
        return showFormError("手機 1 格式不符！請輸入 09XXXXXXXX（共 10 碼數字）。");
      }
      if (man2Tel && !telPattern.test(man2Tel)) {
        return showFormError("電話 2 格式不符！請輸入 07XXXXXXX,分機（無分機請輸入 ,9）。");
      }
      if (man2Cell && !cellPattern.test(man2Cell)) {
        return showFormError("手機 2 格式不符！請輸入 09XXXXXXXX（共 10 碼數字）。");
      }

      if (chief && !adrVal) {
        return showFormError("局長行程請務必填寫「地址地點」（稽查行程請點選「不公開地址」）。");
      }
      if (chief && !othVal) {
        return showFormError("局長行程請務必填寫「行程說明」（請註明局長到場與離席時間）。");
      }

      // 組合民國年標題：例「新聞稿115/12/04_主題」
      const rocYear = startDate.getFullYear() - 1911;
      const rocDatePrefix = rocYear + "/" + pad2(startDate.getMonth() + 1) + "/" + pad2(startDate.getDate()) + "_";
      const eventTitle = kindVal + rocDatePrefix + topicVal;

      const man1Text = [man1Name, man1Tel, man1Cell].filter(Boolean).join(" ");
      const man2Text = [man2Name, man2Tel, man2Cell].filter(Boolean).join(" ");
      const detailsLines = [deptVal, man1Text];
      if (man2Text) detailsLines.push(man2Text);
      if (othVal) detailsLines.push(othVal);

      const calDates = formatCalendarStamp(startDate) + "/" + formatCalendarStamp(endDate);
      const calParams = new URLSearchParams({
        action: "TEMPLATE",
        text: eventTitle,
        dates: calDates,
        details: detailsLines.join("\n"),
        location: adrVal
      });
      const calendarUrl = "https://www.google.com/calendar/event?" + calParams.toString();

      const submitBtn = document.getElementById("submitBtn");
      if (submitBtn) submitBtn.disabled = true;
      setLoading(true, "正在產生 Google 日曆短網址，請稍候...");

      try {
        const shortUrl = await shortenUrl(calendarUrl);

        const nextParams = new URLSearchParams({
          re_id: shortUrl,
          name: eventTitle,
          man1: man1Text,
          man2: man2Text,
          dp: deptVal,
          oth: othVal,
          kind_s: String(kindIndex),
          dates: calDates,
          loc: adrVal
        });
        window.location.replace("newsmail.html?" + nextParams.toString());
      } catch (err) {
        setLoading(false);
        if (submitBtn) submitBtn.disabled = false;
        showFormError(err.message || "產生短網址失敗，請稍後再試或洽管理者。");
      }
    });
  }

  function initCalendarTabs() {
    const tabBar = document.getElementById("calendarTabs");
    const panelsWrap = document.getElementById("calendarPanels");
    if (!tabBar || !panelsWrap) return;

    CFG.calendars.forEach(function (cal, idx) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-tab" + (idx === 0 ? " active" : "");
      btn.textContent = cal.title;
      btn.dataset.target = cal.id;
      tabBar.appendChild(btn);

      const panel = document.createElement("div");
      panel.id = cal.id;
      panel.className = "calendar-panel" + (idx === 0 ? " active" : "");

      const iframe = document.createElement("iframe");
      iframe.className = "calendar-frame";
      iframe.title = cal.title;
      iframe.loading = "lazy";
      iframe.src = cal.src;
      panel.appendChild(iframe);
      panelsWrap.appendChild(panel);

      btn.addEventListener("click", function () {
        tabBar.querySelectorAll(".cal-tab").forEach(function (b) {
          b.classList.remove("active");
        });
        panelsWrap.querySelectorAll(".calendar-panel").forEach(function (p) {
          p.classList.remove("active");
        });
        btn.classList.add("active");
        panel.classList.add("active");
      });
    });
  }

  /* ======================== 步驟 2：newsmail.html ======================== */

  function initMailPage() {
    const container = document.getElementById("mailPageApp");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const shortUrl = (params.get("re_id") || "").trim();
    const eventName = (params.get("name") || "").trim();
    const man1 = (params.get("man1") || "").trim();
    const man2 = (params.get("man2") || "").trim();
    const dept = (params.get("dp") || "").trim();
    const oth = (params.get("oth") || "").trim();
    const kindIndex = Number(params.get("kind_s") || "0");
    const datesParam = (params.get("dates") || "").trim();
    const locParam = (params.get("loc") || "").trim();

    const errorCard = document.getElementById("missingDataCard");
    const contentCard = document.getElementById("mailContentCard");

    if (!shortUrl || !eventName) {
      if (errorCard) errorCard.style.display = "block";
      if (contentCard) contentCard.style.display = "none";
      return;
    }

    if (errorCard) errorCard.style.display = "none";
    if (contentCard) contentCard.style.display = "block";

    const setText = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.textContent = val || "（無）";
    };
    setText("sumName", eventName);
    setText("sumDept", dept);
    setText("sumMan1", man1);
    setText("sumMan2", man2);
    setText("sumOth", oth);

    const calLink = document.getElementById("show_a");
    if (calLink) {
      calLink.textContent = shortUrl;
      calLink.href = shortUrl;
    }

    const mailBodyLines = ["google日曆:" + shortUrl, eventName, dept, man1];
    if (man2) mailBodyLines.push("第二承辦人:" + man2);
    if (oth) mailBodyLines.push(oth);
    const fullText = mailBodyLines.join("\n") + "\n";

    const telegramText = ["", "[預約行程]", eventName, dept, man1, shortUrl, ""].join("\n");

    const previewBox = document.getElementById("show_re");
    if (previewBox) previewBox.value = fullText;

    const isChief = kindIndex >= 3;
    const mailCfg = isChief ? CFG.emails.chief : CFG.emails.news;
    const mailSubject = isChief ? "[局長行程預約]" : "[新聞稿通知]";
    const mailSpec = {
      to: mailCfg.to,
      cc: mailCfg.cc,
      subject: mailSubject,
      body: fullText
    };
    const mailLink = document.getElementById("mail_test01");
    if (mailLink) {
      applyMailLink(mailLink, mailSpec);
      if (isMobileOrLine()) {
        mailLink.textContent = "1. 寄信附檔給窗口（開啟郵件 App）";
      }
    }

    // 手機端額外提供 Gmail 網頁開啟按鈕（方便 iPhone 未更改預設郵件 App 的同仁）
    const gmailAltLink = document.getElementById("mail_gmail_alt");
    if (gmailAltLink) {
      if (isMobileOrLine()) {
        gmailAltLink.href = buildGmailWebUrl(mailSpec);
        gmailAltLink.style.display = "inline-flex";
      } else {
        gmailAltLink.style.display = "none";
      }
    }

    // 一鍵匯入手機日曆 App (.ics)
    const icsBtn = document.getElementById("downloadIcsBtn");
    if (icsBtn) {
      if (datesParam) {
        icsBtn.style.display = "inline-flex";
        icsBtn.addEventListener("click", function () {
          const icsContent = buildIcsContent({
            title: eventName,
            dates: datesParam,
            location: locParam,
            description: fullText.trim(),
            isAllDay: !isChief
          });
          if (!icsContent) {
            showToast("日期資料格式不完整，無法產生行事曆檔。");
            return;
          }
          const safeFileName = eventName.replace(/[\\/:*?"<>|]/g, "_") + ".ics";
          downloadIcsFile(safeFileName, icsContent);
          showToast("已下載行事曆檔 (.ics)，點開即可加入手機日曆 App！");
        });
      } else {
        icsBtn.style.display = "none";
      }
    }

    const copyBtn = document.getElementById("text_copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", async function () {
        const ok = await copyText(previewBox ? previewBox.value : fullText);
        showToast(ok ? "已複製預約通知內容！" : "複製失敗，請手動全選複製。");
      });
    }

    const notifyBtn = document.getElementById("notifyBtn");
    if (notifyBtn) {
      notifyBtn.addEventListener("click", async function () {
        notifyBtn.disabled = true;
        setLoading(true, "正在發送通知給窗口，請稍候...");

        const controller = new AbortController();
        const timer = setTimeout(function () {
          controller.abort();
        }, CFG.notification.timeoutMs);

        try {
          const body = new URLSearchParams({ msg: telegramText });
          await fetch(CFG.notification.telegramGasUrl, {
            method: "POST",
            mode: "no-cors",
            keepalive: true,
            headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
            body: body.toString(),
            signal: controller.signal
          });
        } catch (err) {
          console.warn("Telegram 通知發送逾時或發生錯誤:", err);
        } finally {
          clearTimeout(timer);
        }

        const printParams = new URLSearchParams({
          re_id: shortUrl,
          name: eventName,
          print_m1: man1,
          print_dp: dept,
          kind_s: String(kindIndex)
        });
        window.location.replace("newsprint.html?" + printParams.toString());
      });
    }
  }

  /* ======================== 步驟 3：newsprint.html ======================== */

  function renderQrInto(el, text, size) {
    if (!el || !text) return;
    el.innerHTML = "";
    if (typeof window.QRCode === "function") {
      try {
        new window.QRCode(el, {
          text: text,
          width: size,
          height: size,
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
        });
        return;
      } catch (err) {
        console.warn("本地 QRCode 產生失敗，改用外部備援:", err);
      }
    }
    const img = document.createElement("img");
    img.src =
      "https://api.qrserver.com/v1/create-qr-code/?size=" +
      size +
      "x" +
      size +
      "&data=" +
      encodeURIComponent(text);
    img.alt = "QR Code";
    img.width = size;
    img.height = size;
    el.appendChild(img);
  }

  function initPrintPage() {
    const container = document.getElementById("printPageApp");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const shortUrl = (params.get("re_id") || "").trim();
    const eventName = (params.get("name") || "").trim();
    const man1 = (params.get("print_m1") || "").trim();
    const dept = (params.get("print_dp") || "").trim();
    const kindIndex = Number(params.get("kind_s") || "0");

    const errorCard = document.getElementById("missingDataCard");
    const printCard = document.getElementById("printContentCard");

    if (!shortUrl || !eventName) {
      if (errorCard) errorCard.style.display = "block";
      if (printCard) printCard.style.display = "none";
      return;
    }

    if (errorCard) errorCard.style.display = "none";
    if (printCard) printCard.style.display = "block";

    const nameEl = document.getElementById("printEventName");
    const metaEl = document.getElementById("printEventMeta");
    const linkEl = document.getElementById("show_a1");
    if (nameEl) nameEl.textContent = eventName;
    if (metaEl) metaEl.textContent = [dept, man1].filter(Boolean).join("　");
    if (linkEl) {
      linkEl.textContent = shortUrl;
      linkEl.href = shortUrl;
    }

    const chiefSection = document.getElementById("checkChief");
    const newsSection = document.getElementById("checkNews");
    if (kindIndex >= 3 && chiefSection) {
      chiefSection.classList.add("highlighted");
    } else if (kindIndex > 0 && kindIndex < 3 && newsSection) {
      newsSection.classList.add("highlighted");
    }

    const bookingPageUrl = CFG.siteBaseUrl + "/";
    renderQrInto(document.getElementById("qr_date"), shortUrl, 140);
    renderQrInto(document.getElementById("qr_mail"), bookingPageUrl, 140);

    const printBtn = document.getElementById("print_to");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        const heading = document.getElementById("h1_display");
        const prev = heading ? heading.textContent : "";
        if (heading) heading.textContent = "高雄市政府勞工局預約行程檢核表";
        window.print();
        if (heading) heading.textContent = prev;
      });
    }
  }

  /* ======================== 啟動 ======================== */

  document.addEventListener("DOMContentLoaded", function () {
    initNavbar();
    initBookingPage();
    initMailPage();
    initPrintPage();
  });
})();
