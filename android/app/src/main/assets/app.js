/* LeTV Mobile - 独立版（无服务端，JS 桥接原生网络） */

// ---------- 默认配置 ----------
var DEFAULT_VOD = [
  { name: "豪华资源", url: "https://hhzyapi.com/api.php/provide/vod" },
  { name: "360资源", url: "https://360zy.com/api.php/provide/vod" },
  { name: "红牛", url: "https://www.hongniuzy2.com/api.php/provide/vod/" }
];
// 默认源升级版本：老用户升级后自动补齐新增的内置源，之后仍可自行删除
var VOD_SOURCES_VER = "v3";
// 全量索引地址约 2.6MB，冷网络首次拉取可能接近 12s，单独放宽超时
var LIVE_INDEX_URL = "https://iptv-org.github.io/iptv/index.m3u";
var LIVE_INDEX_TIMEOUT = 30000;
// 内置源：从已探测的可用频道生成，本地读取，秒开且大多是可用流
// url 形如 builtin://cn，对应 window.BUILTIN_LIVE['cn']
var DEFAULT_LIVE = [
  { name: "推荐·中国（内置）", url: "builtin://cn" },
  { name: "推荐·中文（内置）", url: "builtin://zho" },
  { name: "推荐·新闻（内置）", url: "builtin://news" },
  // 全量索引：iptv-org 每日自动校验更新，补充内置快照之外的频道；内置三项仍排在前面优先占位
  { name: "全量索引（iptv-org·自动更新）", url: LIVE_INDEX_URL }
];
// 直播源版本：老用户升级后自动补齐新增的源（只补一次，之后删除不会被加回）
var LIVE_SOURCES_VER = "v2";
// 缓存 key 前缀：远程 m3u 拉取后存本地，下次进直播页秒开
var LIVE_CACHE_PREFIX = "liveCache_";
// 合并后的全部频道列表缓存（所有直播源一起显示）：{ t, channels }
var LIVE_ALL_CACHE = "liveAll_v1";
// 合并缓存有效期：命中且未过期时直接用缓存渲染，不再重复拉取远程源（避免列表被推翻跳动）
var LIVE_ALL_TTL = 6 * 60 * 60 * 1000;
// 单个远程源频道列表缓存：{ t, channels }，冷启动先读它秒显，再后台校验更新
var LIVE_SRC_TTL = 12 * 60 * 60 * 1000;
// 直播测速结果缓存：{ url: {ok,ms,t} }，进入直播页先按已存结果秒排，再分批复测
var LIVE_SPEED_CACHE = "liveSpeed_v1";
var LIVE_SPEED_TTL = 24 * 60 * 60 * 1000;   // 测速结果保留 24 小时，超过则视为过期需重测
// 直播测速等级阈值：快 <1s，慢 1~3s，极慢 ≥3s；探测失败的频道不加颜色标记
var SPEED_FAST_MS = 1000;
var SPEED_SLOW_MS = 3000;
// 后台复测间隔：10 分钟
var LIVE_BG_SPEED_INTERVAL = 10 * 60 * 1000;
// 每批并发测速的频道数：小批快更，测完一批立即更新一批
var LIVE_SPEED_BATCH = 40;
// 全量索引可能带来上万频道：一次只渲染一段，避免上万个 DOM 节点卡死直播页；
// 全部频道仍保留在内存中，搜索与收藏照常覆盖全量，并提供“加载更多”逐段查看。
var LIVE_RENDER_STEP = 400;

// 电脑版首页同款影视榜单（60s API，免 key）
var HOT_LIST_TABS = [
  { id: "douban_movie_weekly", label: "电影周榜" },
  { id: "douban_tv_chinese", label: "国产剧周榜" },
  { id: "douban_tv_global", label: "海外剧周榜" },
  { id: "douban_show_chinese", label: "国内综艺" },
  { id: "douban_show_global", label: "海外综艺" },
  { id: "baidu_teleplay", label: "百度热播剧" }
];
var HOT_LIST_PATHS = {
  douban_movie_weekly: "/v2/douban/weekly/movie",
  douban_tv_chinese: "/v2/douban/weekly/tv_chinese",
  douban_tv_global: "/v2/douban/weekly/tv_global",
  douban_show_chinese: "/v2/douban/weekly/show_chinese",
  douban_show_global: "/v2/douban/weekly/show_global",
  baidu_teleplay: "/v2/baidu/teleplay"
};
var HOT_API_BASES = ["https://60s.crystelf.top", "https://60s.viki.moe"];
// 本地兜底榜单：第三方 60s API 整体不可用时仍能展示热门推荐，点击照常走搜索
var HOT_FALLBACK = {
  douban_movie_weekly: ["肖申克的救赎", "霸王别姬", "阿甘正传", "泰坦尼克号", "千与千寻", "这个杀手不太冷", "辛德勒的名单", "美丽人生", "星际穿越", "楚门的世界"],
  douban_tv_chinese: ["琅琊榜", "庆余年", "甄嬛传", "大明王朝1566", "武林外传", "狂飙", "三体", "山海情", "父母爱情", "潜伏"],
  douban_tv_global: ["老友记", "权力的游戏", "请回答1988", "绝命毒师", "黑镜", "行尸走肉", "纸牌屋", "大西洋帝国", "怪奇物语", "迷失"],
  douban_show_chinese: ["快乐再出发", "一年一度喜剧大赛", "披荆斩棘", "乘风破浪", "王牌对王牌", "奔跑吧", "极限挑战", "歌手", "舌尖上的中国", "国家宝藏"],
  douban_show_global: ["老友记", "生活大爆炸", "摩登家庭", "周六夜现场", "Running Man", "荒野求生", "Top Gear", "吉米秀", "美国达人秀", "全美超模"],
  baidu_teleplay: ["庆余年", "狂飙", "三体", "繁花", "玫瑰的故事", "长月烬明", "与凤行", "狐妖小红娘", "墨雨云间", "永夜星河"]
};
function fallbackHotList(id) {
  var names = HOT_FALLBACK[id] || HOT_FALLBACK.douban_movie_weekly;
  return names.map(function (t, i) { return { title: t, cover: "", rating: "", rank: i + 1 }; });
}

// ---------- 桥接封装 ----------
function bridge() {
  return (typeof LeTVBridge !== "undefined") ? LeTVBridge : null;
}
function storeGet(key, def) {
  var b = bridge();
  if (!b) return def;
  try {
    var v = b.getPref(key);
    return (v === null || v === undefined || v === "") ? def : v;
  } catch (e) { return def; }
}
function storeSet(key, val) {
  var b = bridge();
  if (b) { try { b.setPref(key, val); } catch (e) {} }
}
// 播放偏好：smooth=播放优先（默认，稳），quality=画质优先，auto=按网络环境自动切换
function getPlayMode() {
  var v = storeGet("playMode", "smooth");
  return v === "quality" || v === "auto" ? v : "smooth";
}
// 实际采用的策略：auto 模式下，网络好→画质优先，网络差→播放优先
function resolveQualityFirst(forceNet) {
  var mode = getPlayMode();
  if (mode === "quality") return true;
  if (mode === "smooth") return false;
  return netProfile(!!forceNet).good;
}
// ---------- 弱网识别 ----------
// 优先用浏览器 Network Information API，原生桥接作为补充；结果缓存 30 秒，避免频繁跨桥查询
var _netProfileCache = null;
function netProfile(force) {
  var now = Date.now();
  if (!force && _netProfileCache && now - _netProfileCache.t < 30000) return _netProfileCache.v;
  var p = { weak: false, good: false, type: "", downlink: 0, rtt: 0, wifi: false, saveData: false, known: false };
  var c = navigator.connection || navigator.webkitConnection || navigator.mozConnection;
  if (c) {
    p.known = true;
    p.type = c.effectiveType || c.type || "";
    p.downlink = typeof c.downlink === "number" ? c.downlink : 0;  // Mbps
    p.rtt = typeof c.rtt === "number" ? c.rtt : 0;                  // ms
    p.saveData = !!c.saveData;
  }
  var b = bridge();
  if (b && typeof b.netQuality === "function") {
    try {
      var n = JSON.parse(b.netQuality());
      if (n && n.connected) {
        p.known = true;
        p.wifi = !!n.wifi;
        if (!p.type && n.type) p.type = n.type;
        // 原生链路带宽（Kbps）作为补充：WebView 常不提供 downlink/rtt，
        // 取浏览器估计与原生折算的较小值，避免把弱网乐观判成好网
        if (typeof n.kbps === "number" && n.kbps > 0 && n.kbps < 1000000) {
          var est = (n.kbps / 1024) * 0.6;  // 理论链路速率折算为可用带宽估计
          if (est > 0 && (!p.downlink || est < p.downlink)) p.downlink = est;
        }
      }
    } catch (e) {}
  }
  var t = (p.type || "").toLowerCase();
  p.weak = p.saveData || /slow-2g|2g|3g/.test(t) ||
           (p.downlink > 0 && p.downlink < 1.5) ||
           (p.rtt > 300) ||
           (!p.known && !p.wifi);
  // 好网判定比弱网更严格，留出中间地带做滞回，避免自适应在两个策略间频繁抖动
  p.good = !p.weak && !p.saveData &&
           (p.downlink === 0 || p.downlink >= 4) &&
           (p.rtt === 0 || p.rtt <= 150);
  _netProfileCache = { t: now, v: p };
  return p;
}
var _cbSeq = 0;
// 统一的 JS 回调包装：成功、异常、超时三条路径都会注销 window 上的函数，
// 避免旧版在失败路径遗漏 delete 导致长期运行后回调对象不断累积。
function _cbWrap(prefix, handle, timeoutMs) {
  var name = prefix + (++_cbSeq);
  var done = false;
  var timer = null;
  function detach() {
    if (timer !== null) { clearTimeout(timer); timer = null; }
    try { delete window[name]; } catch (e) { window[name] = undefined; }
  }
  function finish(text, err) {
    if (done) return;
    done = true;
    detach();
    handle(text, err);
  }
  window[name] = function (text) { finish(text, text ? null : "请求失败"); };
  if (timeoutMs > 0) timer = setTimeout(function () { finish(null, "请求超时"); }, timeoutMs + 1500);
  return {
    name: name,
    finish: finish,
    cancel: function () { if (!done) { done = true; detach(); } }   // 静默注销，不触发回调
  };
}

function httpGet(url, cb, timeout) {
  var b = bridge();
  if (!b) { cb(null, "桥接不可用"); return; }
  var ms = timeout || 15000;
  var h = _cbWrap("__letv_cb_", cb, ms);
  try { b.httpGet(url, h.name, ms); }
  catch (e) { h.finish(null, String(e)); }
}

// 个别源（红牛）的 CDN 会因 Java 网络栈的 TLS 指纹直接断开连接（Connection reset），
// 而 WebView 内核（Chromium）访问正常。这类源改走 XHR；原生已开启本地页跨域。
function httpGetWeb(url, cb, timeout) {
  var done = false;
  function finish(text, err) { if (done) return; done = true; cb(text, err); }
  try {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = timeout || 8000;
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      if (xhr.status >= 200 && xhr.status < 400) finish(xhr.responseText);
      else finish(null, "HTTP " + xhr.status);
    };
    xhr.onerror = function () { finish(null, "网络错误"); };
    xhr.ontimeout = function () { finish(null, "超时"); };
    xhr.send();
  } catch (e) { finish(null, String(e)); }
}

// 点播源统一入口：需要浏览器内核的源走 XHR，其余仍用更省流量的原生桥接
function vodHttpGet(url, cb, timeout) {
  if (/hongniuzy2\.com/i.test(url || "")) return httpGetWeb(url, cb, timeout);
  return httpGet(url, cb, timeout);
}

// 批量测速：调用原生并发探测，返回 {url:{ok,ms}}
// 注意：JS 侧兜底超时必须严格大于原生 probeUrls 的 budget，
// 否则 JS 先判超时、回调到达时已被注销，就会误报"测速失败"。
// 原生 budget 上限为 7000+1500=8500ms，这里留足余量到 13 秒以上。
function probeUrls(urls, cb, timeout) {
  var b = bridge();
  if (!b || typeof b.probeUrls !== "function") { cb(null); return; }
  var ms = timeout || 5000;
  var guard = Math.max(ms, 7000) + 4500;
  var h = _cbWrap("__letv_probe_", function (text, err) {
    if (err) { cb(null); return; }
    try { cb(text ? JSON.parse(text) : null); } catch (e) { cb(null); }
  }, guard);
  try { b.probeUrls(JSON.stringify(urls), h.name, ms); }
  catch (e) { h.finish(null, String(e)); }
}

// 快速择优探测：原生端在拿到第一条可达结果后，再等 graceMs 收集更快线路即回调
function probeUrlsFast(urls, cb, timeout, graceMs) {
  var b = bridge();
  if (b && typeof b.probeFirst === "function") {
    var ms = timeout || 2500;
    var grace = graceMs || 400;
    var h = _cbWrap("__letv_probe_", function (text, err) {
      if (err) { cb(null); return; }
      try { cb(text ? JSON.parse(text) : null); } catch (e) { cb(null); }
    }, ms + grace);
    try { b.probeFirst(JSON.stringify(urls), h.name, ms, grace); return; }
    catch (e) { h.cancel(); /* 旧版原生桥接不可用，静默注销后退回全量探测 */ }
  }
  probeUrls(urls, cb, timeout);
}

// 线路质量缓存：记下实测延迟，下次打开同一资源直接选线，不再等待探测
// v2 前缀：探测口径已改为读 64KB 测持续吞吐，换前缀让旧缓存自然失效，避免新旧口径混用
var LINE_CACHE_PREFIX = "lineQuality_v2_";
var LINE_CACHE_TTL = 2 * 60 * 60 * 1000;   // 网络状况变化快，缩短到 2 小时
function getLineQuality(url) {
  if (!url) return null;
  try {
    var o = JSON.parse(storeGet(LINE_CACHE_PREFIX + url, ""));
    if (o && typeof o.ms === "number" && Date.now() - (o.t || 0) < LINE_CACHE_TTL) return o;
  } catch (e) {}
  return null;
}
function setLineQuality(url, ms, ok, bytes) {
  if (!url) return;
  try { storeSet(LINE_CACHE_PREFIX + url, JSON.stringify({ ms: ms, ok: !!ok, bytes: bytes || 0, t: Date.now() })); } catch (e) {}
}

// 竞速请求：多个备用接口同时发，谁先拿到有效数据就用谁，忽略迟到的回调
function httpGetFirst(urls, cb, timeout, validate) {
  // 空候选列表时立刻回调试试失败，避免调用方一直等不到结果
  if (!urls || !urls.length) {
    if (typeof cb === "function") cb(null, "no candidate urls");
    return;
  }
  var settled = false;
  var pending = urls.length;
  urls.forEach(function (u) {
    httpGet(u, function (text, err) {
      if (settled) return;
      var ok = !!text && (!validate || validate(text));
      if (ok) { settled = true; cb(text); return; }
      if (--pending === 0) { settled = true; cb(null, err); }
    }, timeout || 8000);
  });
}

// 测速等级：fast=绿、slow=黄、very-slow=红；不可用频道不加任何标记
function speedLevel(ch) {
  if (!ch || ch._ok === undefined || typeof ch._ms !== "number") return "";
  if (!ch._ok) return "";
  if (ch._ms < SPEED_FAST_MS) return "fast";
  if (ch._ms < SPEED_SLOW_MS) return "slow";
  return "very-slow";
}
function speedLevelText(level) {
  return { fast: "快", slow: "慢", "very-slow": "极慢" }[level] || "";
}
// 解析 60s 榜单响应，统一成 {title, cover, rating, rank}
function parseHotList(text) {
  var json = typeof text === "string" ? JSON.parse(text) : text;
  var arr = json && json.data;
  if (!Array.isArray(arr)) return [];
  return arr.map(function (it, i) {
    return {
      title: (it.title || "").trim(),
      cover: it.cover_proxy || it.cover || "",
      rating: it.rating && it.rating > 0 ? String(it.rating) : "",
      rank: it.rank || (i + 1)
    };
  }).filter(function (x) { return x.title && x.cover; });
}

function toast(msg) {
  var t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
}

