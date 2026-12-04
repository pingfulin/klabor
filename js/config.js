/**
 * 高雄市政府勞工局 新聞及局長行程預約系統 - 集中設定檔
 * 未來若有窗口異動、更換信箱、日曆或 API 端點，只需修改此檔。
 */
window.KLABOR_CONFIG = {
  siteBaseUrl: "https://pingfulin.github.io/klabor",

  // 縮網址服務設定
  // 【資安建議】請將 gas/shortener_proxy.gs 部署至 Google Apps Script，
  // 並將部署後的 Web App URL 填入 proxyUrl，完成後即可清空下方 reurlApiKey / picseeToken 並更換金鑰。
  shortener: {
    proxyUrl: "",
    reurlEndpoint: "https://api.reurl.cc/shorten",
    reurlApiKey: "4070ff49d794e13c16543b663c974755ecd1b235959b04df8a38b58d65165567c4f5d6",
    picseeEndpoint: "https://api.pics.ee/v1/links",
    picseeToken: "72acf7ad91b30c3eb53e911e9887bb2c2c013d12"
  },

  // Telegram 推播通知 (Google Apps Script Web App)
  notification: {
    telegramGasUrl: "https://script.google.com/macros/s/AKfycbylF1St2t0Q2ZQRoD939zTHW810Wz4YBGBTT4-Oa6BgpBN0TW0jFrXQ_SZ536OcUiTd/exec",
    timeoutMs: 8000
  },

  // 各業務寄信收件人設定
  emails: {
    news: {
      to: "bolaboraffair@gmail.com",
      cc: "pingfulinkcg@gmail.com"
    },
    chief: {
      to: "laborchiefbooking@gmail.com",
      cc: ""
    },
    publicOpinion: {
      to: "bolaboraffair@gmail.com,yulitsai@kcg.gov.tw",
      cc: "pingfulinkcg@gmail.com"
    }
  },

  // 聯絡資訊（頁尾顯示）
  contact: {
    designer: "炳賦",
    officePhoneLabel: "07-8124613 轉 108",
    officePhoneHref: "tel:+886-7-8124613,108",
    chiefWindowPhoneLabel: "07-8124613 轉 821"
  },

  // 外部與表格下載連結
  links: {
    exposureGroup: "https://groups.google.com/forum/?hl=zh-TW#!forum/kcglabornews",
    pressReleaseTemplate: "新聞稿格式1090923.docx",
    mediaNoticeTemplate: "採訪通知格式1090923.docx",
    publicOpinionForm: "勞工局輿情回覆表1090826.docx",
    mayorInviteForm: "邀約市長出席活動申請表.docx",
    publicInfoForm: "新聞局公共資訊發布申請表.docx"
  },

  // 內嵌 Google 日曆
  calendars: [
    {
      id: "news_k2",
      title: "局長是否有空",
      src: "https://calendar.google.com/calendar/embed?src=ph20911%40gmail.com&ctz=Asia%2FTaipei"
    },
    {
      id: "news_kl",
      title: "局長行程預約",
      src: "https://calendar.google.com/calendar/embed?src=33e75f96105a028d698fbc6edff8fa6662abce071c97edcbf8f3d5aeb6d92fae%40group.calendar.google.com&ctz=Asia%2FTaipei"
    },
    {
      id: "klcal",
      title: "勞工局新聞預告",
      src: "https://calendar.google.com/calendar/embed?src=bolaboraffair%40gmail.com&ctz=Asia%2FTaipei"
    }
  ],

  // 排程種類
  scheduleKinds: [
    { value: "新聞稿", index: 1, isChief: false },
    { value: "採訪通知", index: 2, isChief: false },
    { value: "局長行程", index: 3, isChief: true }
  ],

  // 業務單位清單
  departments: [
    "組織科",
    "條件科",
    "關係科",
    "就安科",
    "職重科",
    "勞檢處",
    "訓就中心",
    "勞教中心",
    "博訓中心",
    "秘書室",
    "政風室",
    "人事室",
    "會計室"
  ],

  // 常用地址自動補全清單
  commonAddresses: [
    "高雄市前鎮區鎮中路6號",
    "高雄市鹽埕區中正四路274號",
    "高雄市前金區中正四路261號",
    "高雄市前鎮區中山三路132號",
    "高雄市鳳山區青年路二段77號",
    "高雄市三民區十全三路101號",
    "高雄市大寮區捷西路300號",
    "高雄市苓雅區四維三路2號",
    "高雄市鳳山區光復路二段132號"
  ]
};