// ---------- 配置读写 ----------
function getVodSources() {
  var saved = null;
  try { saved = JSON.parse(storeGet("vodSources", "")); } catch (e) {}
  // 版本升级仅补齐一次新增的内置源；之后用户删除某源不会被反复加回
  if (storeGet("vodSourcesVer", "") !== VOD_SOURCES_VER || !Array.isArray(saved)) {
    saved = Array.isArray(saved) ? saved : DEFAULT_VOD.slice();
    DEFAULT_VOD.forEach(function (d) {
      if (!saved.some(function (s) { return s.url === d.url; })) saved.push(d);
    });
    storeSet("vodSources", JSON.stringify(saved));
    storeSet("vodSourcesVer", VOD_SOURCES_VER);
  }
  return saved;
}
function setVodSources(v) { storeSet("vodSources", JSON.stringify(v)); }
function getLiveSources() {
  var saved = null;
  try { saved = JSON.parse(storeGet("liveSources", "")); } catch (e) {}
  // 版本升级仅补齐一次新增源；之后用户删除某源不会被反复加回
  if (storeGet("liveSourcesVer", "") !== LIVE_SOURCES_VER || !Array.isArray(saved)) {
    saved = Array.isArray(saved) ? saved : DEFAULT_LIVE.slice();
    DEFAULT_LIVE.forEach(function (d) {
      if (!saved.some(function (s) { return s.url === d.url; })) saved.push(d);
    });
    storeSet("liveSources", JSON.stringify(saved));
    storeSet("liveSourcesVer", LIVE_SOURCES_VER);
  }
  if (!saved || !saved.length) return DEFAULT_LIVE;
  // 迁移：把旧的 iptv-org 远程源（慢）替换为内置可用源（秒开）
  var migrated = saved.map(function (s) {
    if (/iptv-org\.github\.io\/iptv\/(countries\/cn|languages\/zho|categories\/news)\.m3u/.test(s.url || "")) {
      var key = s.url.indexOf("/cn.m3u") >= 0 ? "cn" : (s.url.indexOf("/zho.m3u") >= 0 ? "zho" : "news");
      var d = (typeof BUILTIN_LIVE !== "undefined") ? BUILTIN_LIVE[key] : null;
      if (d) return { name: d.name, url: "builtin://" + key };
    }
    return s;
  });
  var changed = migrated.some(function (s, i) { return s.url !== saved[i].url; });
  if (changed) setLiveSources(migrated);
  return migrated;
}
function setLiveSources(v) { storeSet("liveSources", JSON.stringify(v)); }

// ---------- 收藏数据（影片 / 频道分开，支持自建文件夹） ----------
var FAV_KEY = "favData_v1";
var FAV_DEFAULT_VOD = "fav_vod_default";
var FAV_DEFAULT_LIVE = "fav_live_default";
function defaultFavData() {
  return {
    folders: [
      { id: FAV_DEFAULT_VOD, name: "默认收藏", type: "vod", builtin: true },
      { id: FAV_DEFAULT_LIVE, name: "默认收藏", type: "live", builtin: true }
    ],
    items: []
  };
}
function getFavData() {
  var d = null;
  try { d = JSON.parse(storeGet(FAV_KEY, "")); } catch (e) {}
  if (!d || !Array.isArray(d.folders) || !Array.isArray(d.items)) d = defaultFavData();
  var base = defaultFavData();
  base.folders.forEach(function (f) {
    var has = d.folders.some(function (x) { return x.id === f.id; });
    if (!has) d.folders.push(f);
  });
  return d;
}
function saveFavData(d) { storeSet(FAV_KEY, JSON.stringify(d)); }

// 播放历史：按影片/频道去重，只保留最近若干条，本地持久化
var HISTORY_KEY = "history_v1";
var HISTORY_MAX = 80;
function getHistoryData() {
  var d = { items: [] };
  try {
    var raw = JSON.parse(storeGet(HISTORY_KEY, ""));
    if (raw && Array.isArray(raw.items)) d.items = raw.items;
  } catch (e) {}
  return d;
}
function saveHistoryData(d) { storeSet(HISTORY_KEY, JSON.stringify(d)); }
function fmtHistoryTime(t) {
  if (!t) return "";
  var d = new Date(t), now = new Date();
  var hm = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  if (d.toDateString() === now.toDateString()) return "今天 " + hm;
  if (d.toDateString() === new Date(now.getTime() - 86400000).toDateString()) return "昨天 " + hm;
  return (d.getMonth() + 1) + "/" + d.getDate() + " " + hm;
}
function favKeyForVod(v) {
  return "vod|" + (v._source || "") + "|" + (v.id || "") + "|" + (v.name || "");
}
function favKeyForLive(ch, srcUrl) {
  return "live|" + (srcUrl || "") + "|" + ((ch && (ch.u || ch.url)) || "") + "|" + ((ch && (ch.t || ch.title)) || "");
}
function findFav(key) {
  var d = getFavData();
  for (var i = 0; i < d.items.length; i++) if (d.items[i].key === key) return d.items[i];
  return null;
}
function favKeyMap() {
  var keys = {};
  getFavData().items.forEach(function (i) { keys[i.key] = true; });
  return keys;
}
function saveFavItem(type, item, folderId) {
  var d = getFavData();
  var found = null;
  d.items.forEach(function (x) { if (x.key === item.key) found = x; });
  if (found) {
    found.folder = folderId;
    found.title = item.title || found.title;
    found.pic = item.pic || found.pic;
    found.meta = item.meta || found.meta;
    found.payload = item.payload || found.payload;
    found.t = Date.now();
  } else {
    d.items.push({
      key: item.key, type: type, folder: folderId,
      title: item.title || "未命名", pic: item.pic || "", meta: item.meta || "",
      payload: item.payload || {}, t: Date.now()
    });
  }
  saveFavData(d);
}

// ---------- Apple CMS 解析 ----------
function parseVodList(json) {
  if (!json || typeof json !== "object") return [];
  var list = json.list;
  if (!Array.isArray(list)) {
    for (var k in json) { if (Array.isArray(json[k])) { list = json[k]; break; } }
  }
  if (!Array.isArray(list)) return [];
  return list.map(function (v) {
    return {
      id: v.vod_id,
      name: v.vod_name || v.name || "未命名",
      pic: v.vod_pic || v.pic || "",
      remarks: v.vod_remarks || v.remarks || "",
      year: v.vod_year || v.year || "",
      type: v.vod_class || v.type || "",
      desc: v.vod_content || v.des || "",
      playUrl: v.vod_play_url || v.play_url || "",
      from: v.vod_play_from || v.play_from || ""
    };
  });
}

// 部分源的播放地址是 HTML 播放页而非直链，转成真实 HLS 清单，避免自动择优误选网页
function normalizeVodUrl(url) {
  // 红牛：https://hn.bfvvs.com/play/XXXX  →  .../play/XXXX/index.m3u8
  if (/^https?:\/\/[^/]*bfvvs\.com\/play\/[^/?#]+\/?$/i.test(url)) {
    return url.replace(/\/+$/, "") + "/index.m3u8";
  }
  return url;
}

// 解析播放地址
// Apple CMS 格式：vod_play_from = "线路1$$线路2"，vod_play_url = "第1集$url#...$$第1集$url2#..."
function parsePlayUrl(raw, fromStr) {
  var result = [];   // [{from, episodes:[{title,url}]}]
  if (!raw) return result;
  raw = String(raw);
  var froms = fromStr ? String(fromStr).split("$$") : [];
  // 红牛等源用逗号分隔线路名（hnyun,hnm3u8），而地址用 $$ 分段，按逗号拆开以正确显示线路
  if (froms.length === 1 && froms[0].indexOf(",") > 0) froms = froms[0].split(",");
  var blocks = raw.split("$$");
  // 若 from 段数与线路段数一致，逐一对应；否则合并处理
  var useFromMap = froms.length === blocks.length && blocks.length > 1;
  blocks.forEach(function (block, bi) {
    var from = useFromMap ? froms[bi] : (blocks.length > 1 ? froms[0] || ("线路" + (bi + 1)) : (froms[0] || ""));
    var eps = [];
    block.split("#").forEach(function (ep) {
      var p = ep.split("$");
      if (p.length >= 2 && /^https?:\/\//i.test(p[p.length - 1])) {
        eps.push({ title: p.slice(0, -1).join("$") || ("第" + (eps.length + 1) + "集"), url: normalizeVodUrl(p[p.length - 1]) });
      } else if (/^https?:\/\//i.test(ep)) {
        eps.push({ title: "播放" + (eps.length + 1), url: normalizeVodUrl(ep) });
      }
    });
    if (eps.length) result.push({ from: from || ("线路" + (bi + 1)), episodes: eps });
  });
  return result;
}

// ---------- m3u 解析 ----------
function parseM3u(text, baseUrl) {
  var channels = [];
  var pending = null;
  String(text).split(/\r?\n/).forEach(function (raw) {
    var line = raw.trim();
    if (!line) return;
    if (line.toUpperCase().indexOf("#EXTINF") === 0) {
      var comma = line.indexOf(",");
      var title = comma >= 0 ? line.substring(comma + 1).trim() : "";
      var logoMatch = line.match(/tvg-logo="([^"]*)"/);
      var groupMatch = line.match(/group-title="([^"]*)"/);
      pending = { title: title.replace(/^"|"$/g, ""), logo: logoMatch ? logoMatch[1] : "", group: groupMatch ? groupMatch[1] : "" };
      return;
    }
    if (line.charAt(0) === "#") return;
    var url = line;
    if (!/^https?:\/\//i.test(url) && baseUrl) {
      try { url = new URL(url, baseUrl).href; } catch (e) {}
    }
    var ch = pending || { title: "", logo: "", group: "" };
    ch.url = url;
    if (/^https?:\/\//i.test(url)) channels.push(ch);
    pending = null;
  });
  return channels;
}

// ---------- 应用状态 ----------
var App = {
  page: "home",
  vodSources: [],
  activeSources: {},        // name -> bool
  searchCache: [],          // 全部搜索结果
  _searchSeq: 0,            // 搜索版本号：防止旧搜索回调覆盖新结果
  _searchMem: {},           // 近期搜索结果缓存，重复搜索秒出
  _searchMemMax: 30,        // 缓存条数上限，避免长时间使用后内存无限膨胀
  _searchCtx: null,         // 当前搜索上下文：关键词/启用源/页码/各源是否耗尽，供真实翻页使用
  _filterTimer: null,       // 直播筛选防抖定时器
  pageIdx: 1,
  hotTab: HOT_LIST_TABS[0].id,
  _hotSeq: 0,
  currentDetail: null,
  _detailSeq: 0,            // 详情页版本号：防止自动测速回调覆盖用户手动选择
  playLines: [],
  liveSources: [],
  liveChannels: [],         // 所有直播源合并后的频道（去重）
  liveRenderLimit: LIVE_RENDER_STEP,  // 当前渲染上限，点“加载更多”递增
  _liveRendered: [],        // 本轮实际渲染的频道，测速只覆盖这些
  currentLive: null,
  _liveLoadSeq: 0,          // 频道合并加载版本号：防止旧回调覆盖
  _liveSpeedSeq: 0,         // 分批测速版本号：切走/重新进入时终止旧批次
  _liveIndex: {},           // URL → 频道对象索引，测速命中 O(1)，避免每批 O(n×m) 线性查找
  _liveBgTimer: null,       // 10 分钟后台复测定时器
  _liveAutoDone: false,     // 本次进入会话是否已跑过首轮自动测速
  currentPlayUrl: "",       // 当前播放地址，供原生端全屏投屏读取
  favType: "vod",           // 收藏页当前分栏：vod=影片 / live=频道
  favFolderSel: { vod: "all", live: "all" },
  historyFilter: "all",     // 历史页当前分栏：all / vod / live
  hls: null,
  _autoStable: false,       // 自适应模式：当前播放是否已达到"稳定"并开启网络自适应
  _autoStableTimer: null,   // 稳定观察计时器
  _onWaiting: null,         // 观察期内的缓冲中断监听

  init: function () {
    this.vodSources = getVodSources();
    this.liveSources = getLiveSources();
    // 默认全部源启用
    this.vodSources.forEach(function (s) {
      var k = "src_vod_" + s.url;
      var v = storeGet(k, "1");
      App.activeSources[s.url] = (v === "1");
    });
    this.renderSourceChips();
    this.renderSettings();
    this.showHomeDefault();
    this.renderFavPage();
    // 首次启动强制展示免责声明，同意后才可使用
    if (storeGet("disclaimerAccepted", "") !== "1") this.showDisclaimer(false);
    // 大屏横屏版（bigscreen flavor）：启用 TV 遥控器焦点导航
    this.tvInit();
  },

  // ---------- 免责声明 ----------
  showDisclaimer: function (fromSettings) {
    this._disclaimerFromSettings = !!fromSettings;
    var mask = document.getElementById("disclaimerMask");
    var exitBtn = document.getElementById("disclaimerExit");
    if (exitBtn) exitBtn.textContent = fromSettings ? "关闭" : "不同意并退出";
    if (mask) mask.classList.add("show");
    if (this.tvActive) { this.tvFocusEl = null; this.tvFocusDefaultSoon(60); }
  },

  acceptDisclaimer: function () {
    storeSet("disclaimerAccepted", "1");
    var mask = document.getElementById("disclaimerMask");
    if (mask) mask.classList.remove("show");
    if (!this._disclaimerFromSettings) toast("已同意免责声明，欢迎使用");
    if (this.tvActive) { this.tvFocusEl = null; this.tvFocusDefaultSoon(80); }
  },

  declineDisclaimer: function () {
    var mask = document.getElementById("disclaimerMask");
    if (mask) mask.classList.remove("show");
    // 首次启动拒绝 → 退出应用；已同意后从设置查看 → 仅关闭
    if (!this._disclaimerFromSettings && storeGet("disclaimerAccepted", "") !== "1") {
      var b = bridge();
      if (b && typeof b.exitApp === "function") { try { b.exitApp(); } catch (e) {} }
      else if (typeof window.close === "function") { window.close(); }
    }
  },

  go: function (page) {
    // 切到任意其它页面即停止当前播放（含直播 ↔ 点播互切），避免后台继续出声
    if (page !== this.page) this.stopPlayback();
    // 离开直播页：终止进行中的分批测速与后台复测，避免后台无谓耗电/抢网
    if (page !== "live") this._stopLiveSpeed();
    // 回首页默认展示榜单推荐，而不是上次搜索结果
    if (page === "home") this.showHomeDefault();
    this.page = page;
    document.querySelectorAll(".page").forEach(function (p) { p.classList.remove("active"); });
    var el = document.getElementById("page-" + page);
    if (el) el.classList.add("active");
    document.querySelectorAll("#tabbar .tab").forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-tab") === page);
    });
    if (page === "settings") this.renderSettings();
    if (page === "live") { this.enterLive(); this.refreshFavIndicators(); }
    if (page === "fav") this.renderFavPage();
    if (page === "history") this.renderHistory();
    window.scrollTo(0, 0);
    if (this.tvActive) this.tvOnPageChange();
  },

  // 系统返回键：页面全靠 JS 切换，WebView 历史栈始终为空，
  // 因此由这里决定是否消费返回键。true=已处理，false=交给原生退出应用。
  handleBack: function () {
    var mask = document.getElementById("disclaimerMask");
    if (mask && mask.classList.contains("show")) {
      if (storeGet("disclaimerAccepted", "") !== "1") {
        // 首次启动的免责声明不可绕过：返回等同"不同意并退出"
        var b = bridge();
        if (b && typeof b.exitApp === "function") { try { b.exitApp(); } catch (e) {} }
      } else {
        // 已同意后从设置里查看，返回只需关闭弹窗
        mask.classList.remove("show");
      }
      return true;
    }
    if (this.page !== "home") { this.go("home"); return true; }
    return false;
  },

  // 停止当前所有播放（页面切换 / 切到后台时调用）
  stopPlayback: function () {
    this.currentPlayUrl = "";
    clearTimeout(this._playTimer);
    this._stopNetWatch();
    if (this.softActive) {
      this.softActive = false;
      this._softUrl = "";
      var bs = bridge();
      if (bs && typeof bs.softStop === "function") { try { bs.softStop(); } catch (e) {} }
    }
    if (this._onPlaying && this._playingVideo) {
      try { this._playingVideo.removeEventListener("playing", this._onPlaying); } catch (e) {}
    }
    if (this._onVideoError && this._playingVideo) {
      try { this._playingVideo.removeEventListener("error", this._onVideoError); } catch (e) {}
    }
    this._onVideoError = null;
    this._onPlaying = null;
    this._playingVideo = null;
    if (this.hls) { try { this.hls.destroy(); } catch (e) {} this.hls = null; }
    stopPlayer(document.getElementById("player"));
    stopPlayer(document.getElementById("livePlayer"));
    var p1 = document.getElementById("playerHint");
    if (p1) { p1.textContent = "选择剧集开始播放"; p1.style.display = "flex"; }
    var p2 = document.getElementById("livePlayerHint");
    if (p2) { p2.textContent = "选择频道开始播放"; p2.style.display = "flex"; }
  },

  renderSourceChips: function () {
    var box = document.getElementById("sourceChips");
    box.innerHTML = "";
    var self = this;
    this.vodSources.forEach(function (s) {
      var c = document.createElement("div");
      c.className = "chip" + (self.activeSources[s.url] ? " active" : "");
      c.textContent = s.name;
      c.onclick = function () {
        self.activeSources[s.url] = !self.activeSources[s.url];
        storeSet("src_vod_" + s.url, self.activeSources[s.url] ? "1" : "0");
        self.renderSourceChips();
      };
      box.appendChild(c);
    });
  },

  // 首页默认视图：影视榜单推荐（与电脑版同款榜单）
  showHomeDefault: function () {
    var hot = document.getElementById("hotRecommend");
    var results = document.getElementById("searchResults");
    var status = document.getElementById("homeStatus");
    var more = document.getElementById("loadMoreWrap");
    if (hot) hot.style.display = "block";
    if (results) results.innerHTML = "";
    if (more) more.style.display = "none";
    if (status) { status.textContent = "输入关键词搜索其他资源"; status.style.display = "block"; }
    this.renderHotTabs();
    this.loadHotList(this.hotTab);
  },

  renderHotTabs: function () {
    var box = document.getElementById("hotTabs");
    if (!box) return;
    var self = this;
    box.innerHTML = "";
    HOT_LIST_TABS.forEach(function (t) {
      var b = document.createElement("button");
      b.className = "hot-tab" + (self.hotTab === t.id ? " active" : "");
      b.textContent = t.label;
      b.onclick = function () {
        if (self.hotTab === t.id) return;
        self.hotTab = t.id;
        self.renderHotTabs();
        self.loadHotList(t.id);
      };
      box.appendChild(b);
    });
  },

  loadHotList: function (id) {
    var grid = document.getElementById("hotGrid");
    var status = document.getElementById("hotStatus");
    if (!grid || !HOT_LIST_PATHS[id]) return;
    var seq = ++this._hotSeq;
    var cacheKey = "hotList_" + id;
    var cached = storeGet(cacheKey, "");
    var shownCached = false;
    if (cached) {
      try {
        var o = JSON.parse(cached);
        if (o && o.items && o.items.length) {
          this.renderHotGrid(o.items);
          shownCached = true;
          // 半小时内直接复用缓存，回首页不再重复联网
          if (o.t && Date.now() - o.t < 30 * 60 * 1000) {
            if (status) status.style.display = "none";
            return;
          }
          if (status) { status.textContent = "正在更新榜单…"; status.style.display = "block"; }
        }
      } catch (e) {}
    }
    if (!shownCached) {
      grid.innerHTML = "";
      if (status) { status.textContent = "榜单加载中…"; status.style.display = "block"; }
    }
    var self = this;
    // 两个备用域名同时请求，先返回者胜出，避免第一个域名卡住时串行等待
    var urls = HOT_API_BASES.map(function (base) { return base + HOT_LIST_PATHS[id]; });
    httpGetFirst(urls, function (text) {
      if (seq !== self._hotSeq) return;
      var list = [];
      try { list = parseHotList(text); } catch (e) {}
      if (list.length) {
        var items = list.slice(0, 16);
        storeSet(cacheKey, JSON.stringify({ t: Date.now(), items: items }));
        self.renderHotGrid(items);
        if (status) status.style.display = "none";
      } else if (!shownCached) {
        // API 整体不可用时用本地榜单兜底，首页不再是空白
        self.renderHotGrid(fallbackHotList(id));
        if (status) { status.textContent = "榜单暂不可用，显示本地推荐"; status.style.display = "block"; }
      }
    }, 8000, function (t) {
      try { return Array.isArray(JSON.parse(t).data); } catch (e) { return false; }
    });
  },

  renderHotGrid: function (list) {
    var grid = document.getElementById("hotGrid");
    if (!grid) return;
    var self = this;
    grid.innerHTML = "";
    list.forEach(function (it) {
      var card = document.createElement("div");
      card.className = "card hot-card";
      var img = '<img src="' + escAttr(it.cover) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'flex\'"><div class="ph" style="display:none">▶</div>';
      card.innerHTML = '<div class="poster">' + img + '</div>' +
        '<div class="title">' + escHtml(it.title) + '</div>' +
        '<div class="meta">No.' + it.rank + (it.rating ? " · ★" + escHtml(it.rating) : "") + '</div>';
      card.onclick = function () {
        document.getElementById("searchInput").value = it.title;
        self.doSearch();
      };
      grid.appendChild(card);
    });
  },

  doSearch: function () {
    var kw = document.getElementById("searchInput").value.trim();
    if (!kw) { toast("请输入关键词"); return; }
    var active = this.vodSources.filter(function (s) { return App.activeSources[s.url]; });
    if (!active.length) { toast("请至少启用一个点播源"); return; }
    this.pageIdx = 1;
    var status = document.getElementById("homeStatus");
    var hot = document.getElementById("hotRecommend");
    if (hot) hot.style.display = "none";
    var seq = ++this._searchSeq;
    var self = this;
    // 本次搜索上下文：加载更多按 pg 拉取真实下一页，而不是对已有结果切片
    var ctx = {
      kw: kw, active: active, page: 1, seq: seq, busy: false,
      exhausted: active.map(function () { return false; })
    };
    this._searchCtx = ctx;
    var cacheKey = kw + "|" + active.map(function (s) { return s.url; }).join(",");
    var hit = this._searchMem[cacheKey];
    var fromCache = false;
    var fresh = [];   // 后台刷新的结果单独收集，完成后整体替换，避免与缓存叠加成重复条目
    if (hit && Date.now() - hit.t < 10 * 60 * 1000) {
      // 最近搜过：立即显示结果，后台仍静默刷新
      this.searchCache = hit.list.slice();
      fromCache = true;
      this.renderResults();
      status.textContent = "已显示缓存结果，正在更新…";
      status.style.display = "block";
    } else {
      this.searchCache = [];
      status.textContent = "搜索中...";
      status.style.display = "block";
      document.getElementById("searchResults").innerHTML = "";
    }
    document.getElementById("loadMoreWrap").style.display = "none";
    var done = 0;
    active.forEach(function (src, si) {
      var url = src.url.replace(/\/+$/, "") + "?ac=videolist&wd=" + encodeURIComponent(kw) + "&pg=1";
      vodHttpGet(url, function (text) {
        if (seq !== self._searchSeq) return;
        done++;
        if (text) {
          try {
            var json = typeof text === "string" ? JSON.parse(text) : text;
            var list = parseVodList(json);
            list.forEach(function (v) { v._source = src.name; });
            if (fromCache) fresh = fresh.concat(list);
            else self.searchCache = self.searchCache.concat(list);
            // 记录各源是否还有下一页，供加载更多精确停止
            var pc = parseInt(json.pagecount, 10);
            if ((pc > 0 && pc <= 1) || !list.length) ctx.exhausted[si] = true;
          } catch (e) { ctx.exhausted[si] = true; }
        } else {
          ctx.exhausted[si] = true;
        }
        // 每个源返回就立即渲染，先到的结果不用等慢源（最长 8 秒）
        if (!fromCache) self.renderResults();
        if (done === active.length) {
          if (fromCache) {
            // 缓存命中时只展示缓存；刷新结果整体替换，绝不叠加
            if (fresh.length) { self.searchCache = fresh; self.renderResults(); }
            status.textContent = fresh.length ? "" : "已显示缓存结果（更新失败）";
            status.style.display = fresh.length ? "none" : "block";
          } else if (!self.searchCache.length) {
            status.textContent = "没有找到结果";
            status.style.display = "block";
          } else {
            status.style.display = "none";
          }
          self._searchMem[cacheKey] = { t: Date.now(), list: self.searchCache.slice() };
          // 超出上限时淘汰最早写入的条目，保持内存占用有界
          var memKeys = Object.keys(self._searchMem);
          if (memKeys.length > self._searchMemMax) {
            memKeys.sort(function (a, b) { return self._searchMem[a].t - self._searchMem[b].t; });
            for (var m = 0; m < memKeys.length - self._searchMemMax; m++) delete self._searchMem[memKeys[m]];
          }
        } else if (!fromCache && self.searchCache.length) {
          status.textContent = "搜索中…已找到 " + self.searchCache.length + " 条";
          status.style.display = "block";
        }
      }, 8000);
    });
  },

  // 真实翻页：按当前关键词/启用源向各源请求 pg=下一页，去重后追加
  loadMore: function () {
    var ctx = this._searchCtx;
    if (!ctx || ctx.busy || !ctx.exhausted.some(function (x) { return !x; })) return;
    var seq = ctx.seq;
    if (seq !== this._searchSeq) return;
    ctx.busy = true;
    this.renderResults();
    var self = this;
    var next = ctx.page + 1;
    var status = document.getElementById("homeStatus");
    if (status) { status.textContent = "加载第 " + next + " 页…"; status.style.display = "block"; }
    var done = 0;
    var added = 0;
    ctx.active.forEach(function (src, si) {
      if (ctx.exhausted[si]) { done++; return; }
      var url = src.url.replace(/\/+$/, "") + "?ac=videolist&wd=" + encodeURIComponent(ctx.kw) + "&pg=" + next;
      vodHttpGet(url, function (text) {
        if (seq !== self._searchSeq) return;
        done++;
        if (text) {
          try {
            var json = typeof text === "string" ? JSON.parse(text) : text;
            var list = parseVodList(json);
            var pc = parseInt(json.pagecount, 10);
            if (!list.length || (pc > 0 && next >= pc)) ctx.exhausted[si] = true;
            // 按 源+影片ID/名称 去重，忽略不分页源重复返回的首页内容
            var exist = {};
            self.searchCache.forEach(function (v) { exist[v._source + "|" + (v.vod_id || v.name)] = 1; });
            list.forEach(function (v) {
              v._source = src.name;
              var k = src.name + "|" + (v.vod_id || v.name);
              if (!exist[k]) { exist[k] = 1; self.searchCache.push(v); added++; }
            });
          } catch (e) { ctx.exhausted[si] = true; }
        } else {
          ctx.exhausted[si] = true;
        }
        if (done === ctx.active.length) {
          ctx.busy = false;
          if (added > 0) { ctx.page = next; self.pageIdx = next; }
          self.renderResults();
          if (status) status.style.display = "none";
        }
      }, 8000);
    });
  },

  renderResults: function () {
    var grid = document.getElementById("searchResults");
    // 真实分页：searchCache 已是按页累积的结果，直接全部渲染
    var slice = this.searchCache;
    var self = this, favKeys = favKeyMap();
    grid.innerHTML = "";
    var frag = document.createDocumentFragment();
    slice.forEach(function (v) {
      var card = document.createElement("div");
      card.className = "card";
      var poster = v.pic
        ? '<img src="' + escAttr(v.pic) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'flex\'"><div class="ph" style="display:none">▶</div>'
        : '<div class="ph">▶</div>';
      card.innerHTML = '<div class="poster">' + poster + '</div>' +
        '<div class="title">' + escHtml(v.name) + '</div>' +
        '<div class="meta">' + escHtml(v._source) + (v.remarks ? " · " + escHtml(v.remarks) : "") + '</div>';
      var fk = favKeyForVod(v), faved = !!favKeys[fk];
      var star = document.createElement("span");
      star.className = "fav-star" + (faved ? " on" : "");
      star.textContent = faved ? "★" : "☆";
      star.setAttribute("data-favkey", fk);
      star.onclick = function (e) {
        e.stopPropagation();
        self.openFavDialog("vod", {
          key: fk, title: v.name || "未命名", pic: v.pic || "",
          meta: v._source || "", payload: { v: v }
        });
      };
      card.querySelector(".poster").appendChild(star);
      card.onclick = function () { self.openDetail(v); };
      frag.appendChild(card);
    });
    grid.appendChild(frag);
    var more = document.getElementById("loadMoreWrap");
    var ctx = this._searchCtx;
    var canMore = ctx
      ? (!ctx.busy && ctx.exhausted.some(function (x) { return !x; }))
      : (this.searchCache.length > 60);
    more.style.display = canMore ? "block" : "none";
  },

  openDetail: function (v, resume) {
    this.currentDetail = v;
    this._currentLineIdx = 0;
    this._currentEpIdx = -1;
    this._autoSwitchCount = 0;
    this.go("detail");
    var info = document.getElementById("detailInfo");
    info.innerHTML = '<h2>' + escHtml(v.name) + '</h2>' +
      '<div class="tags">' + escHtml(v.type) + ' ' + escHtml(v.year) + ' · ' + escHtml(v._source) + '</div>' +
      '<div class="desc">' + escHtml(stripTags(v.desc).substring(0, 200)) + '</div>';
    this.refreshFavIndicators();
    this.playLines = parsePlayUrl(v.playUrl, v.from);
    var video = document.getElementById("player");
    stopPlayer(video);
    if (this.hls) { this.hls.destroy(); this.hls = null; }
    document.getElementById("playerHint").style.display = "flex";
    document.getElementById("playerHint").textContent = "正在检测最佳线路…";
    // 并发探测各线路，自动选连通性最好的线路播放
    var seq = ++this._detailSeq;
    this.renderEpisodeTabs();
    // 播放历史恢复：直接定位到记录的线路/剧集，跳过自动择优，避免异步探测覆盖恢复结果
    if (resume && resume.url) {
      var li = -1, ei = -1;
      for (var i = 0; i < this.playLines.length && li < 0; i++) {
        var eps = this.playLines[i].episodes || [];
        for (var j = 0; j < eps.length; j++) {
          if (eps[j].url === resume.url) { li = i; ei = j; break; }
        }
      }
      if (li >= 0) {
        this.selectLine(li);
        this._currentEpIdx = ei;
        var ebs = document.querySelectorAll("#episodeList button");
        if (ebs[ei]) ebs[ei].classList.add("active");
        this.playVideo(resume.url, document.getElementById("player"), "playerHint");
        return;
      }
    }
    if (this.playLines.length) this.autoPickBestLine(seq);
  },

  // 打开资源后自动选最快可达线路：缓存命中直接起播，否则首条可达即起播（不再等全部探测）
  autoPickBestLine: function (seq) {
    var self = this;
    var lines = this.playLines || [];
    if (!lines.length) return;
    var urls = lines.map(function (l) {
      return l.episodes && l.episodes[0] ? l.episodes[0].url : "";
    });
    var chosen = -1, chosenMs = 1e9;
    // 用显式"是否已真正起播"状态替代旧的 chosenAt 1.5s 时间窗口：
    // 时间窗口只是"用户还没等太久"的近似，慢起播源常在数秒后才真正 playing，
    // 窗口一过就错过更优线路。linePlaying 由 playing 事件置位，真实反映起播状态；
    // autoSwitchLeft 兜底防止极端情况下反复换线。
    var linePlaying = false, onLinePlaying = null, autoSwitchLeft = 2;
    function clearLinePlaying() {
      var v0 = document.getElementById("player");
      if (v0 && onLinePlaying) { try { v0.removeEventListener("playing", onLinePlaying); } catch (e) {} }
      onLinePlaying = null;
      linePlaying = false;
    }

    function saveProbe(res) {
      if (!res) return;
      urls.forEach(function (u, i) {
        var r = res[u];
        if (r) setLineQuality(u, r.ms, r.ok, r.bytes);
      });
    }
    function bestFrom(res) {
      // ms 现为下载 64KB 实测耗时：耗时越短＝持续吞吐越高，直接按它择优即可
      var best = -1, ms = 1e9;
      if (res) {
        urls.forEach(function (u, i) {
          var r = res[u];
          if (!r) return;
          var v = r.ok ? r.ms : 99999;
          if (v >= 99999) return;
          if (v < ms) { ms = v; best = i; }
        });
      }
      return { idx: best, ms: ms };
    }
    function start(idx, note) {
      // 用户已手动改选线路/剧集，或已离开详情页 → 放弃自动播放
      if (self._detailSeq !== seq || self.page !== "detail") return;
      var line = self.playLines[idx];
      var ep = line && line.episodes && line.episodes[0];
      if (!ep) return;
      chosen = idx;
      chosenMs = note && note.indexOf("ms") >= 0 ? parseInt(note, 10) || 1e9 : 1e9;
      // 每次选线重置起播标记：绑定一次性 playing 监听，真正起播才锁定线路。
      // 慢源数秒后才起播期间，linePlaying 保持 false，仍可被探测到的更优线路替换。
      clearLinePlaying();
      var pv = document.getElementById("player");
      if (pv) {
        onLinePlaying = function () {
          linePlaying = true;      // 粘滞：一旦起播就锁定，后续探测不再打断用户观看
          var pv2 = document.getElementById("player");
          if (pv2) { try { pv2.removeEventListener("playing", onLinePlaying); } catch (e) {} }
        };
        try { pv.addEventListener("playing", onLinePlaying); } catch (e) {}
      }
      self.selectLine(idx);
      self._currentEpIdx = 0;
      var list = document.getElementById("episodeList");
      if (list && list.children.length) list.children[0].classList.add("active");
      self.playVideo(ep.url, document.getElementById("player"), "playerHint");
      var br = bridge();
      if (br && typeof br.toast === "function") {
        br.toast("已自动选择：" + line.from);
      }
    }

    // 只有一条线路时无需等待探测，立即播放
    if (lines.length === 1) {
      var q = getLineQuality(urls[0]);
      start(0, q && q.ok ? q.ms + "ms" : "");
      return;
    }

    // 用历史实测结果秒选线路：缓存全部命中就直接播，部分命中先用最快缓存起播并后台校正
    var qualities = urls.map(getLineQuality);
    var cachedCount = qualities.filter(function (q) { return !!q; }).length;
    if (cachedCount) {
      var bestCached = -1, cachedMs = 1e9;
      qualities.forEach(function (q, i) {
        if (!q || !q.ok) return;
        if (q.ms < cachedMs) { cachedMs = q.ms; bestCached = i; }
      });
      var hint = document.getElementById("playerHint");
      if (hint) hint.textContent = "连接中…";
      start(bestCached >= 0 ? bestCached : 0, bestCached >= 0 ? cachedMs + "ms（缓存）" : "");
      if (cachedCount === lines.length) return;  // 全部有效缓存，不必再探测
    }

    // 无缓存/部分缓存：原生并发探测，首条可达后只再等 400ms 收集更快线路
    // 弱网首包更慢，探测窗口适度放宽，避免把"慢但可用"的线路误判为死线
    var probeTimeout = netProfile().weak ? 4000 : 3000;
    probeUrlsFast(urls, function (res) {
      if (self._detailSeq !== seq || self.page !== "detail") return;
      saveProbe(res);
      var b = bestFrom(res);
      if (b.idx < 0) { if (chosen < 0) start(0, ""); return; }
      // 仅当"本次选线还没真正起播"时才无感改选到更优线路。
      // 不再用固定 1.5s 时间窗口近似——慢源数秒后才起播时窗口已过却仍未播放，
      // 会被误判为"用户已接受当前线路"。linePlaying 由 playing 事件置位，
      // 一旦起播即粘滞锁定，真正播放后绝不被后台探测打断。
      var v = document.getElementById("player");
      var notPlaying = !v || v.paused || v.readyState < 2;
      if (chosen >= 0 && b.idx !== chosen && (b.ms + 250 < chosenMs) &&
          !linePlaying && notPlaying && autoSwitchLeft > 0) {
        autoSwitchLeft--;
        start(b.idx, b.ms + "ms");
      } else if (chosen < 0) {
        start(b.idx, b.ms + "ms");
      }
    }, probeTimeout, 400);   // 深探测读 64KB 需要时间；首条可达后只多等 400ms 收集更快线路
  },

  renderEpisodeTabs: function () {
    var box = document.getElementById("episodeTabs");
    box.innerHTML = "";
    var self = this;
    this.playLines.forEach(function (line, i) {
      var b = document.createElement("button");
      b.textContent = line.from;
      b.className = (i === 0) ? "active" : "";
      b.onclick = function () { self._detailSeq++; self._autoSwitchCount = 0; self.selectLine(i); };
      box.appendChild(b);
    });
  },

  // 线路反复失败时，按历史实测质量挑一条次优线路（跳过当前线路）
  pickAlternativeLine: function () {
    var cur = this._currentLineIdx || 0;
    var epIdx = this._currentEpIdx >= 0 ? this._currentEpIdx : 0;
    var scored = [];
    (this.playLines || []).forEach(function (line, i) {
      if (i === cur) return;
      var ep = line.episodes && line.episodes[epIdx];
      if (!ep || !ep.url) return;
      var q = getLineQuality(ep.url);
      scored.push({ i: i, ms: q && q.ok ? q.ms : 1e8 });
    });
    scored.sort(function (a, b) { return a.ms - b.ms; });
    return scored.length ? scored[0].i : -1;
  },

  selectLine: function (idx) {
    this._currentLineIdx = idx;
    this._currentEpIdx = -1;
    document.querySelectorAll("#episodeTabs button").forEach(function (b, i) {
      b.classList.toggle("active", i === idx);
    });
    var line = this.playLines[idx];
    if (!line) return;
    var box = document.getElementById("episodeList");
    box.innerHTML = "";
    var self = this;
    line.episodes.forEach(function (ep, i) {
      var b = document.createElement("button");
      b.textContent = ep.title.length > 6 ? ep.title.substring(0, 6) : ep.title;
      b.title = ep.title;
      b.onclick = function () {
        self._detailSeq++;  // 用户手动选集，取消尚未完成的自动择优
        self._autoSwitchCount = 0;
        box.querySelectorAll("button").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        self._currentEpIdx = i;
        self.playVideo(ep.url, document.getElementById("player"), "playerHint");
      };
      box.appendChild(b);
    });
  },

  // 全屏时由原生滑动手势调用：当前资源是否有多集可切
  canSwitchEpisode: function () {
    if (this.page !== "detail" || !this.playLines || !this.playLines.length) return false;
    var line = this.playLines[this._currentLineIdx || 0];
    return !!(line && line.episodes && line.episodes.length > 1 && this._currentEpIdx >= 0);
  },

  // 全屏滑动统一入口：直播切频道、单片切影片、多集切剧集
  playAdjacent: function (delta) {
    if (this.page === "live") return this.playAdjacentChannel(delta);
    if (this.page === "detail") {
      if (this.canSwitchEpisode()) return this.playAdjacentEpisode(delta);
      return this.playAdjacentVod(delta);
    }
    return false;
  },

  // 当前是否处于原生视频全屏：WebView 全屏走 WebChromeClient.customView，
  // document.fullscreenElement 恒为空，必须优先问原生，否则全屏态判定永远为 false。
  isInFullscreen: function () {
    var b = bridge();
    if (b && typeof b.isFullscreen === "function") {
      try { return !!b.isFullscreen(); } catch (e) {}
    }
    return !!(document.fullscreenElement || document.webkitFullscreenElement
              || document.webkitCurrentFullScreenElement);
  },

  // 切源后个别机型会退出全屏，补一次请求
  keepFullscreen: function (video, wasFullscreen) {
    if (!wasFullscreen || !video) return;
    // 补进前先确认当前确实已不在全屏：原生判重避免重复请求导致 customView 状态混乱
    if (this.isInFullscreen()) return;
    try { if (typeof video.webkitEnterFullscreen === "function") video.webkitEnterFullscreen(); } catch (e) {}
  },

  // 当前正在播放的视频元素（点播/直播二选一），没有则 null。
  // 判定放宽：只要元素有播放源、未结束即可。旧版要求 readyState > 1，
  // 起播瞬间/缓冲中常处于 1，导致转横屏时 activeVideo 返回 null 而进全屏失败；
  // 全屏请求本身会等视频就绪，无需在这里提前卡就绪态。
  activeVideo: function () {
    var ids = ["player", "livePlayer"];
    for (var i = 0; i < ids.length; i++) {
      var v = document.getElementById(ids[i]);
      if (!v || v.ended) continue;
      var src = v.currentSrc || v.src || "";
      if (src && !v.paused) return v;         // 正在播放
      if (src && v.currentSrc) return v;      // 已加载源（缓冲中/起播中）
    }
    return null;
  },

  // 由原生物理方向监听/常驻对账调用：横屏进入全屏播放，竖屏退出全屏回竖屏
  autoFullscreen: function (enter) {
    if (enter) {
      if (document.fullscreenElement || document.webkitFullscreenElement
          || document.webkitCurrentFullScreenElement) return true;
      var brf = bridge();
      if (brf && typeof brf.isFullscreen === "function") {
        try { if (brf.isFullscreen()) return true; } catch (e) {}
      }
      var v = this.activeVideo();
      if (!v) return false;  // 没在播放就不全屏，避免浏览页面时转到横屏误入全屏
      // 重入保护：原生对账每 500ms 会调一次本方法，若上一次的重试链仍在跑，
      // 直接返回，避免叠加出多条 setTimeout 链导致重复请求与状态抖动。
      if (this._fsEntering) return false;
      var self = this;
      this._fsEntering = true;
      // webkitEnterFullscreen 在起播缓冲期常抛错；这里做有限次退避重试。
      // 任一环节一旦进入横屏方向不再满足，或真正进入全屏，立即释放标记。
      var release = function () { self._fsEntering = false; };
      var tryEnter = function (attempt) {
        if (self.isInFullscreen()) { release(); return true; }
        // 通知原生：本次进全屏由自动逻辑发起（横屏起播补进 / 对账补进），
        // 供 showCustomView 打"自动"标记——慢源数秒后才真正进全屏也能正确识别，
        // 竖屏时因此能自动退出。手动点播放器全屏不走 App.autoFullscreen，不会误标。
        var brMark = bridge();
        if (brMark && typeof brMark.markAutoFullscreenPending === "function") {
          try { brMark.markAutoFullscreenPending(); } catch (e) {}
        }
        // 重试期间用户已转回竖屏 / 已锁定：立即停止，避免竖屏下又被弹进全屏
        var brLand = bridge();
        if (brLand && typeof brLand.isLandscape === "function") {
          try { if (!brLand.isLandscape()) { release(); return false; } } catch (e) {}
        }
        var vv = self.activeVideo();
        if (!vv) { release(); return false; }
        try {
          if (typeof vv.webkitEnterFullscreen === "function") {
            vv.webkitEnterFullscreen();
            // 调用未抛错即视为成功发起；原生 onShowCustomView 会回调并置位全屏态。
            release();
            return true;
          }
        } catch (e) {}
        try {
          var p = (typeof vv.requestFullscreen === "function") ? vv.requestFullscreen()
                : (typeof vv.webkitRequestFullscreen === "function" ? vv.webkitRequestFullscreen() : null);
          if (p && typeof p.catch === "function") p.catch(function () {});
          if (p) { release(); return true; }
        } catch (e) {}
        if (attempt < 4) {
          setTimeout(function () { tryEnter(attempt + 1); }, 150 * (attempt + 1));
        } else {
          // 本轮重试耗尽，释放标记；原生常驻对账会在下一个周期再次发起，
          // 直到视频就绪后成功进入全屏——不再因单次窗口错过而永久失效。
          release();
        }
        return false;
      };
      return tryEnter(0);
    }
    // 退出全屏：Android WebView 的全屏是 WebChromeClient.customView，document.fullscreenElement
    // 恒为空、video.webkitExitFullscreen 多数机型不存在，所以优先让原生直接移除 customView。
    this._fsEntering = false;   // 退出时清掉可能残留的进全屏重入标记
    var brExit = bridge();
    if (brExit && typeof brExit.isFullscreen === "function"
        && typeof brExit.exitFullscreen === "function") {
      try {
        if (brExit.isFullscreen()) { brExit.exitFullscreen(); return true; }
      } catch (e) {}
    }
    // 非 WebView 环境兜底：走标准的 video / document 退出接口
    var vv = this.activeVideo() || document.getElementById("player") || document.getElementById("livePlayer");
    var done = false;
    try {
      if (vv && typeof vv.webkitExitFullscreen === "function") { vv.webkitExitFullscreen(); done = true; }
    } catch (e) {}
    try {
      if (typeof document.exitFullscreen === "function" && document.fullscreenElement) {
        document.exitFullscreen(); done = true;
      } else if (typeof document.webkitExitFullscreen === "function"
                 && (document.webkitFullscreenElement || document.webkitCurrentFullScreenElement)) {
        document.webkitExitFullscreen(); done = true;
      }
    } catch (e) {}
    return done;
  },

  // 直播全屏滑动：切上一个/下一个频道
  playAdjacentChannel: function (delta) {
    if (this.page !== "live" || !this.liveChannels.length) return false;
    var list = this.liveChannels;
    var curUrl = this.currentLive ? (this.currentLive.u || this.currentLive.url) : "";
    var cur = -1;
    for (var i = 0; i < list.length; i++) {
      if ((list[i].u || list[i].url) === curUrl) { cur = i; break; }
    }
    var next = cur < 0 ? (delta > 0 ? 0 : list.length - 1) : cur + delta;
    if (next < 0) next = 0;
    if (next >= list.length) next = list.length - 1;
    if (cur >= 0 && next === cur) return false;
    var ch = list[next];
    this.currentLive = ch;
    this.updateLiveChannelName();
    var chUrl = ch.u || ch.url;
    var box = document.getElementById("channelList");
    if (box) box.querySelectorAll("button[data-url]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-url") === chUrl);
    });
    var hint = document.getElementById("livePlayerHint");
    if (hint) { hint.textContent = "连接中..."; hint.style.display = "flex"; }
    var video = document.getElementById("livePlayer");
    var wasFullscreen = this.isInFullscreen();
    this.playVideo(chUrl, video, "livePlayerHint");
    this.keepFullscreen(video, wasFullscreen);
    this.refreshFavIndicators();   // 星标跟随当前频道，不残留上一个频道的收藏状态
    var br = bridge();
    if (br && typeof br.toast === "function") br.toast("正在播放：" + (ch.t || ch.title || "频道"));
    return true;
  },

  // 单片电影全屏滑动：切搜索结果中的上一个/下一个影片
  playAdjacentVod: function (delta) {
    if (this.page !== "detail") return false;
    var cache = this.searchCache || [];
    var cur = this.currentDetail;
    if (!cache.length || !cur) return false;
    var idx = -1;
    for (var i = 0; i < cache.length; i++) {
      if (cache[i] === cur || (cache[i].name === cur.name && cache[i]._source === cur._source)) { idx = i; break; }
    }
    var next = idx < 0 ? (delta > 0 ? 0 : cache.length - 1) : idx + delta;
    if (next < 0 || next >= cache.length) return false;
    var v = cache[next];
    var video = document.getElementById("player");
    var wasFullscreen = this.isInFullscreen();
    this.openDetail(v);
    this.keepFullscreen(video, wasFullscreen);
    var br = bridge();
    if (br && typeof br.toast === "function") br.toast("正在播放：" + v.name);
    return true;
  },

  // 全屏时由原生滑动手势调用：播放上一集(delta=-1)/下一集(delta=1)
  playAdjacentEpisode: function (delta) {
    if (!this.canSwitchEpisode()) return false;
    var lineIdx = this._currentLineIdx || 0;
    var line = this.playLines[lineIdx];
    var cur = this._currentEpIdx;
    var next = cur + delta;
    if (next < 0) next = 0;
    if (next >= line.episodes.length) next = line.episodes.length - 1;
    if (next === cur) return false;
    this._currentEpIdx = next;
    document.querySelectorAll("#episodeList button").forEach(function (b, i) {
      b.classList.toggle("active", i === next);
    });
    var v = document.getElementById("player");
    var wasFullscreen = this.isInFullscreen();
    this.playVideo(line.episodes[next].url, v, "playerHint");
    this.keepFullscreen(v, wasFullscreen);
    var br = bridge();
    if (br && typeof br.toast === "function") br.toast("正在播放：" + line.episodes[next].title);
    return true;
  },

  playVideo: function (url, video, hintId) {
    if (!url) return;
    // 兜底：任何直播起播入口都确保频道名与当前频道简介同步
    if (video && video.id === "livePlayer" && this.currentLive &&
        (this.currentLive.u || this.currentLive.url) === url) {
      this.updateLiveChannelName();
    }
    this.recordHistory(url, video);   // 起播即记录，直播/点播都覆盖
    var self = this;
    this.currentPlayUrl = url;
    var hint = document.getElementById(hintId);
    stopPlayer(video);
    if (this.hls) { try { this.hls.destroy(); } catch (e) {} this.hls = null; }
    try { video.preload = "auto"; } catch (e) {}
    clearTimeout(this._playTimer);
    this._stopNetWatch();
    this._playRetries = 0;
    // 清掉上一次播放残留的监听
    if (this._onPlaying && this._playingVideo) {
      try { this._playingVideo.removeEventListener("playing", this._onPlaying); } catch (e) {}
    }
    if (this._onVideoError && this._playingVideo) {
      try { this._playingVideo.removeEventListener("error", this._onVideoError); } catch (e) {}
    }
    this._onVideoError = null;

    function showHint(text) {
      if (!hint) return;
      hint.textContent = text;
      hint.style.display = "flex";
    }
    function clearHint() { if (hint) hint.style.display = "none"; }
    function onPlaying() {
      clearTimeout(self._playTimer);
      clearHint();
      // 横屏握持下才起播（先转横屏再点播放）：自动补进全屏
      var br0 = bridge();
      if (br0 && typeof br0.isLandscape === "function") {
        try { if (br0.isLandscape()) self.autoFullscreen(true); } catch (e) {}
      }
      // 自适应模式：起播成功后先观察播放是否稳定，稳定后才开启网络自适应
      if (getPlayMode() === "auto") self._beginAutoStable(video);
    }
    this._onPlaying = onPlaying;
    this._playingVideo = video;
    video.addEventListener("playing", onPlaying);

    // 12 秒还没开始播放 → 判定该频道不可播放，提示用户换台
    // 缓冲加大后起播可能略慢，判定窗口同步放宽，避免误杀慢源
    this._playTimer = setTimeout(function () {
      if (video.paused || video.readyState < 2) {
        // 直播源在电视上 12 秒无响应：大屏版交给内置软解兜底（手机版无软解模块，直接提示）
        if (hintId === "livePlayerHint" && !self.softActive && self.trySoftFallback(url)) return;
        showHint("⚠ 该频道无响应，换一个试试");
        try { video.pause(); } catch (e) {}
      }
    }, 12000);

    var isHls = url.indexOf(".m3u8") >= 0 && typeof Hls !== "undefined" && Hls.isSupported();
    if (isHls) {
      // 播放偏好：播放优先/画质优先按用户选择；
      // 自适应起播一律先按「播放优先」稳住秒开与缓冲，播放稳定后再按网络放开限制
      var net = netProfile();
      var weak = net.weak;
      var mode = getPlayMode();
      var qualityFirst = (mode === "quality");
      showHint(mode === "auto"
        ? "自适应 · 播放优先起播 · 连接中..."
        : (weak && mode === "smooth" ? "弱网模式 · 连接中..." : "连接中..."));
      var cfg = {
        enableWorker: true,
        // 低延迟模式会持续压榨缓冲，是卡顿主因，两种模式都关闭
        lowLatencyMode: false,
        // 播放优先从最低清晰度起播保秒开；画质优先交给 ABR 自选
        startLevel: qualityFirst ? -1 : 0,
        // 缓冲按时间留足余量，抵消弱网吞吐波动；画质优先保留较大字节上限
        maxBufferLength: qualityFirst ? 24 : (weak ? 30 : 25),
        maxMaxBufferLength: 60,
        maxBufferSize: qualityFirst ? 64 * 1024 * 1024 : (weak ? 48 * 1024 * 1024 : 40 * 1024 * 1024),
        backBufferLength: 30,
        // 播放优先按播放器尺寸限码率减负；画质优先不限制
        capLevelToPlayerSize: !qualityFirst,
        manifestLoadingMaxRetry: 3,
        manifestLoadingRetryDelay: 400,
        manifestLoadingTimeOut: 8000,
        levelLoadingMaxRetry: 3,
        levelLoadingRetryDelay: 400,
        levelLoadingTimeOut: 10000,
        fragLoadingMaxRetry: 6,          // 分片多重试，弱网一抖不至于卡死
        fragLoadingRetryDelay: 500,
        fragLoadingMaxRetryTimeout: 45000,
        fragLoadingTimeOut: 12000,
        // 直播不为了追边缘而加速播放（加速会额外消耗缓冲）
        maxLiveSyncPlaybackRate: 1,
        nudgeMaxRetry: 3
      };
      // ABR 调优：压低带宽估计、放慢升档、加快降档，减少"升档→卡死→降档"循环
      if (!qualityFirst) {
        cfg.abrEwmaDefaultEstimate = 500000;
        cfg.abrBandWidthFactor = 0.85;
        cfg.abrBandWidthUpFactor = 0.6;
        cfg.abrEwmaSlowLive = 4;   // 带宽下降时估计衰减更快
        cfg.abrEwmaFastLive = 6;   // 带宽回升时估计上升更慢，避免盲目升档
        cfg.abrEwmaSlowVoD = 2;
        cfg.abrEwmaFastVoD = 6;
      } else {
        cfg.abrEwmaDefaultEstimate = 1200000;
        cfg.abrBandWidthFactor = 0.95;
        cfg.abrBandWidthUpFactor = 0.8;
      }
      this.hls = new Hls(cfg);
      this.hls.loadSource(url);
      this.hls.attachMedia(video);
      this.hls.on(Hls.Events.MANIFEST_PARSED, function () {
        // manifest 到手，尝试自动播放（部分机型需用户已交互）
        video.play().catch(function () {});
      });
      this.hls.on(Hls.Events.ERROR, function (evt, data) {
        if (!data.fatal || !self.hls) return;
        // 有限次自动恢复：网络抖动大多能自愈
        if (self._playRetries < 3) {
          self._playRetries++;
          try {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) self.hls.startLoad();
            else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) self.hls.recoverMediaError();
            else self.hls.destroy();
          } catch (e) {}
          return;
        }
        clearTimeout(self._playTimer);
        // 当前线路反复失败 → 自动切到次优线路继续播（最多两次），弱网下常能救回
        if (self.page === "detail" && self.playLines && self.playLines.length > 1 &&
            (self._autoSwitchCount || 0) < 2) {
          var alt = self.pickAlternativeLine();
          if (alt >= 0 && alt !== (self._currentLineIdx || 0)) {
            var altLine = self.playLines[alt];
            var epIdx = self._currentEpIdx >= 0 ? self._currentEpIdx : 0;
            var altEp = altLine.episodes && altLine.episodes[epIdx];
            if (altEp && altEp.url) {
              self._autoSwitchCount = (self._autoSwitchCount || 0) + 1;
              self.selectLine(alt);
              // selectLine 会清空剧集列表，恢复集数选中态，保证切线路后仍可滑动切集
              self._currentEpIdx = epIdx;
              var epBox = document.getElementById("episodeList");
              if (epBox && epBox.children[epIdx]) epBox.children[epIdx].classList.add("active");
              var br0 = bridge();
              if (br0 && typeof br0.toast === "function") {
                br0.toast("线路不稳，已自动切换：" + altLine.from);
              }
              self.playVideo(altEp.url, document.getElementById("player"), "playerHint");
              return;
            }
          }
        }
        // 重试与自动换线都失败：大屏版直播源交给内置软解（libVLC）兜底，其余情况提示换台
        if (self.trySoftFallback(url)) return;
        showHint("⚠ 该频道不可用，换一个试试");
      });
      // 自适应模式：起播阶段不监听网络，等 onPlaying 后确认播放稳定再开启
      this._autoStable = false;
    } else {
      showHint("连接中...");
      // 非 HLS 直链（或 WebView 不支持 MSE 时 hls.js 不可用）：解码失败 / 源不兼容时监听 error
      if (hintId === "livePlayerHint") {
        this._onVideoError = function () {
          if (self.softActive) return;
          if (self.trySoftFallback(url)) return;
          showHint("⚠ 该频道不可用，换一个试试");
        };
        try { video.addEventListener("error", this._onVideoError); } catch (e) {}
      }
      video.src = url;
      video.play().catch(function () {});
    }
  },

  // ---------- 自适应：起播稳定后再启用 ----------
  // 起播成功后开始观察：连续无卡顿且缓冲足够，才认为"播放稳定"
  _beginAutoStable: function (video) {
    if (this._autoStable || getPlayMode() !== "auto") return;
    var self = this;
    // 观察期内每次缓冲中断都重置计时，避免刚起播就误判为稳定
    if (this._onWaiting) {
      try { video.removeEventListener("waiting", this._onWaiting); } catch (e) {}
    }
    this._onWaiting = function () { self._resetAutoStableTimer(video); };
    try { video.addEventListener("waiting", this._onWaiting); } catch (e) {}
    this._resetAutoStableTimer(video);
  },
  _resetAutoStableTimer: function (video) {
    clearTimeout(this._autoStableTimer);
    var self = this;
    // 连续 8 秒无 waiting，且前方缓冲 ≥2 秒，才判定为稳定
    this._autoStableTimer = setTimeout(function () {
      if (!video || (self.page !== "detail" && self.page !== "live") || getPlayMode() !== "auto") return;
      var buffered = 0;
      try {
        if (video.buffered && video.buffered.length) {
          buffered = video.buffered.end(video.buffered.length - 1) - video.currentTime;
        }
      } catch (e) {}
      if (buffered < 2) { self._resetAutoStableTimer(video); return; }  // 缓冲不足，继续观察
      self._autoStable = true;
      if (self._onWaiting) {
        try { video.removeEventListener("waiting", self._onWaiting); } catch (e) {}
        self._onWaiting = null;
      }
      self._startNetWatch(video);
      var br = bridge();
      if (br && typeof br.toast === "function") br.toast("播放稳定，已开启网络自适应");
    }, 8000);
  },

  // 播放稳定后：每 10 秒复查网络，切换时同时改档位与起播阶段压低的 ABR 参数
  _startNetWatch: function (video) {
    this._stopNetWatch(true);   // 保留稳定标记，避免重复提示
    if (getPlayMode() !== "auto" || !this.hls) return;
    var self = this;
    this._netWatchState = resolveQualityFirst(true) ? "quality" : "smooth";
    this._applyAutoMode(this._netWatchState, true);
    this._netWatchTimer = setInterval(function () {
      if (!self.hls || !video || (self.page !== "detail" && self.page !== "live") || getPlayMode() !== "auto") {
        self._stopNetWatch();
        return;
      }
      var want = resolveQualityFirst(true) ? "quality" : "smooth";
      if (want === self._netWatchState) return;
      self._netWatchState = want;
      self._applyAutoMode(want, false);
    }, 10000);
  },
  // 把策略真正作用到 HLS：档位 + 起播阶段被压低的 ABR 参数
  _applyAutoMode: function (want, quiet) {
    if (!this.hls) return;
    try {
      // 0=锁最低档保流畅；-1=交回 ABR 自动选档
      this.hls.nextLevel = want === "smooth" ? 0 : -1;
      var cfg = this.hls.config;
      if (cfg) {
        if (want === "quality") {
          cfg.capLevelToPlayerSize = false;
          cfg.abrEwmaDefaultEstimate = 1200000;
          cfg.abrBandWidthFactor = 0.95;
          cfg.abrBandWidthUpFactor = 0.8;
        } else {
          cfg.capLevelToPlayerSize = true;
          cfg.abrEwmaDefaultEstimate = 500000;
          cfg.abrBandWidthFactor = 0.85;
          cfg.abrBandWidthUpFactor = 0.6;
        }
      }
    } catch (e) {}
    if (!quiet) {
      var br = bridge();
      if (br && typeof br.toast === "function") {
        br.toast(want === "smooth" ? "网络变差，已切播放优先" : "网络恢复，已切画质优先");
      }
    }
  },
  _stopNetWatch: function (keepStable) {
    clearInterval(this._netWatchTimer);
    this._netWatchTimer = null;
    clearTimeout(this._autoStableTimer);
    this._autoStableTimer = null;
    if (!keepStable) {
      this._autoStable = false;
      if (this._onWaiting && this._playingVideo) {
        try { this._playingVideo.removeEventListener("waiting", this._onWaiting); } catch (e) {}
      }
      this._onWaiting = null;
    }
  },

  // ---------- 直播 ----------
  // 进入直播页：合并加载所有源 → 用已存测速结果秒排 → 首轮自动测速 → 启动后台复测
  enterLive: function () {
    var self = this;
    if (!this.liveChannels.length) this.loadAllLive();
    else this.renderChannels();
    // 启动 10 分钟后台复测（内部保证只启动一个定时器）
    this._startLiveBg();
  },

  // 合并加载所有直播源：内置源秒读，远程源并发拉取；按 URL 去重，推荐源优先。
  // 每个频道打上 _srcUrl/_srcName 用于收藏 key（兼容旧收藏），w 为推荐权重。
  // 优化：合并缓存命中且在 TTL 内、源未变化时直接秒显，不再重复拉远程源，避免列表被推翻跳动。
  loadAllLive: function (force, cb) {
    var self = this;
    var seq = ++this._liveLoadSeq;
    var box = document.getElementById("channelList");
    // 源签名：任一源增删都会变化，用来让旧合并缓存自动失效
    var srcSig = this.liveSources.map(function (s) { return s.url; }).join("|");

    function readMerged() {
      try {
        var c = JSON.parse(storeGet(LIVE_ALL_CACHE, ""));
        if (c && Array.isArray(c.channels) && c.channels.length && c.sig === srcSig
            && Date.now() - (c.t || 0) < LIVE_ALL_TTL) return c;
      } catch (e) {}
      return null;
    }
    function saveMerged(list) {
      try { storeSet(LIVE_ALL_CACHE, JSON.stringify({ t: Date.now(), sig: srcSig, channels: list.slice(0, 13000) })); } catch (e) {}
    }

    // 缓存命中（非强制）：用缓存 + 已存测速结果直接渲染，零网络请求、零列表跳动
    var merged = force ? null : readMerged();
    if (merged && !this.liveChannels.length) {
      this.liveChannels = merged.channels;
      this._rebuildLiveIndex();
      this._applySpeedCache();
      this.renderChannels();
      this.autoSpeedTest();
      if (typeof cb === "function") cb();
      return;
    }
    if (!this.liveChannels.length && box) box.innerHTML = '<div class="hint">正在加载全部频道...</div>';

    var all = [];
    var seen = {};
    var pending = this.liveSources.length;
    if (!pending) { if (typeof cb === "function") cb(); return; }

    function addChannels(list, src, isBuiltin) {
      (list || []).forEach(function (ch) {
        var u = ch.u || ch.url;
        if (!u || seen[u]) return;   // 去重：先出现的源优先
        seen[u] = true;
        ch._srcUrl = src.url;
        ch._srcName = src.name;
        ch.u = u;
        all.push(ch);
      });
    }
    // 网络结果回来后，先移除该源此前用缓存占位加入的频道，再按新数据重加，避免旧频道残留
    function replaceSource(src, list) {
      for (var i = all.length - 1; i >= 0; i--) {
        if (all[i]._srcUrl === src.url) {
          delete seen[all[i].u || all[i].url];
          all.splice(i, 1);
        }
      }
      addChannels(list, src, false);
    }

    // 全量索引约 2.6MB，冷网络首次拉取可能较慢：内置源全部就绪后先渲染一次，避免整页空白等待
    var builtinLeft = self.liveSources.filter(function (s) { return s.url.indexOf("builtin://") === 0; }).length;
    function renderEarly() {
      if (seq !== self._liveLoadSeq || !all.length) return;
      all.sort(function (a, b) { return (b.w || 0) - (a.w || 0); });
      self.liveChannels = all.slice();
      self._applySpeedCache();
      self.renderChannels();
    }

    function finish() {
      if (seq !== self._liveLoadSeq) return;   // 已有更新的加载，丢弃旧结果
      // 推荐权重归一：内置源靠前，其它按原 w
      all.sort(function (a, b) { return (b.w || 0) - (a.w || 0); });
      self.liveChannels = all;
      self._rebuildLiveIndex();
      saveMerged(all);
      self._applySpeedCache();
      self.renderChannels();
      // 首次进入或强制刷新后，跑一轮自动测速
      self.autoSpeedTest();
      if (typeof cb === "function") cb();
    }

    this.liveSources.forEach(function (src) {
      if (src.url.indexOf("builtin://") === 0) {
        var key = src.url.substring("builtin://".length);
        var data = (typeof BUILTIN_LIVE !== "undefined") ? BUILTIN_LIVE[key] : null;
        addChannels(data && data.channels, src, true);
        if (--pending === 0) finish();
        else if (--builtinLeft === 0) renderEarly();   // 内置频道先出，不等大索引
      } else {
        // 单源缓存先秒显，再后台校验更新：冷启动不再长时间空列表等待
        var usedCache = false;
        try {
          var sc = JSON.parse(storeGet(LIVE_CACHE_PREFIX + src.url, ""));
          if (sc && Array.isArray(sc.channels) && sc.channels.length
              && Date.now() - (sc.t || 0) < LIVE_SRC_TTL) {
            addChannels(sc.channels, src, false);
            usedCache = true;
          }
        } catch (e) {}
        httpGet(src.url, function (text) {
          if (seq === self._liveLoadSeq && text) {
            try {
              var list = parseM3u(text, src.url);
              if (list.length) {
                try { storeSet(LIVE_CACHE_PREFIX + src.url, JSON.stringify({ t: Date.now(), channels: list })); } catch (e) {}
                if (usedCache) replaceSource(src, list);   // 有缓存占位时按源整体替换
                else addChannels(list, src, false);
              }
            } catch (e) {}
          }
          if (--pending === 0) finish();
        // 全量索引约 2.6MB，实测首次可接近 12s，单独放宽到 30s；其它源仍用 12s 以加快收尾
        }, src.url === LIVE_INDEX_URL ? LIVE_INDEX_TIMEOUT : 12000);
      }
    });
  },

  // 频道筛选防抖：快速输入时合并多次渲染，避免每次按键都重建整份频道列表
  onLiveFilter: function () {
    clearTimeout(this._filterTimer);
    var self = this;
    this._filterTimer = setTimeout(function () {
      self.liveRenderLimit = LIVE_RENDER_STEP;   // 换关键词后从头显示匹配结果
      self.renderChannels();
    }, 120);
  },

  // 手动重新载入全部频道并重测（保留入口，供设置等处可能的调用）
  refreshLive: function () {
    toast("正在重新载入并测速，请稍候…");
    this.loadAllLive(true);
  },

  // 大屏版直播播放器左上角显示当前频道名（手机竖屏样式隐藏，不占用画面）
  updateLiveChannelName: function () {
    var el = document.getElementById("liveChannelName");
    if (!el) return;
    var desc = document.getElementById("liveChannelDesc");
    var ch = this.currentLive;
    var name = ch ? (ch.t || ch.title || "频道") : "选择频道开始播放";
    el.textContent = name;
    el.title = name;
    if (!desc) return;
    if (!ch) {
      desc.textContent = "选择频道开始播放，当前频道的分类、来源与线路状态会显示在这里。";
      return;
    }
    var group = ch.g || ch.group || "未分类";
    var src = ch._srcName || "直播源";
    var level = speedLevel(ch);
    var status = level ? ("，当前线路测速：" + speedLevelText(level)) : "";
    desc.textContent = "「" + name + "」分类：" + group + "，来源：" + src + status +
      "。看电视时请保持合适距离，注意室内光线柔和，避免在黑暗中观看。每次连续观看不超过40分钟，建议起身远眺或闭目休息5—10分钟，让眼睛得到放松。爱护视力，从每一次观看做起，祝您观影愉快！";
    desc.title = desc.textContent;
  },

  renderChannels: function () {
    // 兜底：列表有数据但索引缺失时补建（如从旧缓存直接恢复的路径）
    if (this.liveChannels.length && !Object.keys(this._liveIndex).length) this._rebuildLiveIndex();
    var kw = (document.getElementById("liveFilter").value || "").trim().toLowerCase();
    var box = document.getElementById("channelList");
    var self = this;
    var list = this.liveChannels.filter(function (c) {
      return !kw || (c.t || c.title || "").toLowerCase().indexOf(kw) >= 0;
    });
    // 分段渲染：全量频道保留在内存供搜索/收藏，DOM 一次只建一段
    var limit = this.liveRenderLimit || LIVE_RENDER_STEP;
    this._liveRendered = list.slice(0, limit);
    var chFavKeys = favKeyMap();
    // 一次拼 HTML，避免几十上百次 DOM 插入（列表渲染提速）
    var frag = document.createDocumentFragment();
    var btnIndex = {};   // 本轮渲染的按钮索引，供测速增量更新颜色标记
    if (!list.length) {
      var h = document.createElement("div"); h.className = "hint"; h.textContent = "无频道";
      frag.appendChild(h);
    }
    this._liveRendered.forEach(function (ch, i) {
      var b = document.createElement("button");
      var title = ch.t || ch.title || "未命名";
      // 测速标记只保留颜色点：绿=快、黄=慢、红=极慢；不可用频道不加标记
      var level = speedLevel(ch);
      if (level) b.classList.add("speed-" + level);
      if (level) {
        var dot = document.createElement("span");
        dot.className = "speed-dot";
        b.appendChild(dot);
      }
      b.appendChild(document.createTextNode(title));
      b.title = title + (level ? "（" + speedLevelText(level) + "）" : "");
      var curUrl = self.currentLive ? (self.currentLive.u || self.currentLive.url) : null;
      var thisUrl = ch.u || ch.url;
      b.setAttribute("data-url", thisUrl);
      if (curUrl && curUrl === thisUrl) b.classList.add("active");
      var cfk = favKeyForLive(ch, ch._srcUrl || ""), cfaved = !!chFavKeys[cfk];
      var cstar = document.createElement("span");
      cstar.className = "fav-star" + (cfaved ? " on" : "");
      cstar.textContent = cfaved ? "★" : "☆";
      cstar.setAttribute("data-favkey", cfk);
      cstar.title = "收藏该频道";
      cstar.onclick = function (e) {
        e.stopPropagation();
        self.favoriteLiveChannel(thisUrl);
      };
      b.appendChild(cstar);
      btnIndex[thisUrl] = b;
      b.onclick = function () {
        box.querySelectorAll("button").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        self.currentLive = ch;
        self.updateLiveChannelName();
        // 立即给反馈，不让用户觉得"点了没反应"
        var hint = document.getElementById("livePlayerHint");
        if (hint) { hint.textContent = "连接中..."; hint.style.display = "flex"; }
        self.playVideo(ch.u || ch.url, document.getElementById("livePlayer"), "livePlayerHint");
      };
      frag.appendChild(b);
    });
    // 剩余频道按需加载，避免一次性生成上万个按钮
    if (list.length > this._liveRendered.length) {
      var more = document.createElement("button");
      more.className = "live-more";
      more.textContent = "加载更多（剩余 " + (list.length - this._liveRendered.length) + " 个频道）";
      more.onclick = function () {
        self.liveRenderLimit = (self.liveRenderLimit || LIVE_RENDER_STEP) + LIVE_RENDER_STEP;
        self.renderChannels();
      };
      frag.appendChild(more);
    }
    box.innerHTML = "";
    box.appendChild(frag);
    this._liveBtnIndex = btnIndex;
    this.updateLiveChannelName();
  },

  // 增量更新单个频道的测速颜色标记：不再重建整份列表，避免播放/滚动中被打断
  _updateSpeedMark: function (url) {
    var b = this._liveBtnIndex && this._liveBtnIndex[url];
    var ch = this._liveIndex[url];
    if (!b || !ch) return;
    var level = speedLevel(ch);
    b.classList.remove("speed-fast", "speed-slow", "speed-very-slow");
    var dot = b.querySelector(".speed-dot");
    if (level) {
      b.classList.add("speed-" + level);
      if (!dot) {
        dot = document.createElement("span");
        dot.className = "speed-dot";
        b.insertBefore(dot, b.firstChild);
      }
      b.title = (ch.t || ch.title || "未命名") + "（" + speedLevelText(level) + "）";
    } else {
      if (dot) b.removeChild(dot);
      b.title = ch.t || ch.title || "未命名";
    }
  },

  // 读取已保存的测速结果（过期则返回空对象）
  _readSpeedCache: function () {
    try {
      var o = JSON.parse(storeGet(LIVE_SPEED_CACHE, ""));
      if (!o || typeof o !== "object" || !o.map) return {};
      if (Date.now() - (o.t || 0) > LIVE_SPEED_TTL) return {};
      return o.map;
    } catch (e) { return {}; }
  },

  // 重建 URL→频道索引：列表每次整体替换后调用，测速回调据此 O(1) 定位频道
  _rebuildLiveIndex: function () {
    var idx = {};
    this.liveChannels.forEach(function (c) { idx[c.u || c.url] = c; });
    this._liveIndex = idx;
  },

  // 把测速缓存应用到频道：写入 _ok/_ms 供三色标记与排序使用
  _applySpeedCache: function () {
    var map = this._readSpeedCache();
    var self = this;
    this.liveChannels.forEach(function (c) {
      var u = c.u || c.url;
      var r = map[u];
      if (r) { c._ok = !!r.ok; c._ms = r.ms; }
      else { delete c._ok; delete c._ms; }
    });
    this._sortLiveChannels();
  },

  // 三档排序：可达（延迟升序）→ 未测完 → 失效沉底；权重作次级排序
  _sortLiveChannels: function () {
    function rank(c) { return c._ok === true ? 0 : (c._ok === false ? 2 : 1); }
    this.liveChannels.sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 0 && Math.abs((a._ms || 0) - (b._ms || 0)) > 300) return a._ms - b._ms;
      return (a.w || 0) - (b.w || 0);
    });
  },

  // 保存一批测速结果到缓存（合并旧结果，整体刷新时间戳）
  _saveSpeedResult: function (batch) {
    var map = this._readSpeedCache();
    Object.keys(batch || {}).forEach(function (u) {
      var r = batch[u];
      map[u] = { ok: !!r.ok, ms: r.ms, t: Date.now() };
    });
    try { storeSet(LIVE_SPEED_CACHE, JSON.stringify({ t: Date.now(), map: map })); } catch (e) {}
  },

  // 首轮自动测速：分批并发，测完一批立即写入缓存、更新标记并重排渲染。
  // 只跑一轮（本次进入会话），避免反复切页重复全量测速；后续交给后台定时复测。
  autoSpeedTest: function () {
    if (this._liveAutoDone || !this.liveChannels.length) return;
    this._liveAutoDone = true;
    var map = this._readSpeedCache();
    var measured = 0;
    this.liveChannels.forEach(function (c) { if (map[c.u || c.url]) measured++; });
    var total = this.liveChannels.length;
    // 已有较新的完整结果则不重复全量测速，直接用缓存（后台定时会刷新）
    if (measured >= total * 0.8) {
      this._applySpeedCache();
      this.renderChannels();
      return;
    }
    toast("自动测速中，测完一批即更新一批…");
    this._runSpeedBatch({ sort: true });
  },

  // 分批测速核心：每批 LIVE_SPEED_BATCH 个，回调后增量更新颜色标记；
  // 排序与整表重渲染推迟到整轮结束且未在播放时进行，避免播放/滚动中列表反复跳动。
  _runSpeedBatch: function (opts) {
    opts = opts || {};
    if (!this.liveChannels.length) return;
    var seq = ++this._liveSpeedSeq;
    var self = this;
    // 只测当前渲染出来的频道：全量索引上万频道时避免持续占网数小时
    var scope = (this._liveRendered && this._liveRendered.length) ? this._liveRendered : this.liveChannels;
    var urls = scope.map(function (c) { return c.u || c.url; });
    var total = urls.length;
    var cursor = 0, done = 0, okCount = 0;

    function applyBatch(res) {
      if (seq !== self._liveSpeedSeq) return;   // 已被新一轮测速/离开页面终止
      if (res && typeof res === "object") {
        var batch = {};
        Object.keys(res).forEach(function (u) {
          var r = res[u];
          batch[u] = { ok: !!r.ok, ms: r.ms };
          var ch = self._liveIndex[u];   // O(1) 命中，替代整表线性查找
          if (ch) {
            ch._ok = !!r.ok; ch._ms = r.ms;
            done++; if (r.ok) okCount++;
            self._updateSpeedMark(u);  // 只更新该按钮颜色点，不重建整份列表
          }
        });
        self._saveSpeedResult(batch);
      }
    }

    function finishAll() {
      if (seq !== self._liveSpeedSeq) return;
      if (opts.sort) self._sortLiveChannels();
      // 播放中不重排 DOM，避免打断观看与丢失滚动位置；下次进直播页会按新顺序渲染
      var playingLive = self.page === "live" && !!self.activeVideo();
      if (!playingLive) self.renderChannels();
      if (opts.sort) toast("测速完成：" + okCount + "/" + done + " 个可达");
    }

    function nextBatch() {
      if (seq !== self._liveSpeedSeq || cursor >= total) {
        if (seq === self._liveSpeedSeq && cursor >= total) finishAll();
        return;
      }
      var batch = urls.slice(cursor, cursor + LIVE_SPEED_BATCH);
      cursor += batch.length;
      probeUrls(batch, function (res) {
        applyBatch(res);
        if (seq === self._liveSpeedSeq) setTimeout(nextBatch, 120);  // 让出主线程，批次间隔缩短
      }, 7000);
    }
    nextBatch();
  },

  // 启动 10 分钟后台复测：只更新颜色标记、不强制重排，避免播放中列表跳动
  _startLiveBg: function () {
    if (this._liveBgTimer) return;
    var self = this;
    this._liveBgTimer = setInterval(function () {
      if (self.page !== "live") { self._stopLiveSpeed(); return; }
      // 后台从缓存载入当前结果后增量复测，sort=false 保持现有顺序
      self._runSpeedBatch({ sort: false });
    }, LIVE_BG_SPEED_INTERVAL);
  },

  // 停止分批测速与后台定时器（离开直播页时调用）
  _stopLiveSpeed: function () {
    this._liveSpeedSeq++;          // 终止进行中的分批测速
    if (this._liveBgTimer) { clearInterval(this._liveBgTimer); this._liveBgTimer = null; }
    this._liveAutoDone = false;    // 下次进入重新评估是否需要首轮测速
  },

  // 手动触发一次完整测速（保留入口；按钮已移除，主要供未来扩展）
  speedTest: function () {
    var self = this;
    this._liveAutoDone = false;
    this._applySpeedCache();
    this._runSpeedBatch({ sort: true });
  },

  // ---------- 收藏页 ----------
  renderFavPage: function () {
    if (!document.getElementById("favGrid")) return;
    document.querySelectorAll("#favTabs .fav-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-type") === App.favType);
    });
    this.renderFavFolders();
    this.renderFavItems();
  },

  switchFavType: function (type) {
    if (this.favType === type) return;
    this.favType = type;
    this.renderFavPage();
  },

  renderFavFolders: function () {
    var box = document.getElementById("favFolderBar");
    if (!box) return;
    var self = this, type = this.favType, d = getFavData();
    var all = d.items.filter(function (i) { return i.type === type; });
    box.innerHTML = "";
    function chip(label, id, count, delId) {
      var c = document.createElement("div");
      c.className = "fav-folder" + (self.favFolderSel[type] === id ? " active" : "");
      var t = document.createElement("span");
      t.textContent = label + " " + count;
      c.appendChild(t);
      if (delId) {
        var x = document.createElement("span");
        x.className = "fav-folder-del";
        x.textContent = "×";
        x.title = "删除文件夹（收藏移入默认收藏）";
        x.onclick = function (e) { e.stopPropagation(); self.deleteFavFolder(delId); };
        c.appendChild(x);
      }
      c.onclick = function () { self.favFolderSel[type] = id; self.renderFavPage(); };
      box.appendChild(c);
    }
    chip("全部", "all", all.length, null);
    d.folders.filter(function (f) { return f.type === type; }).forEach(function (f) {
      var n = all.filter(function (i) { return i.folder === f.id; }).length;
      chip(f.name, f.id, n, f.builtin ? null : f.id);
    });
    var add = document.createElement("div");
    add.className = "fav-folder add";
    add.textContent = "＋ 新建文件夹";
    add.onclick = function () { self.openFavDialog(type, null); };
    box.appendChild(add);
  },

  renderFavItems: function () {
    var grid = document.getElementById("favGrid");
    if (!grid) return;
    var self = this, type = this.favType, sel = this.favFolderSel[type];
    var d = getFavData();
    var list = d.items.filter(function (i) {
      return i.type === type && (sel === "all" || i.folder === sel);
    });
    var status = document.getElementById("favStatus");
    grid.innerHTML = "";
    grid.className = (type === "live") ? "fav-list" : "grid";
    if (!list.length) {
      if (status) {
        status.textContent = type === "vod"
          ? "还没有收藏影片，在搜索结果或详情页点 ☆ 收藏"
          : "还没有收藏频道，在直播页点 ☆ 收藏";
        status.style.display = "block";
      }
      return;
    }
    if (status) status.style.display = "none";
    if (type === "vod") {
      list.forEach(function (it) {
        var card = document.createElement("div");
        card.className = "card";
        var poster = it.pic
          ? '<img src="' + escAttr(it.pic) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextSibling.style.display=\'flex\'"><div class="ph" style="display:none">▶</div>'
          : '<div class="ph">▶</div>';
        card.innerHTML = '<div class="poster">' + poster + '</div>' +
          '<div class="title">' + escHtml(it.title) + '</div>' +
          '<div class="meta">' + escHtml(it.meta || "已收藏") + '</div>';
        var rm = document.createElement("span");
        rm.className = "fav-remove"; rm.textContent = "×"; rm.title = "取消收藏";
        rm.onclick = function (e) { e.stopPropagation(); self.removeFav(it.key); };
        card.querySelector(".poster").appendChild(rm);
        card.onclick = function () { self.openFavItem(it); };
        grid.appendChild(card);
      });
    } else {
      list.forEach(function (it) {
        var row = document.createElement("div");
        row.className = "fav-live-row";
        var info = document.createElement("div");
        info.className = "info";
        info.innerHTML = '<div class="name">' + escHtml(it.title) + '</div><div class="url">' + escHtml(it.meta || "") + '</div>';
        row.appendChild(info);
        var rm = document.createElement("button");
        rm.className = "del"; rm.textContent = "×"; rm.title = "取消收藏";
        rm.onclick = function (e) { e.stopPropagation(); self.removeFav(it.key); };
        row.appendChild(rm);
        row.onclick = function () { self.openFavItem(it); };
        grid.appendChild(row);
      });
    }
  },

  removeFav: function (key) {
    var d = getFavData();
    d.items = d.items.filter(function (i) { return i.key !== key; });
    saveFavData(d);
    this.refreshFavIndicators();
    this.renderFavPage();
    toast("已取消收藏");
  },

  deleteFavFolder: function (id) {
    var d = getFavData();
    var folder = null;
    d.folders.forEach(function (f) { if (f.id === id) folder = f; });
    if (!folder || folder.builtin) return;
    var fallback = folder.type === "live" ? FAV_DEFAULT_LIVE : FAV_DEFAULT_VOD;
    d.items.forEach(function (i) { if (i.folder === id) i.folder = fallback; });
    d.folders = d.folders.filter(function (f) { return f.id !== id; });
    saveFavData(d);
    if (this.favFolderSel[folder.type] === id) this.favFolderSel[folder.type] = "all";
    this.renderFavPage();
    toast("文件夹已删除，收藏已移入默认收藏");
  },

  openFavDialog: function (type, item) {
    var mask = document.getElementById("favMask");
    if (!mask) return;
    this._favDialog = { type: type, item: item || null };
    var title = document.getElementById("favDialogTitle");
    if (title) title.textContent = item ? "收藏到…" : "新建收藏文件夹";
    var body = document.getElementById("favDialogBody");
    body.innerHTML = "";
    var self = this;
    if (item) {
      var exist = findFav(item.key);
      if (exist) {
        var un = document.createElement("div");
        un.className = "fav-option danger";
        un.textContent = "取消收藏";
        un.onclick = function () { self.removeFav(item.key); self.closeFavDialog(); };
        body.appendChild(un);
      }
      getFavData().folders.filter(function (f) { return f.type === type; }).forEach(function (f) {
        var opt = document.createElement("div");
        opt.className = "fav-option";
        opt.textContent = f.name + (exist && exist.folder === f.id ? "  ✓" : "");
        opt.onclick = function () {
          saveFavItem(type, item, f.id);
          self.closeFavDialog();
          self.refreshFavIndicators();
          self.renderFavPage();
          toast("已收藏到「" + f.name + "」");
        };
        body.appendChild(opt);
      });
    }
    var row = document.createElement("div");
    row.className = "fav-new";
    row.innerHTML = '<input id="favNewName" type="text" placeholder="新文件夹名称" maxlength="12">' +
      '<button onclick="App.createFavFolderFromDialog()">新建</button>';
    body.appendChild(row);
    mask.classList.add("show");
    if (this.tvActive) { this.tvFocusEl = null; this.tvFocusDefaultSoon(40); }
  },

  closeFavDialog: function () {
    var mask = document.getElementById("favMask");
    if (mask) mask.classList.remove("show");
    this._favDialog = null;
    if (this.tvActive) { this.tvFocusEl = null; this.tvFocusDefaultSoon(70); }
  },

  createFavFolderFromDialog: function () {
    var inp = document.getElementById("favNewName");
    var name = inp ? (inp.value || "").trim() : "";
    if (!name) { toast("请输入文件夹名称"); return; }
    var dlg = this._favDialog || {};
    var type = dlg.type || this.favType;
    var d = getFavData();
    var f = {
      id: "fav_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      name: name, type: type, builtin: false
    };
    d.folders.push(f);
    saveFavData(d);
    if (dlg.item) {
      saveFavItem(type, dlg.item, f.id);
      this.closeFavDialog();
      this.refreshFavIndicators();
      this.renderFavPage();
      toast("已新建「" + name + "」并收藏");
    } else {
      this.closeFavDialog();
      this.favType = type;
      this.favFolderSel[type] = f.id;
      this.renderFavPage();
      toast("已新建文件夹「" + name + "」");
    }
  },

  favoriteVod: function () {
    var v = this.currentDetail;
    if (!v) return;
    this.openFavDialog("vod", {
      key: favKeyForVod(v), title: v.name || "未命名", pic: v.pic || "",
      meta: (v._source || "") + (v.year ? " · " + v.year : ""),
      payload: { v: v }
    });
  },

  favoriteCurrentLive: function () {
    if (!this.currentLive) { toast("请先选择一个频道"); return; }
    var ch = this.currentLive;
    var srcUrl = ch._srcUrl || "";
    var srcName = ch._srcName || "直播频道";
    var title = ch.t || ch.title || "未命名";
    this.openFavDialog("live", {
      key: favKeyForLive(ch, srcUrl),
      title: title, meta: srcName,
      payload: {
        srcUrl: srcUrl, srcName: srcName,
        ch: {
          t: title, u: ch.u || ch.url || "",
          logo: ch.logo || "", group: ch.group || ""
        }
      }
    });
  },

  favoriteLiveChannel: function (url) {
    var ch = null;
    this.liveChannels.forEach(function (c) { if ((c.u || c.url) === url) ch = c; });
    if (!ch) return;
    var srcUrl = ch._srcUrl || "";
    var srcName = ch._srcName || "直播频道";
    var title = ch.t || ch.title || "未命名";
    this.openFavDialog("live", {
      key: favKeyForLive(ch, srcUrl), title: title, meta: srcName,
      payload: {
        srcUrl: srcUrl, srcName: srcName,
        ch: { t: title, u: ch.u || ch.url || "", logo: ch.logo || "", group: ch.group || "" }
      }
    });
  },

  openFavItem: function (it) {
    var p = it.payload || {};
    if (it.type === "vod") {
      if (!p.v) { toast("收藏数据已失效"); return; }
      this.openDetail(p.v);
      return;
    }
    var srcUrl = p.srcUrl || "";
    var target = (p.ch && (p.ch.u || p.ch.url)) || "";
    // 收藏的源若已被删除，补回列表以便重新加载该频道
    var sources = getLiveSources();
    if (srcUrl && !sources.some(function (s) { return s.url === srcUrl; })) {
      sources.push({ name: p.srcName || "收藏频道源", url: srcUrl });
      setLiveSources(sources);
      this.liveSources = sources;
      this.renderSettings();
    }
    var self = this;
    function playTarget() {
      var ch = null;
      self.liveChannels.forEach(function (c) { if ((c.u || c.url) === target) ch = c; });
      if (!ch) { toast("频道暂不可用，请检查直播源"); return; }
      self.currentLive = ch;
      self.renderChannels();
      self.playVideo(ch.u || ch.url, document.getElementById("livePlayer"), "livePlayerHint");
      self.refreshFavIndicators();
      toast("已打开收藏频道");
    }
    this.go("live");
    if (this.liveChannels.length) playTarget();
    else this.loadAllLive(false, playTarget);
  },

  // 起播即记录历史：直播按频道 URL、点播按影片去重，同一对象只保留最新一次
  recordHistory: function (url, video) {
    if (!url) return;
    var item = null, id = "";
    if (video && video.id === "livePlayer" && this.currentLive) {
      var ch = this.currentLive;
      var cu = ch.u || ch.url || url;
      id = "live|" + cu;
      item = {
        id: id, type: "live",
        title: ch.t || ch.title || "未命名频道",
        meta: ch._srcName || ch.group || "直播频道",
        payload: {
          srcUrl: ch._srcUrl || "", srcName: ch._srcName || "",
          ch: { t: ch.t || ch.title || "未命名频道", u: cu, logo: ch.logo || "", group: ch.group || "" }
        }
      };
    } else if (this.currentDetail) {
      var v = this.currentDetail;
      id = "vod|" + favKeyForVod(v);
      var epName = "";
      (this.playLines || []).forEach(function (line) {
        (line.episodes || []).forEach(function (ep) { if (ep.url === url) epName = ep.title || ""; });
      });
      item = {
        id: id, type: "vod",
        title: v.name || "未命名",
        pic: v.pic || "",
        meta: epName || v.type || "影片",
        payload: { v: v, epUrl: url, epName: epName }
      };
    }
    if (!item) return;
    var d = getHistoryData();
    d.items = d.items.filter(function (i) { return i.id !== id; });
    item.t = Date.now();
    d.items.unshift(item);
    if (d.items.length > HISTORY_MAX) d.items = d.items.slice(0, HISTORY_MAX);
    saveHistoryData(d);
  },

  renderHistory: function () {
    var grid = document.getElementById("historyGrid");
    if (!grid) return;
    var self = this, type = this.historyFilter || "all";
    var list = getHistoryData().items.filter(function (i) { return type === "all" || i.type === type; });
    var status = document.getElementById("historyStatus");
    document.querySelectorAll("#historyTabs .fav-tab").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-type") === type);
    });
    grid.innerHTML = "";
    if (!list.length) {
      if (status) {
        status.textContent = "还没有播放历史，观看影片或频道后会自动记录";
        status.style.display = "block";
      }
      return;
    }
    if (status) status.style.display = "none";
    list.forEach(function (it) {
      var row = document.createElement("div");
      row.className = "history-row";
      var icon = document.createElement("div");
      icon.className = "hicon";
      icon.textContent = it.type === "live" ? "◉" : "▶";
      row.appendChild(icon);
      var info = document.createElement("div");
      info.className = "info";
      info.innerHTML = '<div class="name">' + escHtml(it.title) + '</div>' +
        '<div class="url">' + escHtml(it.meta || "") + ' · ' + escHtml(fmtHistoryTime(it.t)) + '</div>';
      row.appendChild(info);
      var del = document.createElement("button");
      del.className = "del"; del.textContent = "×"; del.title = "删除这条历史";
      del.onclick = function (e) { e.stopPropagation(); self.removeHistory(it.id); };
      row.appendChild(del);
      row.onclick = function () { self.openHistoryItem(it); };
      grid.appendChild(row);
    });
  },

  switchHistoryFilter: function (type) {
    this.historyFilter = type;
    this.renderHistory();
  },

  openHistoryItem: function (it) {
    var p = it.payload || {};
    if (it.type === "vod") {
      if (!p.v) { toast("历史记录已失效"); return; }
      this.openDetail(p.v, { url: p.epUrl });
      return;
    }
    var srcUrl = p.srcUrl || "";
    var target = (p.ch && (p.ch.u || p.ch.url)) || "";
    if (!target) { toast("历史记录已失效"); return; }
    // 源已被删除时补回，保证历史频道仍可加载（与收藏跳转一致）
    var sources = getLiveSources();
    if (srcUrl && !sources.some(function (s) { return s.url === srcUrl; })) {
      sources.push({ name: p.srcName || "历史频道源", url: srcUrl });
      setLiveSources(sources);
      this.liveSources = sources;
      this.renderSettings();
    }
    var self = this;
    function playTarget() {
      var ch = null;
      self.liveChannels.forEach(function (c) { if ((c.u || c.url) === target) ch = c; });
      if (!ch) { toast("频道暂不可用，请检查直播源"); return; }
      self.currentLive = ch;
      self.renderChannels();
      self.playVideo(ch.u || ch.url, document.getElementById("livePlayer"), "livePlayerHint");
      self.refreshFavIndicators();
      toast("已打开历史频道");
    }
    this.go("live");
    if (this.liveChannels.length) playTarget();
    else this.loadAllLive(false, playTarget);
  },

  removeHistory: function (id) {
    var d = getHistoryData();
    d.items = d.items.filter(function (i) { return i.id !== id; });
    saveHistoryData(d);
    this.renderHistory();
  },

  clearHistory: function () {
    var btn = document.getElementById("historyClear");
    if (!btn) return;
    if (btn.getAttribute("data-confirm") === "1") {
      storeSet(HISTORY_KEY, JSON.stringify({ items: [] }));
      btn.removeAttribute("data-confirm");
      btn.textContent = "清空历史";
      this.renderHistory();
      toast("播放历史已清空");
    } else {
      btn.setAttribute("data-confirm", "1");
      btn.textContent = "再点一次确认";
      setTimeout(function () {
        if (btn.getAttribute("data-confirm") === "1") {
          btn.removeAttribute("data-confirm");
          btn.textContent = "清空历史";
        }
      }, 4000);
    }
  },

  refreshFavIndicators: function () {
    var keys = favKeyMap();
    function setStar(id, on) {
      var s = document.getElementById(id);
      if (s) { s.textContent = on ? "★" : "☆"; s.classList.toggle("on", on); }
    }
    var v = this.currentDetail;
    if (v) setStar("detailFavStar", !!keys[favKeyForVod(v)]);
    setStar("liveFavStar", this.currentLive ? !!keys[favKeyForLive(this.currentLive, this.currentLive._srcUrl || "")] : false);
    document.querySelectorAll("[data-favkey]").forEach(function (el) {
      var on = !!keys[el.getAttribute("data-favkey")];
      el.classList.toggle("on", on);
      if (el.classList.contains("fav-star")) el.textContent = on ? "★" : "☆";
    });
  },

  // ---------- 设置 ----------
  renderSettings: function () {
    var self = this;
    // 播放偏好选中态
    var mode = getPlayMode();
    document.querySelectorAll("#playModeList .play-mode-item").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-mode") === mode);
    });
    this.updateNetStatus();
    var vodBox = document.getElementById("vodSourceList");
    vodBox.innerHTML = "";
    this.vodSources.forEach(function (s, i) {
      var d = document.createElement("div");
      d.className = "source-item";
      d.innerHTML = '<div class="info"><div class="name">' + escHtml(s.name) + '</div><div class="url">' + escHtml(s.url) + '</div></div>';
      var del = document.createElement("button");
      del.className = "del"; del.textContent = "×";
      del.onclick = function () {
        self.vodSources.splice(i, 1);
        setVodSources(self.vodSources);
        self.init(); self.renderSettings(); toast("已删除");
      };
      d.appendChild(del);
      vodBox.appendChild(d);
    });
    var liveBox = document.getElementById("liveSourceList");
    liveBox.innerHTML = "";
    this.liveSources.forEach(function (s, i) {
      var d = document.createElement("div");
      d.className = "source-item";
      d.innerHTML = '<div class="info"><div class="name">' + escHtml(s.name) + '</div><div class="url">' + escHtml(s.url) + '</div></div>';
      var del = document.createElement("button");
      del.className = "del"; del.textContent = "×";
      del.onclick = function () {
        self.liveSources.splice(i, 1);
        setLiveSources(self.liveSources);
        self.init(); self.renderSettings(); toast("已删除");
      };
      d.appendChild(del);
      liveBox.appendChild(d);
    });
  },

  // 切换播放偏好：保存并即时更新选中态，下次起播生效
  setPlayMode: function (mode) {
    if (mode !== "smooth" && mode !== "quality" && mode !== "auto") return;
    storeSet("playMode", mode);
    document.querySelectorAll("#playModeList .play-mode-item").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-mode") === mode);
    });
    var net = netProfile(true);
    var label = mode === "auto"
      ? "自适应（播放优先起播，稳定后按网络调整）"
      : (mode === "quality" ? "画质优先" : "播放优先");
    toast("已切换：" + label + "（下次起播生效）");
    if (mode !== "auto") this._stopNetWatch();
    this.updateNetStatus();
  },

  // 设置页显示当前网络判定，便于理解自适应模式为何选了某个策略
  updateNetStatus: function () {
    var el = document.getElementById("netStatus");
    if (!el) return;
    var net = netProfile(true);
    var mode = getPlayMode();
    var desc = net.weak ? "弱网" : (net.good ? "良好" : "一般");
    var extra = net.type ? (" · " + net.type.toUpperCase()) : "";
    var strategy = mode === "auto"
      ? "起播播放优先 → 稳定后" + (net.good ? "画质优先" : "播放优先")
      : ({ smooth: "播放优先", quality: "画质优先" }[mode] || "播放优先");
    el.textContent = "当前网络：" + desc + extra + " → " + strategy;
  },

  addVodSource: function () {
    var n = document.getElementById("newVodName").value.trim();
    var u = document.getElementById("newVodUrl").value.trim();
    if (!n || !u) { toast("请填写名称和地址"); return; }
    this.vodSources.push({ name: n, url: u.replace(/\/+$/, "") });
    setVodSources(this.vodSources);
    document.getElementById("newVodName").value = "";
    document.getElementById("newVodUrl").value = "";
    this.init(); this.renderSettings(); toast("已添加");
  },

  addLiveSource: function () {
    var n = document.getElementById("newLiveName").value.trim();
    var u = document.getElementById("newLiveUrl").value.trim();
    if (!n || !u) { toast("请填写名称和地址"); return; }
    this.liveSources.push({ name: n, url: u });
    setLiveSources(this.liveSources);
    document.getElementById("newLiveName").value = "";
    document.getElementById("newLiveUrl").value = "";
    this.init(); this.renderSettings(); toast("已添加");
  }
};

// ================= 大屏横屏 / TV 遥控器焦点导航 =================
// 仅在 bigscreen 横屏版启用（原生 LeTVBridge.isBigScreen() 返回 true）。
// 原生层把遥控器方向键 / 确定键 / 媒体键转发到 App.tvKey(action)；
// 这里维护一个可视焦点环：方向键按几何距离移动高亮，确定键触发点击，
// 聚焦视频时左右快退/快进、确定键播放/暂停；原生全屏时直接作为播放控制。
App.tvActive = false;
App.tvFocusEl = null;

App.tvInit = function () {
  if (this.tvActive) return;   // init 可能被重复调用（增删源后），焦点引擎只初始化一次
  var b = bridge();
  var big = false;
  if (b && typeof b.isBigScreen === "function") {
    try { big = !!b.isBigScreen(); } catch (e) {}
  }
  if (!big) return;
  this.tvActive = true;
  document.documentElement.classList.add("bigscreen");
  // 仅内置 libVLC 软解的 4.3 电视版显示「软解」按钮；4.2 平板版不内置解码，不显示该入口
  if (this.softSupported()) document.documentElement.classList.add("soft-capable");
  var self = this;
  // 兜底：实体键盘事件若未被原生拦截时也走同一焦点引擎（TV 主路径为原生 dispatchKeyEvent）
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return; // 输入框交给输入法
    var map = { 37: "left", 38: "up", 39: "right", 40: "down", 13: "ok", 179: "playpause" };
    var act = map[e.keyCode];
    if (!act) return;
    e.preventDefault();
    self.tvKey(act);
  }, false);
  this.tvFocusDefaultSoon(120);
  // 触摸 / 鼠标操作时隐藏遥控器焦点红框，避免个别频道残留红框
  if (!this._tvPointerBound && typeof document.addEventListener === "function") {
    this._tvPointerBound = true;
    var clearTvRing = function () {
      var r = document.documentElement;
      if (r && r.classList) r.classList.remove("tv-ring");
    };
    document.addEventListener("touchstart", clearTvRing, true);
    document.addEventListener("mousedown", clearTvRing, true);
  }
};

// 遥控器按键统一入口：方向 → 移动焦点；确定 → 点击；媒体键 → 播放控制
App.tvKey = function (action) {
  if (!this.tvActive || !action) return;
  if (action === "ok" || action === "left" || action === "right" || action === "up" || action === "down") {
    var rootEl = document.documentElement;
    if (rootEl && rootEl.classList) rootEl.classList.add("tv-ring");
  }
  var br = bridge();
  var fs = false;
  try { fs = !!(br && typeof br.isFullscreen === "function" && br.isFullscreen()); } catch (e) {}
  if (fs) {
    // 原生全屏（customView 覆盖 WebView）：方向键与确定键都转为播放控制
    if (action === "ok" || action === "playpause") { this.tvTogglePlay(); return; }
    if (action === "play") { this.tvSetPlaying(true); return; }
    if (action === "pause") { this.tvSetPlaying(false); return; }
    if (action === "left" || action === "rewind") { this.tvSeek(-10); return; }
    if (action === "right" || action === "forward") { this.tvSeek(10); return; }
    if (action === "next") { this.tvAdjacent(1); return; }
    if (action === "prev") { this.tvAdjacent(-1); return; }
    return;
  }
  if (action === "playpause") { this.tvTogglePlay(); return; }
  if (action === "play") { this.tvSetPlaying(true); return; }
  if (action === "pause") { this.tvSetPlaying(false); return; }
  if (action === "rewind") { this.tvSeek(-10); return; }
  if (action === "forward") { this.tvSeek(10); return; }
  if (action === "next") { this.tvAdjacent(1); return; }
  if (action === "prev") { this.tvAdjacent(-1); return; }
  if (!this.tvFocusEl || !this.tvIsFocusable(this.tvFocusEl)) {
    // 首次按键或焦点失效：先显示默认焦点，不误触发操作
    this.tvFocusFirst();
    return;
  }
  if (action === "ok") { this.tvClick(this.tvFocusEl); return; }
  if (action === "left" || action === "right" || action === "up" || action === "down") {
    // 聚焦视频：左右快退/快进 10 秒，上下移出到其它可选元素
    if (this.tvFocusEl.tagName === "VIDEO" && (action === "left" || action === "right")) {
      this.tvSeek(action === "left" ? -10 : 10);
      return;
    }
    this.tvMove(action);
  }
};

App.tvVideo = function () {
  if (this.page === "live") return document.getElementById("livePlayer");
  if (this.page === "detail") return document.getElementById("player");
  return this.activeVideo();
};
App.tvSetPlaying = function (play) {
  var v = this.tvVideo();
  if (!v) return;
  try {
    if (play) {
      var p = v.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } else {
      v.pause();
    }
  } catch (e) {}
};
App.tvTogglePlay = function () {
  var v = this.tvVideo();
  if (!v) return;
  this.tvSetPlaying(!!v.paused);
};
App.tvSeek = function (delta) {
  var v = this.tvVideo();
  if (!v) return;
  if (!isFinite(v.duration)) { toast("当前播放不支持快进/快退"); return; }
  try {
    var t = Math.max(0, Math.min(v.duration, (v.currentTime || 0) + delta));
    v.currentTime = t;
    toast((delta < 0 ? "快退 " : "快进 ") + Math.abs(delta) + " 秒");
  } catch (e) {}
};
App.tvAdjacent = function (delta) {
  if (this.page !== "live" && this.page !== "detail") return;
  if (!this.tvVideo()) return;
  this.playAdjacent(delta);
};

App.tvClick = function (el) {
  if (!el) return;
  if (el.tagName === "VIDEO") { this.tvTogglePlay(); return; }
  if (el.tagName === "INPUT") { try { el.focus(); } catch (e) {} return; }
  try { el.click(); } catch (e) {}
  var self = this;
  setTimeout(function () { if (self.tvActive) self.tvEnsureFocus(); }, 100);
};

// 大屏版播放器「全屏」按钮：先请原生注入合成手势建立 User Activation，再回调 tvFullscreenNow
App.tvRequestFullscreen = function () {
  var b = bridge();
  if (b && typeof b.enterTvFullscreen === "function") {
    try { b.enterTvFullscreen(); return; } catch (e) {}
  }
  this.tvFullscreenNow();
};

// 对当前播放视频发起全屏请求。webkitEnterFullscreen 起播缓冲期常抛错，
// 故有限次退避重试，直到原生 isFullscreen() 报告已进入全屏（或播放被切页停止）。
App.tvFullscreenNow = function () {
  if (this.isInFullscreen()) return true;
  var self = this, tries = 0;
  var tryEnter = function () {
    if (self.isInFullscreen()) return true;
    if (self.page !== "detail" && self.page !== "live") return false;   // 已切页，放弃
    var v = self.tvVideo();
    if (!v) return false;
    if (tries === 0 && !(v.currentSrc || v.src)) { toast("请先播放影片再进入全屏"); return false; }
    try {
      if (typeof v.webkitEnterFullscreen === "function") {
        v.webkitEnterFullscreen();
      } else if (typeof v.requestFullscreen === "function") {
        var p = v.requestFullscreen();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } else if (typeof v.webkitRequestFullscreen === "function") {
        v.webkitRequestFullscreen();
      }
    } catch (e) {}
    tries++;
    if (tries < 8) setTimeout(tryEnter, 180 + tries * 70);
    return true;
  };
  return tryEnter();
};

App.tvModal = function () {
  var m = document.querySelector(".disclaimer-mask.show");
  if (m) return m;
  m = document.querySelector(".fav-mask.show");
  if (m) return m;
  return null;
};

App.tvIn = function (el, id) {
  var box = document.getElementById(id);
  return !!(box && el && box.contains(el));
};

// 收集当前可聚焦元素：弹窗打开时只在弹窗内导航；否则为侧边导航 + 当前页面内容
App.tvFocusables = function () {
  var modal = this.tvModal();
  var list, out = [], i, el, r;
  if (modal) {
    list = modal.querySelectorAll("button, input, .fav-option");
  } else {
    list = document.querySelectorAll(
      "#tabbar .tab, #topbar .brand, .page.active button, .page.active input, " +
      ".page.active video, .page.active .card, .page.active .hot-tab, " +
      ".page.active .fav-folder, .page.active .play-mode-item, " +
      ".page.active .fav-live-row, .page.active .history-row");
  }
  for (i = 0; i < list.length; i++) {
    el = list[i];
    if (!el.getClientRects || el.getClientRects().length === 0) continue;
    r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    out.push(el);
  }
  return out;
};

App.tvIsFocusable = function (el) {
  if (!el || !el.getClientRects || el.getClientRects().length === 0) return false;
  var modal = this.tvModal();
  if (modal) {
    if (!modal.contains(el)) return false;
  } else {
    var dm = document.getElementById("disclaimerMask");
    var fm = document.getElementById("favMask");
    if (dm && dm.contains(el)) return false;
    if (fm && fm.contains(el)) return false;
  }
  var r = el.getBoundingClientRect();
  return r.width >= 2 && r.height >= 2;
};

App.tvSetFocus = function (el, silent) {
  if (!el) return;
  var hosts = document.querySelectorAll(".tv-focus-host");
  for (var h = 0; h < hosts.length; h++) hosts[h].classList.remove("tv-focus-host");
  if (this.tvFocusEl && this.tvFocusEl.classList) this.tvFocusEl.classList.remove("tv-focus");
  this.tvFocusEl = el;
  el.classList.add("tv-focus");
  // 视频元素自身无法描边：高亮其外层播放器容器
  if (el.tagName === "VIDEO" && el.parentNode && el.parentNode.classList) {
    el.parentNode.classList.add("tv-focus-host");
  }
  if (el.tagName === "INPUT") {
    try { el.focus(); } catch (e) {}
  } else if (document.activeElement && document.activeElement.tagName === "INPUT" && document.activeElement !== el) {
    try { document.activeElement.blur(); } catch (e) {}
  }
  if (!silent && !this.tvIn(el, "tabbar")) {
    this.tvScrollVisible(el);
  }
};

// 将焦点元素在其可滚动祖先（如单行分集横向滚动容器）与视口内滚动到完全可见
App.tvScrollVisible = function (el) {
  if (!el || !el.getBoundingClientRect) return;
  var r = el.getBoundingClientRect();
  var p = el.parentNode;
  var pad = 8;
  while (p && p !== document.body && p !== document.documentElement) {
    var st = window.getComputedStyle ? window.getComputedStyle(p) : null;
    var ox = st ? (st.overflowX || "") : "";
    var oy = st ? (st.overflowY || "") : "";
    if (/auto|scroll/.test(ox) || /auto|scroll/.test(oy)) {
      var pr = p.getBoundingClientRect();
      var dx = 0, dy = 0;
      if (/auto|scroll/.test(ox) && p.scrollWidth > p.clientWidth + 1) {
        if (r.left < pr.left) dx = r.left - pr.left;
        else if (r.right > pr.right - pad) dx = r.right - pr.right + pad;
      }
      if (/auto|scroll/.test(oy) && p.scrollHeight > p.clientHeight + 1) {
        if (r.top < pr.top) dy = r.top - pr.top;
        else if (r.bottom > pr.bottom - pad) dy = r.bottom - pr.bottom + pad;
      }
      if (dx || dy) {
        if (dx) p.scrollLeft = Math.max(0, Math.min(p.scrollWidth - p.clientWidth, p.scrollLeft + dx));
        if (dy) p.scrollTop = Math.max(0, Math.min(p.scrollHeight - p.clientHeight, p.scrollTop + dy));
        r = el.getBoundingClientRect();
      }
    }
    p = p.parentNode;
  }
  if (r.top < 62 || r.bottom > window.innerHeight - 6 || r.left < 4 || r.right > window.innerWidth - 4) {
    try { el.scrollIntoView({ block: "center", inline: "nearest" }); }
    catch (e2) { try { el.scrollIntoView(); } catch (e3) {} }
  }
};

// 按几何位置寻找方向上最近的元素：主轴距离 + 副轴偏差加权，优先同行/同列
App.tvMove = function (dir) {
  var cur = this.tvFocusEl;
  if (!cur) { this.tvFocusFirst(); return; }
  // 单列纵向分集内上下键按序移动，由 tvScrollVisible 自动滚动到可见位置
  var epBox = document.getElementById("episodeList");
  if (epBox && (dir === "up" || dir === "down") &&
      cur.parentNode === epBox && epBox.contains(cur)) {
    var eps = epBox.querySelectorAll("button");
    var idx = -1;
    for (var k = 0; k < eps.length; k++) { if (eps[k] === cur) { idx = k; break; } }
    var epNext = idx >= 0 ? eps[idx + (dir === "down" ? 1 : -1)] : null;
    if (epNext && epNext.getBoundingClientRect && epNext.getBoundingClientRect().width >= 2) {
      this.tvSetFocus(epNext);
    }
    return;
  }
  var cr = cur.getBoundingClientRect();
  var ccx = cr.left + cr.width / 2, ccy = cr.top + cr.height / 2;
  var items = this.tvFocusables();
  var best = null, bestScore = Infinity;
  for (var i = 0; i < items.length; i++) {
    var el = items[i];
    if (el === cur) continue;
    if (cur.contains && cur.contains(el)) continue;         // 不进入当前卡片内部
    if (el.contains && el.contains(cur)) continue;          // 不跳回当前元素的父级
    var r = el.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var dx = x - ccx, dy = y - ccy;
    var main, sub;
    if (dir === "right") { if (dx <= 4) continue; main = dx; sub = Math.abs(dy); }
    else if (dir === "left") { if (dx >= -4) continue; main = -dx; sub = Math.abs(dy); }
    else if (dir === "down") { if (dy <= 4) continue; main = dy; sub = Math.abs(dx); }
    else { if (dy >= -4) continue; main = -dy; sub = Math.abs(dx); }
    var score = main + sub * 2.4;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) { this.tvSetFocus(best); return; }
  // 页面上方无候选时，回到当前侧边导航项（方便重新进入页面）
  if (dir === "up" && !this.tvIn(cur, "tabbar")) {
    var tab = document.querySelector("#tabbar .tab.active");
    if (tab) this.tvSetFocus(tab);
  }
};

App.tvDefaultFocus = function () {
  var modal = this.tvModal();
  if (modal) return modal.querySelector("button, input, .fav-option");
  var p = this.page;
  if (p === "home") return document.getElementById("searchBtn") || document.querySelector("#tabbar .tab.active");
  if (p === "detail") return document.getElementById("player") || document.querySelector("#page-detail .back-btn");
  if (p === "live") {
    var ch = document.querySelector("#channelList button.active") || document.querySelector("#channelList button");
    return ch || document.getElementById("liveFilter");
  }
  if (p === "fav") return document.querySelector("#page-fav .fav-tab.active") || document.querySelector("#favGrid .card");
  if (p === "history") return document.querySelector("#page-history .fav-tab.active") || document.querySelector("#historyGrid .history-row");
  if (p === "settings") return document.querySelector("#playModeList .play-mode-item.active") || document.querySelector("#playModeList .play-mode-item");
  return document.querySelector("#tabbar .tab.active") || this.tvFocusables()[0];
};

App.tvFocusFirst = function () {
  var el = this.tvDefaultFocus() || this.tvFocusables()[0];
  if (el) this.tvSetFocus(el);
};

App.tvEnsureFocus = function () {
  if (!this.tvActive) return;
  if (this.tvFocusEl && this.tvIsFocusable(this.tvFocusEl)) return;
  this.tvFocusFirst();
};

App.tvFocusDefaultSoon = function (delay) {
  var self = this;
  setTimeout(function () {
    if (!self.tvActive) return;
    if (self.tvFocusEl && self.tvIsFocusable(self.tvFocusEl)) return;
    var def = self.tvDefaultFocus();
    if (def) self.tvSetFocus(def, true);
  }, delay || 100);
};

// 页面切换后：焦点在侧边栏/顶部栏则保留（用户从导航切换），否则聚焦新页面的默认项
App.tvOnPageChange = function () {
  var self = this;
  setTimeout(function () {
    if (!self.tvActive) return;
    var cur = self.tvFocusEl;
    if (cur && self.tvIsFocusable(cur) && (self.tvIn(cur, "tabbar") || cur.id === "topbar" || (cur.parentNode && cur.parentNode.id === "topbar"))) return;
    var def = self.tvDefaultFocus();
    if (def) self.tvSetFocus(def);
  }, 90);
};

// ---------- 内置软解（大屏版 libVLC 原生软解层） ----------
App.softActive = false;
App._softUrl = "";

// 当前安装包是否内置软解模块：bigscreen 版返回 true，mobile 版桩返回 false
App.softSupported = function () {
  var b = bridge();
  if (!b || typeof b.softAvailable !== "function" || typeof b.softPlay !== "function") return false;
  try { return !!b.softAvailable(); } catch (e) { return false; }
};

// 直播源在 WebView 里解不了（HLS 致命错误 / 非 HLS 直链 error / 12 秒无响应）时的自动兜底：
// 仅直播页、仅已选频道、且当前安装包内置软解时生效；点播与手机版仍走原有提示
App.trySoftFallback = function (url) {
  if (this.softActive || this.page !== "live") return false;
  if (!this.currentLive) return false;
  if (url && this.currentPlayUrl && url !== this.currentPlayUrl) return false;   // 过期的回调不处理
  if (!this.softSupported()) return false;
  return this.startSoftPlay(this.currentPlayUrl || url || "");
};

// 启动内置软解：手动点「软解」按钮或自动兜底都走这里。
// 先停掉 WebView 内播放（避免两路同时出声），再让原生层接管；切台复用同一原生播放层
App.startSoftPlay = function (url) {
  var ch = this.currentLive;
  if (!url) url = ch ? (ch.u || ch.url || "") : (this.currentPlayUrl || "");
  if (!url) { toast("请先选择一个频道"); return false; }
  if (!this.softSupported()) { toast("当前版本不支持内置软解"); return false; }
  var br = bridge();
  var title = (ch && (ch.t || ch.title)) || "直播频道";
  this.softActive = true;   // 先置位：stopPlayer 触发的 error 事件不会再次进入兜底
  this._softUrl = url;
  clearTimeout(this._playTimer);
  this._stopNetWatch();
  if (this.hls) { try { this.hls.destroy(); } catch (e) {} this.hls = null; }
  var lv = document.getElementById("livePlayer");
  if (lv) {
    if (this._onVideoError) { try { lv.removeEventListener("error", this._onVideoError); } catch (e) {} }
    this._onVideoError = null;
    stopPlayer(lv);
  }
  var hint = document.getElementById("livePlayerHint");
  if (hint) { hint.textContent = "内置软解播放中"; hint.style.display = "flex"; }
  try {
    br.softPlay(url, title);
  } catch (e) {
    this.softActive = false;
    toast("软解启动失败");
    return false;
  }
  return true;
};

// 原生软解层退出（返回键 / 切页 / 切后台）后复位前端状态
App.onSoftExit = function () {
  this.softActive = false;
  this._softUrl = "";
  if (this.page === "live") {
    var hint = document.getElementById("livePlayerHint");
    if (hint) { hint.textContent = "选择频道开始播放"; hint.style.display = "flex"; }
    if (this.tvActive) { this.tvFocusEl = null; this.tvFocusDefaultSoon(80); }
  }
};

// 软解层内按上下键 / 上一曲下一曲：按频道列表顺序切台，并继续在原生软解层播放
App.onSoftNav = function (delta) {
  if (this.page !== "live" || !this.liveChannels.length) return null;
  var list = this.liveChannels;
  var curUrl = this.currentLive ? (this.currentLive.u || this.currentLive.url) : "";
  var cur = -1, i;
  for (i = 0; i < list.length; i++) {
    if ((list[i].u || list[i].url) === curUrl) { cur = i; break; }
  }
  var next = cur < 0 ? 0 : cur + delta;
  if (next < 0) { toast("已是第一个频道"); return null; }
  if (next >= list.length) { toast("已是最后一个频道"); return null; }
  var ch = list[next];
  var chUrl = ch.u || ch.url;
  var title = ch.t || ch.title || "频道";
  this.currentLive = ch;
  this.updateLiveChannelName();
  this.currentPlayUrl = chUrl;
  var box = document.getElementById("channelList");
  if (box) {
    var hit = null;
    box.querySelectorAll("button[data-url]").forEach(function (b) {
      var on = b.getAttribute("data-url") === chUrl;
      b.classList.toggle("active", on);
      if (on) hit = b;
    });
    if (hit && typeof hit.scrollIntoView === "function") {
      try { hit.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
    }
  }
  this.refreshFavIndicators();
  this.recordHistory(chUrl, { id: "livePlayer" });
  if (this.softActive) {
    this._softUrl = chUrl;
    var b = bridge();
    if (b && typeof b.softPlay === "function") { try { b.softPlay(chUrl, title); } catch (e) {} }
  } else {
    this.startSoftPlay(chUrl);
  }
  toast("正在播放：" + title);
  return ch;
};

// ---------- 工具 ----------
function stopPlayer(video) {
  if (!video) return;
  try { video.pause(); video.removeAttribute("src"); video.load(); } catch (e) {}
}
function escHtml(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function escAttr(s) { return escHtml(s); }
function stripTags(s) {
  return String(s == null ? "" : s).replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

// ---------- 启动 ----------
document.addEventListener("DOMContentLoaded", function () { App.init(); });
