<div align="center">

# LeTV

**Android 独立影视客户端 · 手机版 + LeTV for tablet（平板）+ LeTV for television（电视）**

[![Version](https://img.shields.io/badge/version-V4.3-e5484d?style=flat-square)](https://github.com/bandunrourou/LeTV/releases)
[![Android](https://img.shields.io/badge/Android-5.0%2B-3ddc84?style=flat-square&logo=android&logoColor=white)](https://github.com/bandunrourou/LeTV/releases)
[![Phone](https://img.shields.io/badge/手机版-V4.1-4c6ef5?style=flat-square)](https://github.com/bandunrourou/LeTV/releases/tag/V4.1)
[![Tablet](https://img.shields.io/badge/LeTV%20for%20tablet-V4.2-2f9e44?style=flat-square)](https://github.com/bandunrourou/LeTV/releases/download/V4.2/LeTV4.2-tablet.apk)
[![Television](https://img.shields.io/badge/LeTV%20for%20television-V4.3-e677d7?style=flat-square)](https://github.com/bandunrourou/LeTV/releases/download/V4.3/LeTV4.3-television.apk)
[![Purpose](https://img.shields.io/badge/用途-学习研究-868e96?style=flat-square)](#免责声明)

[下载手机版 V4.1](https://github.com/bandunrourou/LeTV/releases/download/V4.1/LeTV4.1.apk) · [下载 LeTV for tablet V4.2](https://github.com/bandunrourou/LeTV/releases/download/V4.2/LeTV4.2-tablet.apk) · [下载 LeTV for television V4.3](https://github.com/bandunrourou/LeTV/releases/download/V4.3/LeTV4.3-television.apk) · [问题反馈](https://github.com/bandunrourou/LeTV/issues)

</div>

---

## 简介

LeTV 是一款面向 Android 的独立影视客户端：界面、脚本、播放器、直播数据全部打包进单个 APK，**不需要电脑、不需要 Node、不需要服务端**，也不依赖外部 CDN。

应用直接对接公开的苹果 CMS v10 点播接口与 m3u 直播列表，提供多源并发搜索、线路自动择优、直播测速排序、收藏夹与播放历史等完整功能，并针对弱网与低配设备做了系统性优化。

项目按设备形态拆分为三个独立发行版本，包名独立、可同时安装：

| 版本 / 应用名 | 适用设备 | 说明 |
| --- | --- | --- |
| **V4.1 `LeTV for phone`**（`LeTV4.1.apk`） | 手机、小尺寸平板 | 竖屏界面、旋转自动全屏、多方式投屏；4.1 修复了部分机型首页「搜索」按钮过小、点击无反应的问题 |
| **V4.2 `LeTV for tablet`**（`LeTV4.2-tablet.apk`） | 平板 | 固定横屏、左侧竖向导航、遥控器焦点导航与完整投屏能力；**不内置解码器**，仅依赖系统 WebView（hls.js），安装包约 334 KB |
| **V4.3 `LeTV for television`**（`LeTV4.3-television.apk`） | Android TV / 电视盒子 | 固定横屏、与平板版相同的宽屏布局与遥控器焦点导航；**内置 libVLC 3.7.0 软解模块**兜底电视无法解码的 m3u8 / TS 直播源；**去掉屏幕分享 / 投屏功能与显示**，仅保留 2 项必要权限，安装包约 40.6 MB |


三个版本共用同一套前端与原生容器，并保留 3.29 红牛源搜索修复、3.28 直播全量索引等既有能力。4.4 阶段完成的横屏布局优化（侧栏品牌位、窄幅详情页与单列分集、直播单列频道与左上角频道名）已并入 4.2 平板版与 4.3 电视版。

![LeTV for tablet / LeTV for television 横屏首页（模拟运行）](../screenshots/home-tv.png)

> 上图为横屏版首页在 1280×720 画面下的模拟运行截图：左侧竖向导航、搜索栏、影视榜单标签与 6 列海报网格，侧栏底部为 ▶ 在上、LeTV 在下的满宽品牌位，红色描边是遥控器默认焦点（搜索按钮）。海报为演示用示例图，实际运行时由榜单接口返回。

---

## 下载与安装

**手机版 V4.1（竖屏）**

| 项目 | 值 |
| --- | --- |
| 安装包 | [`LeTV4.1.apk`](https://github.com/bandunrourou/LeTV/releases/download/V4.1/LeTV4.1.apk)（310,462 字节，约 303 KB） |
| 版本 | V4.1（versionCode 39） |
| 包名 | `com.letv.webview` |
| 系统要求 | Android 5.0（API 21）及以上 |
| 屏幕方向 | 固定竖屏（`portrait`，播放全屏可横屏） |
| 内置解码 | **无第三方解码库**，仅 WebView + hls.js |
| 投屏 | 支持（分享、其他播放器、复制地址、系统无线投屏、DLNA + 本地转发代理） |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| MD5 | `1a1278002b309bc814256f2be3a00759` |

**平板版 V4.2 — `LeTV for tablet`（不内置解码，保留投屏）**

| 项目 | 值 |
| --- | --- |
| 安装包 | [`LeTV4.2-tablet.apk`](https://github.com/bandunrourou/LeTV/releases/download/V4.2/LeTV4.2-tablet.apk)（341,985 字节，约 334 KB） |
| 版本 | V4.2（versionCode 40） |
| 应用名 | `LeTV for tablet` |
| 包名 | `com.letv.webview.tablet`（独立包名，可与手机版 / 电视版共存） |
| 系统要求 | Android 5.0（API 21）及以上；平板 |
| 屏幕方向 | 固定横屏（`sensorLandscape`） |
| 内置解码 | **无第三方解码库**，仅 WebView + hls.js |
| 投屏 | 支持（分享、其他播放器、复制地址、系统无线投屏、DLNA + 本地转发代理） |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| MD5 | `d4b8d6c2ffc19d6d19c36a42a00e3d9a` |

**电视版 V4.3 — `LeTV for television`（内置解码，无屏幕分享）**

| 项目 | 值 |
| --- | --- |
| 安装包 | [`LeTV4.3-television.apk`](https://github.com/bandunrourou/LeTV/releases/download/V4.3/LeTV4.3-television.apk)（42,553,901 字节，约 40.6 MB） |
| 版本 | V4.3（versionCode 41） |
| 应用名 | `LeTV for television` |
| 包名 | `com.letv.webview.tv`（独立包名，可与手机版 / 平板版共存） |
| 系统要求 | Android 5.0（API 21）及以上；Android TV、电视盒子 |
| 屏幕方向 | 固定横屏（`sensorLandscape`），含 `LEANBACK_LAUNCHER` 桌面入口与 banner |
| 内置解码 | WebView（hls.js）+ 原生 libVLC 3.7.0 软解兜底（FFmpeg） |
| 投屏 / 屏幕分享 | **已移除**：无全屏「投屏」按钮、无分享弹窗与 DLNA / 代理代码 |
| 权限 | 仅 `INTERNET`、`ACCESS_NETWORK_STATE` 2 项 |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| MD5 | `c7066eff63af40fb5bd92aa9c75760c5` |

> libVLC 软解库仅内置于电视版，安装包约 40.6 MB、安装后占用约 100 MB；平板版与手机版不含软解模块，均约 330 KB。



**安装步骤**

1. 下载对应 APK 并复制到设备。
2. 点击安装；如系统提示「未知来源」，请允许本次安装。电视 / 盒子可拷入 U 盘安装，或连接电脑执行 `adb install LeTV4.3-television.apk`。
3. 首次启动会展示免责声明，阅读并点击「我已阅读并同意」后进入应用；不同意将直接退出。
4. 同意状态保存在本地，卸载应用后清除。

> **升级兼容**：3.10 及之后的正式版本使用同一张 `CN=LeTV` 证书。手机版 4.1 可直接覆盖 3.10+ 旧版并保留收藏、历史、偏好与自定义源；3.9 及更早版本为调试签名，升级前需先卸载。电视版 `com.letv.webview.tv` 可直接覆盖旧版横屏包（同签名同包名）并保留收藏、历史与自定义源；平板版 `com.letv.webview.tablet` 为独立包名，与手机版、电视版互不覆盖，可同时安装。

---

## 核心特性

| 模块 | 能力 |
| --- | --- |
| 首页榜单 | 电影周榜、国产剧周榜、海外剧周榜、国内综艺、海外综艺、百度热播剧，双域名竞速 + 本地兜底 |
| 多源搜索 | 默认内置豪华资源、360资源、红牛三个采集源；并发请求、先到先显、真实分页「加载更多」 |
| 点播播放 | 自动探测各线路并择优、线路速度标注、剧集切换、画质优先 / 播放优先 / 自适应 |
| 直播 | 217 个内置频道 + iptv-org 全量索引（合并约 1.15 万频道），进入自动测速三色排序，10 分钟后台复测 |
| 全屏体验 | 旋转自动进 / 退全屏、右上角旋转锁定、全屏左右滑动切换频道 / 影片 / 剧集；横屏版改为「全屏」按钮进入、返回键退出 |
| 投屏（手机版 / 平板版） | 分享、其他播放器、复制地址、系统屏幕镜像、DLNA；内置本地转发代理解决电视不支持 HLS 的问题；电视版已移除 |
| 收藏 | 影片 / 频道分栏，支持自建文件夹，播放画面与卡片均可一键星标 |
| 播放历史 | 自动记录点播与直播，支持全部 / 影片 / 频道筛选、单条删除、清空 |
| 弱网优化 | 自动识别弱网并切换流畅策略、ABR 参数收紧、分片多重试、失败自动换线 |
| 设置与源管理 | 播放偏好切换、点播源 / 直播源自由增删、当前网络策略实时展示 |
| 大屏横屏（平板版 / 电视版） | 左侧竖向导航（▶ 在上、LeTV 在下的满宽品牌位位于侧栏底部，隐藏顶部栏）、首页多列卡片、详情窄幅右栏与单列分集、直播窄幅单列频道与左上角频道名、设置分栏；遥控器焦点导航与媒体键控制 |
| 直播软解（仅电视版） | 内置 libVLC 软解模块：直播源在 WebView 解不了时自动切换原生软解播放，也可手动点「软解」；软解层内可切台、暂停与快退快进；平板版与手机版不含该模块 |

---

## 功能介绍

### 首页 · 榜单与搜索

- 默认展示六类影视榜单，数据来自 60s API，两个备用域名同时请求、先返回者生效，结果缓存 30 分钟；两个域名都失败时展示本地兜底榜单，首页不会空白。
- 点击榜单卡片会自动填入片名并发起搜索。
- 搜索框支持回车或输入法搜索键直接搜索；多个点播源并发请求，哪个源先返回就先显示。
- 搜索支持真实翻页：点击「加载更多」按 `pg=2, 3…` 向各源请求下一页，按「源 + 影片 ID / 名称」去重，全部源耗尽后按钮自动隐藏。
- 相同搜索 10 分钟内命中缓存秒开，并在后台静默刷新；刷新结果整体替换缓存，不产生重复条目。

### 点播 · 播放与选线

- 打开影片后自动探测各线路首集连通性与持续吞吐，选择最优线路起播；探测结果缓存 2 小时。
- 线路按钮显示实测速度；手动切换线路或剧集后，自动择优立即让位，不打断用户选择。
- 线路反复失败时自动切换次优线路（最多 2 次）并提示。
- 播放控制使用 WebView 原生播放器，播放器「⋮」菜单可调整播放速度。
- 三种播放偏好（设置页切换，下次起播生效）：

| 模式 | 策略 |
| --- | --- |
| 播放优先（默认） | 低码率起播、25 秒加厚缓冲、按屏幕限码率、分片多次重试，网络不稳时更流畅 |
| 画质优先 | 起播不锁低码率、解除屏幕尺寸限码率、更大缓冲上限（60 秒 / 64 MB），网络好时画质更佳 |
| 自适应 | 起播统一按播放优先稳住；连续 8 秒无卡顿后按网络自动调整，每 10 秒复查一次 |

- 识别到 2G / 3G、下行低于 1.5 Mbps、RTT 高于 300 ms 或省流量模式时，即使选择画质优先也会自动按弱网流畅策略起播，网络恢复后回到用户偏好。

### 直播 · 频道与测速

- **内置快照**：本地 `live_data.js` 内置 217 个已筛选频道（推荐·中国 / 推荐·中文 / 推荐·新闻），读取即显示，无需联网。
- **全量索引**：内置「全量索引（iptv-org · 自动更新）」源，按 URL 去重后与内置频道合并，共约 11,579 个频道；内置频道优先排前。
- **性能保护**：全量索引首次拉取约 2.6 MB，使用独立 30 秒超时；列表分段渲染（每次 400 个，底部「加载更多」），搜索仍覆盖全部频道；测速只针对已渲染频道。
- **自动测速**：进入直播页即分批并发探测，测速结果直接标注在频道上并排序；结果缓存 24 小时，播放中每 10 分钟后台复测且只更新颜色、不重排列表。

| 标记 | 含义 |
| --- | --- |
| 绿色 | 快：延迟小于 1 秒 |
| 黄色 | 慢：延迟 1～3 秒 |
| 红色 | 极慢：延迟不低于 3 秒 |
| 无标记 | 未测完或暂不可达，不参与失效沉底 |

- 所有直播源频道合并为单一列表，顶部筛选框按频道名实时过滤；设置页可增删直播源，返回直播页后生效。电视版若仍无法播放，会自动或可手动切换「软解」（见下一问）。
- 切到任意其他页面会立即停止当前播放并释放播放器；播放中滑动切台后，收藏星标同步更新。
- **解码兜底（仅 4.3 电视版）**：部分电视 / 盒子的 WebView 缺少硬件解码器或不支持 MSE，直播 m3u8 无法播放。此类情况会自动切换到内置 libVLC 原生软解层，也可在直播播放器右上角点「软解」手动开启，详见「平板版与电视版（横屏）· 内置软解」。

### 全屏 · 旋转与手势

- 点击播放器全屏按钮进入横屏沉浸式全屏；退出时恢复竖屏与系统状态栏。
- 播放中转横屏自动进入全屏、转回竖屏自动退出；未在播放时旋转不会误入全屏。方向判定由加速度传感器持续采样驱动，采用磁滞阈值与 500 ms 状态对账，避免临界角度反复切换与旋转丢失。
- 全屏右上角锁形按钮可锁定 / 解锁方向：锁定时锁梁闭合，旋转不再自动切换；解锁后立即按当前物理方向校正一次。锁定状态跨重启保留。
- 全屏状态下左右滑动切换内容，到首尾自动停止：

| 页面 | 滑动手势 |
| --- | --- |
| 直播 | 上一个 / 下一个频道 |
| 单片电影 | 搜索结果中的上一部 / 下一部影片 |
| 多集剧集 | 上一集 / 下一集 |

### 投屏 · 五种方式（手机版 / 4.2 平板版）

> 4.3 电视版（`LeTV for television`）已去掉屏幕分享 / 投屏功能和入口，本节仅适用于手机版与 `LeTV for tablet`。

全屏播放器左上角「投屏」按钮弹出投屏菜单：

| 方式 | 说明 | 前提 |
| --- | --- | --- |
| 分享给投屏 App | 将当前播放地址作为文本分享给微信、浏览器、乐播等已安装应用 | 无 |
| 用其他播放器打开 | 将地址交给本机其他播放器（自带投屏能力），m3u8 以 `application/x-mpegURL` 声明 | 本机装有播放器 |
| 复制播放地址 | 复制当前真实播放地址到剪贴板 | 无 |
| 系统无线投屏 | 屏幕镜像（Miracast / WiFi Display）：手机解码，电视只收画面，兼容性最好 | 系统支持无线显示 |
| 局域网设备（DLNA） | 搜索同一局域网内的 DLNA 设备并推送播放；默认通过本机转发代理输出标准 TS 流 | 手机与电视在同一 Wi-Fi |

**DLNA 与本地转发代理**

- 推送地址形如 `http://<手机局域网 IP>:8899/stream?u=<原始地址>`，由手机代为请求源站并补上浏览器 UA 与 Referer，绕过防盗链。
- m3u8 经 master 选路、相对路径解析、AES-128 分片解密后，拼接为连续 MPEG-TS 流输出，电视按普通 TS 解码，解决电视不认 HLS 导致的黑屏问题。
- 代理仅监听局域网 8899 端口，不新增系统权限；停止投屏、退出全屏、切后台或退出应用时自动关闭并释放端口。
- 退出全屏、切到后台或退出应用时自动发送 DLNA 停止指令。手机需保持 Wi-Fi 连接；部分路由器的 AP 隔离会阻断电视访问手机，需在路由器关闭。

### 收藏

- 收藏页分「影片」「频道」两栏，数据互不影响，可各自建立文件夹。
- 收藏入口：点播播放画面右上角星标、点播详情 / 搜索结果卡片右上角星标、直播画面或频道按钮右上角星标。
- 收藏时可选择任意文件夹或现场新建；已收藏条目显示「✓」并可直接取消。
- 删除文件夹时，其中收藏自动移入「默认收藏」，不会丢失。
- 点击收藏条目直接进入影片详情或播放频道；若对应直播源已被删除，会自动补回。

### 播放历史

- 点播与直播起播即自动记录，同一影片或频道只保留最新一次及所看剧集，最多保留 80 条，按时间倒序。
- 支持「全部 / 影片 / 频道」筛选、单条删除；「清空历史」需二次点击确认。
- 点击历史影片恢复上次所看剧集，点击历史频道自动补回源并播放。

### 设置

- **播放偏好**：播放优先 / 画质优先 / 自适应，下方实时显示「当前网络 → 当前策略」。
- **点播源**：查看、启用或删除点播源；输入名称与苹果 CMS v10 接口地址即可添加（如 `https://example.com/api.php/provide/vod`）。
- **直播源**：查看、启用或删除直播源；支持添加 m3u / m3u8 列表地址。
- **关于**：版本说明与免责声明入口。

### 系统返回键

- 全屏播放时：先退出全屏。
- 在详情页 / 直播 / 收藏 / 历史 / 设置页：返回首页。
- 在首页：退出应用。
- 首次启动的免责声明不可用返回键绕过。

---

## 使用指南

### 快速上手

1. **看榜单 / 搜影片**：首页输入片名或关键词，点击「搜索」或按回车；点击结果卡片进入详情页并自动选线起播。
2. **选集与切源**：详情页下方选择剧集；线路按钮显示实测速度，可随时手动切换。
3. **看直播**：底部「直播」标签 → 等待自动测速完成 → 优先点击绿色频道；用顶部筛选框按名称查找，点击底部「加载更多」展开更多频道。
4. **全屏观看**：直接旋转手机横置即可自动进入全屏；竖回自动退出。也可点击播放器全屏按钮。
5. **投屏到电视**（仅手机版 / 平板版；电视版无此功能）：
   - 电视支持 DLNA 且与手机在同一 Wi-Fi → 全屏后点左上角「投屏」→ 选择「局域网设备（DLNA）」，推荐走本地转发；
   - 电视格式兼容性差 → 选择「系统无线投屏」，用屏幕镜像让手机解码、电视只显示画面；
   - 其他情况 → 「复制播放地址」到电视浏览器，或「用其他播放器打开」。
6. **管理收藏与历史**：底部对应标签页操作；收藏支持文件夹分类，历史支持按类型筛选与清空。

### 操作速查

| 操作 | 方式 |
| --- | --- |
| 搜索 | 首页搜索框输入后点「搜索」或按回车 |
| 切换线路 | 详情页线路按钮 |
| 切换剧集 | 详情页剧集列表，或全屏左右滑动 |
| 切换直播频道 | 频道列表点击，或全屏左右滑动 |
| 进入 / 退出全屏 | 旋转手机，或播放器全屏按钮 |
| 锁定方向 | 全屏右上角锁形按钮 |
| 退出全屏 | 系统返回键，或转回竖屏 |
| 收藏 / 取消收藏 | 播放画面或卡片右上角星标 |
| 投屏 | 全屏左上角「投屏」按钮（仅手机版 / 平板版；电视版无） |
| 调播放速度 | 播放器原生「⋮」菜单 |

### 使用建议

- 网络不稳定时保持「自适应」或「播放优先」；Wi-Fi 良好且追求清晰度时可选「画质优先」。
- 直播频道数量多，建议用筛选框定位常看频道，或直接收藏。
- 首次进入直播页需拉取全量索引（数秒），之后 12 小时内命中缓存秒开。
- 弱网下自动择优以「能播」为先，线路速度仅供参考，最终体验取决于片源质量。

---

## 平板版与电视版（横屏）

横屏版与手机版共用同一套前端与原生代码，按设备形态拆分为两个 Gradle product flavor：

| flavor | 安装包 / 应用名 | 包名 | 内置解码 | 投屏 / 屏幕分享 |
| --- | --- | --- | --- | --- |
| `tablet` | `LeTV4.2-tablet.apk` · `LeTV for tablet` | `com.letv.webview.tablet` | 无 | 保留 |
| `television` | `LeTV4.3-television.apk` · `LeTV for television` | `com.letv.webview.tv` | libVLC 3.7.0 软解 | **移除** |

两者均启动即固定横屏，不再依赖加速度传感器判定姿态；宽屏布局、遥控器焦点导航与全屏入口完全一致，差异仅在解码模块与投屏能力。

### 界面布局

以下规则写在 `(min-width: 800px) and (orientation: landscape)` 媒体查询内，手机版锁定竖屏不会命中，手机界面零变化。

| 区域 | 横屏大屏布局 |
| --- | --- |
| 导航 | 底部标签栏改为左侧 96px 竖向导航（首页 / 直播 / 收藏 / 历史 / 设置），▶ logo 在上、LeTV 文字在下、两者各占满导航栏宽度并居中贴底，顶部栏整体隐藏以释放一行高度 |
| 首页 / 搜索 | 卡片网格列宽 148px，960dp 宽屏正好 5 列；`≥1200dp` 时提升到 168px；搜索栏加宽到 780px，输入框与按钮高 52px |
| 详情页 | 左右双栏：左列为影片信息、大尺寸播放器，右列收窄为 128px、分集按钮同步变窄以让播放区尽可能大；两个点播源按钮固定一行、仅后台测速不显示毫秒数值；分集改为单列纵向滚动（每个按钮一行） |
| 直播页 | 播放器左上角以小号半透明浮层显示频道名，播放区高度上限放宽至 `calc(100vh - 138px)` 放大画面；右列收窄为 128px 单列频道列表且与播放区等高、底部对齐；隐藏测速图例，仅在频道左侧以绿 / 黄 / 红点标记速度；筛选栏与播放区之间显示 2~3 行当前频道简介与护眼提示 |
| 设置页 | 播放偏好三列卡片，点播源 / 直播源两列排列，添加行输入框与按钮高 46px |
| 浮层 | 免责声明、收藏弹窗、Toast 按比例放大，适合 3 米观看距离 |

### 横屏布局要点

- **侧栏品牌位**：将顶部栏的 ▶ logo 与 LeTV 文字移到左侧导航栏底部，改为 ▶ logo 在上、LeTV 文字在下的纵向排列，两者宽度均撑满导航栏内容宽度并居中，同时隐藏整个顶部栏，为内容区多释放约 58px 高度。
- **点播详情页**：右列从自适应比例收窄为固定 128px、分集按钮同步变窄，播放器尽可能占满横向空间，且播放器获得遥控器焦点时不再显示红色描边；两个点播源（线路）按钮固定在同一行等宽排列并缩小为 `5px 4px / 11px`、长名称省略，测速仍后台执行用于自动择优，但按钮与提示中**不再显示毫秒数值**；分集改为单列纵向滚动，每个按钮占一行且文字不换行，遥控器上下键可沿单列上下移动并自动滚动到可见位置。
- **直播页**：隐藏「速度标记」图例，并去掉频道的彩色左边框，只用频道名称左侧的绿（快）/ 黄（慢）/ 红（极慢）圆点标记；频道区收窄为 128px 从上到下单列列表（与点播详情页右列一致，≥1200dp 同样为 128px），频道按钮同步收紧内边距并省略过长名称，播放区高度上限放宽至 `calc(100vh - 138px)`（点播详情页仍为 `calc(100vh - 192px)`），充分利用纵向空间放大观看画面，且频道栏与播放区等高、底部对齐；筛选频道栏与播放区之间显示当前频道简介（频道名、分类、来源与线路测速状态，尾部为护眼提示「看电视时请保持合适距离……祝您观影愉快！」，宽度与播放区一致，限制 2~3 行文字；点击频道、遥控器切台、软解切台与起播都会同步更新）；播放器左上角以缩小后的轻量半透明浮层（12px 字号）显示当前频道名，减少遮挡画面；频道按钮的遥控器焦点红框仅在按过遥控器方向 / 确定键后显示，触摸滑动或鼠标点击频道时不会残留红框。

以上规则同样写在 `(min-width: 800px) and (orientation: landscape)` 媒体查询及 `html.bigscreen` 相关样式中，手机版竖屏界面不受影响。

### 遥控器操作

大屏版由原生 `dispatchKeyEvent` 统一接收遥控器 / 键盘按键，转发给前端焦点引擎 `App.tvKey`：方向键按屏幕几何位置移动到最近的焦点，当前焦点以 3px 红色描边高亮；焦点落在视频上时改为高亮整个播放器外框。弹窗打开时焦点被限制在弹窗内。为避免触摸滑动时残留红框，焦点红框仅在按过遥控器方向 / 确定键后显示，触摸或鼠标操作即隐藏；点播详情页播放器外框不显示红框。

| 按键 | 页面导航态 | 视频聚焦 / 全屏播放态 |
| --- | --- | --- |
| 方向键 上 / 下 / 左 / 右 | 在可聚焦元素间移动焦点（卡片、按钮、输入框、剧集、频道等） | 聚焦视频时左右键快退 / 快进 10 秒，上下键移出视频；全屏时左右键快退 / 快进 10 秒 |
| 确定键（OK / 中键） | 点击当前焦点元素；输入框进入输入状态 | 播放 / 暂停 |
| 播放 / 暂停键 | 播放 / 暂停当前视频 | 播放 / 暂停 |
| 播放键 / 暂停键 | 单独控制播放 / 暂停 | 同左 |
| 快退 / 快进键 | 快退 / 快进 10 秒；直播等无时长视频提示「不支持快进 / 快退」 | 同左 |
| 上一曲 / 下一曲键 | 直播切换上一个 / 下一个频道，点播切换上一集 / 下一集 | 同左 |
| 返回键 | 关闭弹窗；详情 / 直播 / 收藏 / 历史 / 设置返回首页；首页退出应用 | 退出全屏，回到页面 |

**全屏播放**

- 大屏版播放器右上角新增「全屏」按钮（位于收藏星标左侧）。焦点在视频上时按「上」即可选中，按确定键进入全屏；全屏时隐藏系统状态栏与导航栏，按返回键退出。
- 点击「全屏」时，原生先注入一对合成触摸建立用户手势，再回调前端对当前播放视频调用全屏接口，避免 WebView 以「API 只能由用户手势触发」拒绝全屏。
- 大屏版不启用加速度自动全屏、姿态对账与旋转锁定按钮，全屏只由用户主动触发，不会误进误退。

**焦点复位**

- 切页、关闭弹窗、通过免责声明后自动落回当前页面的默认焦点：首页为搜索按钮，详情页为播放器，直播页为当前 / 首个频道，收藏与历史为当前标签，设置为当前播放偏好。首次按键或焦点失效时只建立焦点，不误触发点击。

**触摸与遥控器混用**

- 支持触摸的平板可直接触控操作，按钮热区均已按大屏放大；也支持外接键盘方向键与回车，与遥控器行为一致。大屏版的全局按键由原生统一消费，屏幕上的 WebView 原生全屏小图标不再作为主入口。

### 内置软解（仅 4.3 电视版）

部分电视 / 电视盒子的系统 WebView 版本旧或缺少硬件解码器（H.264 / HEVC）、MSE 支持不完整，直播源（m3u8 / MPEG-TS 及编码变体）在应用内会表现为黑屏、转圈或「无法播放」。4.3 电视版（`LeTV for television`）在 APK 内内置 libVLC 3.7.0 软解模块（FFmpeg avcodec，强制关闭 MediaCodec 与 avcodec 硬件加速），以 CPU 软件解码兜底；4.2 平板版不含该模块，也不显示「软解」按钮。

- **自动兜底**：直播页内 WebView 播放出现以下任一情况时自动切换原生软解层：12 秒无响应；hls.js 重试与自动换线后仍致命失败；非 HLS 直链触发解码 error。点播与手机版不受影响，仍走原有提示。
- **手动开启**：直播播放器右上角新增「软解」按钮（位于「全屏」左侧；焦点在视频上按「上」再按左即可选中），随时可强制用软解播放当前频道。
- **原生软解层**：全屏黑色播放界面，顶部显示频道名，中央显示连接 / 缓冲进度 / 错误提示，底部显示按键提示；退出后回到直播页并恢复默认焦点。

| 软解层内按键 | 作用 |
| --- | --- |
| 确定键 / 播放暂停键 | 播放 / 暂停；暂停时中央提示「已暂停 · 按确定键继续」 |
| 左 / 右键（快退 / 快进键） | 快退 / 快进 10 秒；直播流不可定位时提示「直播频道不支持快进/快退」 |
| 上 / 下键（上一曲 / 下一曲键） | 按频道列表顺序切换上一个 / 下一个频道，切台后直接在软解层继续播放，列表高亮与收藏星标同步 |
| 返回键 | 退出软解层回到直播页 |

**说明**

- 仅 `television` 电视版包含 libVLC（`armeabi-v7a` 与 `arm64-v8a` 两个 ABI，`.so` 压缩打包）；平板版与手机版不含软解库，APK 均约 330 KB。
- 软解库使电视版安装包从约 330 KB 增至约 40.6 MB，安装后占用约 100 MB（系统解压 `.so`）。这是内置解码器的正常代价，电视盒子存储一般充裕。
- libVLC 以 LGPLv2.1 许可随包分发，未修改其源码，仅通过其公开 Java API 调用。
- 软解消耗更多 CPU（尤其 1080p 以上或 HEVC 直播源），因此仅在 WebView 播放失败时自动启用，或由用户手动开启；低配盒子优先依赖硬件解码。

### Android TV 与平板适配

- 清单新增 `LEANBACK_LAUNCHER` 桌面入口与 `android:banner`（`tv_banner.png`，320×180 与 640×360 两档），安装后在 Android TV 主屏可见。
- 声明 `android.software.leanback` 与 `android.hardware.touchscreen` 均为 `required="false"`，无触摸屏的电视盒子也可安装。
- 平板版与电视版均固定 `sensorLandscape` 横屏；进入 / 退出全屏不再改写请求方向，避免 Android 8+ 在非全屏窗口上调用 `setRequestedOrientation` 引发异常。
- 4.2 平板版全屏播放器上的「投屏」按钮仍可触摸点击，但不参与遥控器焦点导航；投屏代理、DLNA、播放内核与手机版完全一致。**4.3 电视版已彻底移除投屏按钮、投屏弹窗、DLNA / 本地转发代码及 `ACCESS_WIFI_STATE`、`CHANGE_WIFI_MULTICAST_STATE` 两项权限**，仅保留 `INTERNET` 与 `ACCESS_NETWORK_STATE`。
- libVLC 直接使用 `INTERNET` 权限访问直播源，无需额外权限。

---

## 技术框架

### 架构总览

```mermaid
flowchart LR
    subgraph APP["LeTV APK（单包，无服务端）"]
        direction TB
        UI["本地前端<br/>index.html · style.css · app.js<br/>hls.js · live_data.js"]
        BR["LeTVBridge<br/>JS ↔ 原生桥"]
        ACT["MainActivity<br/>WebView 容器 · 姿态与全屏控制"]
        DLNA["DlnaCaster<br/>SSDP / SOAP"]
        PROXY["LocalProxyServer<br/>:8899 本地转发"]
        VLC["SoftDecoder（仅电视版）<br/>libVLC 3.7.0 · FFmpeg 软解"]
        UI <--> BR
        BR <--> ACT
        ACT --> DLNA
        ACT --> PROXY
        ACT --> VLC
    end

    UI -->|原生桥接 HTTPS| VOD["点播源（CMS v10）"]
    UI -->|XHR| HN["红牛 API"]
    UI -->|XHR| HOT["60s 榜单 API"]
    UI -->|XHR| IDX["iptv-org 直播索引"]
    PROXY -->|HLS 拉流 / 转 MPEG-TS| MEDIA["流媒体源站"]
    DLNA -->|UPnP 推送| TV["电视 / 盒子"]
    PROXY -->|HTTP TS 流| TV
    VLC -->|软解拉流| MEDIA
```

### 技术栈

| 层面 | 技术选型 | 说明 |
| --- | --- | --- |
| 应用形态 | Android 单 APK · Gradle product flavor | `mobile`（手机版）、`tablet`（4.2 平板版）、`television`（4.3 电视版）共用一套源码，独立包名，无独立后端 |
| 原生层 | Java 17 · Android SDK 34 | `minSdk 21` / `targetSdk 34`，启用硬件加速 |
| 界面层 | 本地 WebView + HTML/CSS/JS | 单页应用，零前端框架依赖，全部资源打包在 `assets/`；大屏布局由 CSS 媒体查询切换 |
| 播放内核 | hls.js（本地打包） | HLS / m3u8 播放、ABR 自适应码率、缓冲与分片重试 |
| 软解模块 | libVLC 3.7.0（FFmpeg avcodec，仅 television） | 强制软解（关闭 MediaCodec / `--avcodec-hw=none`），原生 `SurfaceView` 覆盖层输出；自动兜底 + 手动「软解」；含 `arm64-v8a` / `armeabi-v7a`；AAR 随仓库内置，flatDir 本地解析 |
| 网络请求 | `HttpURLConnection` + WebView XHR | 常规源走原生桥接省流量；红牛源走 Chromium XHR 避开 TLS 指纹拦截 |
| 线路探测 | 原生并发探测线程池 | `probeFirst` 首条可达即回调，`probeUrls` 全量并发探测，`probeOneDeep` 读 64 KB 测持续吞吐 |
| 设备能力 | SensorManager · DisplayManager · Wi-Fi Multicast | 加速度姿态判定、外接显示检测、SSDP 组播发现；横屏版关闭姿态采样，电视版移除组播发现 |
| 大屏交互 | `dispatchKeyEvent` + 前端焦点引擎 | 遥控器 / 键盘方向、确定与媒体键经原生 `dispatchKeyEvent` 转发进入 `App.tvKey`，几何最近焦点导航与播放控制 |
| 投屏（手机版 / 平板版） | DLNA / UPnP + 本地 HTTP 代理 | 代理监听 `0.0.0.0:8899`，HLS 转连续 MPEG-TS，支持 AES-128 解密；电视版不编译投屏源码 |
| 本地存储 | localStorage + SharedPreferences | 收藏、历史、偏好、搜索 / 测速 / 线路缓存 |
| 构建发布 | Gradle 8.7 · 正式签名 | v1 + v2 签名、zipalign 对齐；三个 flavor 各自产出独立安装包 |

### 原生桥接（LeTVBridge）

| 方法 | 作用 |
| --- | --- |
| `httpGet` / `httpPost` | 原生 HTTP 请求，规避 WebView 跨域限制，响应按块读取 |
| `probeFirst` | 并发探测线路，首条可达即回调 |
| `probeUrls` | 全量并发探测，用于直播测速与线路评估 |
| `netQuality` | 当前网络概况（Wi-Fi / 蜂窝、链路速率 kbps），用于弱网识别 |
| `isLandscape` | 读取加速度姿态判定的当前横竖状态 |
| `markAutoFullscreenPending` | 标记本次全屏为自动触发，供退出逻辑识别 |
| `isFullscreen` / `exitFullscreen` | 查询 / 退出原生全屏（customView） |
| `isBigScreen` | 是否为横屏大屏版，前端据此启用焦点导航与大屏逻辑（4.2） |
| `enterTvFullscreen` | 大屏版进入视频全屏：原生注入合成触摸建立用户手势后回调前端 `App.tvFullscreenNow`（4.2） |
| `softAvailable` / `softActive` | 当前安装包是否内置软解（电视版 true，平板版 / 手机版 false）/ 软解层是否正在播放 |
| `softPlay` / `softStop` | 启动原生软解层（已激活时即换台）/ 停止软解层（4.3） |
| `getPref` / `setPref` | 读写本地偏好设置 |
| `toast` / `exitApp` | 原生提示与退出应用 |

### 数据与缓存策略

| 数据 | 有效期 / 上限 | 说明 |
| --- | --- | --- |
| 榜单 | 30 分钟 | 双域名竞速，失败回退本地榜单 |
| 搜索结果 | 10 分钟 | 最多缓存 30 条，命中后后台静默刷新 |
| 点播线路评分 | 2 小时 | 按持续吞吐评估，深探测 64 KB |
| 直播合并列表 | 6 小时 | 带源签名校验，源变更自动失效 |
| 单源直播列表 | 12 小时 | 冷启动先读缓存秒显，后台校验更新 |
| 直播测速结果 | 24 小时 | 播放中每 10 分钟后台复测，只更新颜色 |
| 收藏 / 历史 / 偏好 | 长期 | 历史最多 80 条；卸载应用后清除 |

### 关键实现说明

- **红牛源分流**：红牛 API 位于 Cloudflare 之后，会重置 Java `HttpURLConnection` 的 TLS 客户端指纹。统一入口 `vodHttpGet` 按域名分流，红牛走 WebView XHR（Chromium 指纹），其余源走原生桥接；本地页面相应开启 `setAllowUniversalAccessFromFileURLs` 允许读取响应。
- **自动全屏用户手势**：Android WebView 的 `webkitEnterFullscreen` 要求真实用户手势。原生在注入 `App.autoFullscreen(true)` 之前派发合成 `DOWN / UP` 事件建立 User Activation，并在真实用户触摸时避让，确保播放中旋转即可自动进全屏。
- **投屏能力按 flavor 裁剪**：`src/cast/java` 存放 `DlnaCaster` 与 `LocalProxyServer` 真实实现，仅加入 `mobile` 与 `tablet` 源码集；`television` 使用 `src/television/java` 下的空桩，并由 `R.bool.castEnabled=false` 关闭全屏「投屏」按钮、弹窗与所有投屏调用，清单同时移除两项 Wi-Fi 投屏权限。`LocalProxyServer` 解析 m3u8（master 选最高带宽子清单、相对路径解析、AES-128-CBC 解密），将 TS 分片连续输出；非 HLS 直链边下边转发；直播无 `EXT-X-ENDLIST` 时持续轮询新分片。
- **大屏横屏适配**：`screen` flavor 维度区分 `mobile`、`tablet` 与 `television`，Manifest 用占位符 `${screenOrientation}` 注入竖屏 / `sensorLandscape`；`tablet` / `television` 源集覆盖 `R.bool.bigscreen`、`R.bool.castEnabled` 与应用名。原生读取该布尔值后跳过敏捷自动全屏、姿态对账与旋转锁定，改由 `dispatchKeyEvent` 把方向、确定与媒体键经 `evaluateJavascript` 转发给 `App.tvKey`。前端在 `html.bigscreen` 下启用焦点引擎：按元素矩形几何打分寻找最近焦点，维护唯一 `.tv-focus` 高亮（视频高亮外层 `.tv-focus-host`），弹窗期间将焦点限制在弹窗内；布局全部由 CSS 媒体查询完成，与手机版互不影响。
- **大屏全屏手势**：大屏版的「全屏」按钮点击来自桥接回调，没有用户手势上下文，`webkitEnterFullscreen` 会被内核拒绝；`enterTvFullscreen` 在主线程调用 `armFullscreenGesture` 注入一对 `DOWN / UP` 合成触摸建立 User Activation，再回调 `App.tvFullscreenNow` 发起全屏并对起播缓冲期做有限次退避重试。
- **内置软解**：`SoftDecoder`（television 源集）持有 `LibVLC` 单例与 `MediaPlayer`，每次起播设置 `setHWDecoderEnabled(false, false)` 与 `:avcodec-hw=none` 强制 FFmpeg 软解，经 `getVLCVout().setVideoView(SurfaceView)` 输出；`Opening / Buffering / Playing / Paused / EncounteredError / EndReached` 事件驱动中央状态文案。软解层激活时 `dispatchKeyEvent` 把按键交给 `SoftDecoder.handleKey`（确定键播放暂停、左右键快退快进、上下键切台），返回键在 `onBackPressed` 优先退出软解层，`onPause` 停止、`onDestroy` 释放。前端 `App.startSoftPlay` / `App.trySoftFallback` 先停掉 WebView 播放再经 `softPlay` 起原生层，`App.onSoftNav` 处理切台、`App.onSoftExit` 复位。`mobile` 与 `tablet` flavor 分别在 `src/mobile/java`、`src/tablet/java` 提供同签名空实现桩，不引入任何 libVLC 依赖，前端据此隐藏「软解」按钮。

---

## 源码结构

```text
.
├── LeTV4.2-tablet.apk              平板版发行包（V4.2 · LeTV for tablet，无内置解码，保留投屏）
├── LeTV4.3-television.apk          电视版发行包（V4.3 · LeTV for television，内置 libVLC 软解，无投屏）
├── README.md                       项目说明（本文件）
├── screenshots/
│   └── home-tv.png                 横屏首页模拟运行截图（1280×720）
└── android/
    ├── app/
    │   ├── build.gradle            flavor 版本、SDK、签名、投屏源码集与内置软解依赖（仅 television 引用 AAR）
    │   ├── libs/
    │   │   └── libvlc-all-3.7.0-arm.aar  libVLC 3.7.0 内置 AAR（仅 ARM ABI，flatDir 本地解析，无需联网）
    │   └── src/
    │       ├── main/               三个版本共用的源码与资源
    │       │   ├── AndroidManifest.xml  权限、横竖屏占位符、TV 桌面入口与 banner
    │       │   ├── assets/             前端资源（原样打包进 APK）
    │       │   │   ├── index.html      页面结构：首页 / 详情 / 直播 / 收藏 / 历史 / 设置
    │       │   │   ├── style.css       视觉样式、TV 焦点样式与大屏横屏媒体查询
    │       │   │   ├── app.js          搜索、选线、直播、测速、收藏、历史、TV 焦点引擎与软解调度
    │       │   │   ├── hls.min.js      hls.js 播放内核（本地化，无 CDN）
    │       │   │   └── live_data.js    内置直播频道快照（217 个频道）
    │       │   ├── java/com/letv/webview/
    │       │   │   └── MainActivity.java  WebView 容器、JS 桥、按键分发、姿态与全屏、投屏开关
    │       │   └── res/
    │       │       ├── values/bools.xml        默认 bigscreen=false、castEnabled=true（手机版）
    │       │       └── drawable-*/tv_banner.png  Android TV 桌面 banner（320×180 / 640×360）
    │       ├── cast/java/com/letv/webview/     真实投屏源码（仅编译进 mobile / tablet）
    │       │   ├── DlnaCaster.java          DLNA / UPnP 发现与控制
    │       │   └── LocalProxyServer.java    投屏本地转发代理（HLS → MPEG-TS）
    │       ├── mobile/
    │       │   └── java/com/letv/webview/SoftDecoder.java   手机版软解空实现桩
    │       ├── tablet/
    │       │   ├── java/com/letv/webview/SoftDecoder.java   平板版软解空实现桩（不内置解码）
    │       │   └── res/values/              bigscreen=true、castEnabled=true、LeTV for tablet
    │       └── television/
    │           ├── AndroidManifest.xml      移除 Wi-Fi 投屏权限
    │           ├── java/com/letv/webview/
    │           │   ├── SoftDecoder.java     libVLC 软解层：强制软解、SurfaceView 输出、按键与事件
    │           │   ├── DlnaCaster.java      投屏空桩（无 SSDP / SOAP 代码）
    │           │   └── LocalProxyServer.java  本地代理空桩（无服务代码）
    │           └── res/values/              bigscreen=true、castEnabled=false、LeTV for television
    ├── build.gradle                工程级构建脚本
    └── settings.gradle             模块与仓库配置（含 app/libs flatDir 本地仓库）
```

---

## 构建 APK

环境要求：JDK 17+、Android SDK（API 34）、Gradle 8.7。正式签名配置位于 `android/app/build.gradle` 的 `signingConfigs.release`，签名密钥由维护者本地保管、不随仓库分发。工程按 `screen` 维度提供三个 flavor：`mobile`（手机竖屏版 V4.1）、`tablet`（4.2 平板版 `LeTV for tablet`）、`television`（4.3 电视版 `LeTV for television`）。

libVLC 已随仓库内置：`android/app/libs/libvlc-all-3.7.0-arm.aar`（约 40 MB），由 `settings.gradle` 的 `flatDir` 本地解析，`televisionImplementation(name: 'libvlc-all-3.7.0-arm', ext: 'aar')` 直接引用，**构建全程无需联网下载 libVLC**，`--offline` 即可完整编出电视版；手机版与平板版不依赖 libVLC，同样离线构建。该 AAR 取自 Maven Central 官方 `libvlc-all-3.7.0.aar`（SHA-256 `963a121dcc2059d9bd836e1d3d609358d3aa74da42f1d6163a9830765f197af0`），仅裁掉 `x86` / `x86_64` 原生库（与 `abiFilters` 一致），`classes.jar`、资源与清单保持上游原样；因 `flatDir` 不走 POM 传递依赖，未使用到的 androidx / kotlin 传递库也不再打进 APK（`SoftDecoder` 仅引用 libVLC 的 Java 类与编译期注解）。

```bash
cd android

# 平板版 V4.2（LeTV for tablet，不内置解码，保留投屏）
./gradlew assembleTabletRelease \
  -x lintVitalTabletRelease -x lintVitalAnalyzeTabletRelease -x lintVitalReportTabletRelease

# 电视版 V4.3（LeTV for television，内置 libVLC 软解，无投屏）
./gradlew assembleTelevisionRelease \
  -x lintVitalTelevisionRelease -x lintVitalAnalyzeTelevisionRelease -x lintVitalReportTelevisionRelease

# 手机竖屏版 V4.1
./gradlew assembleMobileRelease \
  -x lintVitalMobileRelease -x lintVitalAnalyzeMobileRelease -x lintVitalReportMobileRelease
```

Windows 离线环境可使用本地 Gradle：

```bat
gradle -p android assembleTabletRelease -x lintVitalTabletRelease -x lintVitalAnalyzeTabletRelease -x lintVitalReportTabletRelease --offline --no-daemon
copy /Y android\app\build\outputs\apk\tablet\release\app-tablet-release.apk LeTV4.2-tablet.apk

gradle -p android assembleTelevisionRelease -x lintVitalTelevisionRelease -x lintVitalAnalyzeTelevisionRelease -x lintVitalReportTelevisionRelease --offline --no-daemon
copy /Y android\app\build\outputs\apk\television\release\app-television-release.apk LeTV4.3-television.apk

gradle -p android assembleMobileRelease -x lintVitalMobileRelease -x lintVitalAnalyzeMobileRelease -x lintVitalReportMobileRelease --offline --no-daemon
copy /Y android\app\build\outputs\apk\mobile\release\app-mobile-release.apk LeTV4.1.apk
```

产物分别位于 `android/app/build/outputs/apk/tablet/release/app-tablet-release.apk`、`.../television/release/app-television-release.apk` 与 `.../mobile/release/app-mobile-release.apk`。引入 flavor 后 lint 任务名带 flavor 前缀，`-x lintVital*` 用于跳过离线环境下未缓存的 lint 依赖；自行构建时可将签名配置替换为自有密钥。仓库内随发行版提供 `LeTV4.2-tablet.apk` 与 `LeTV4.3-television.apk`，手机版 V4.1 安装包见 GitHub Releases。libVLC AAR 已随仓库内置在 `android/app/libs/`，三个 flavor 均可直接 `--offline` 离线构建。

---

## 版本与校验

**平板版 V4.2 — `LeTV for tablet`（当前平板发行版）**

| 项目 | 值 |
| --- | --- |
| 应用名 | `LeTV for tablet` |
| 包名 | `com.letv.webview.tablet` |
| 版本 | V4.2（versionCode 40） |
| 安装包 | `LeTV4.2-tablet.apk`（341,985 字节，约 334 KB） |
| MD5 | `d4b8d6c2ffc19d6d19c36a42a00e3d9a` |
| 屏幕方向 | `sensorLandscape`（固定横屏） |
| 最低系统 | Android 5.0（API 21） |
| 目标系统 | Android 14（API 34） |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| 证书 SHA-256 | `208a81164e6c3476b223f105eb9996f0fa473edd5428aae5bcb6f2a793d4bf62` |
| 权限 | `INTERNET`、`ACCESS_NETWORK_STATE`、`ACCESS_WIFI_STATE`、`CHANGE_WIFI_MULTICAST_STATE` |
| 第三方组件 | hls.js（**无内置解码库**） |
| 投屏 | 完整支持（含 DLNA 与本地转发代理） |

**电视版 V4.3 — `LeTV for television`（当前电视发行版）**

| 项目 | 值 |
| --- | --- |
| 应用名 | `LeTV for television` |
| 包名 | `com.letv.webview.tv` |
| 版本 | V4.3（versionCode 41） |
| 安装包 | `LeTV4.3-television.apk`（42,553,901 字节，约 40.6 MB） |
| MD5 | `c7066eff63af40fb5bd92aa9c75760c5` |
| 屏幕方向 | `sensorLandscape`（固定横屏），Android TV banner |
| 最低系统 | Android 5.0（API 21） |
| 目标系统 | Android 14（API 34） |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| 证书 SHA-256 | `208a81164e6c3476b223f105eb9996f0fa473edd5428aae5bcb6f2a793d4bf62` |
| 权限 | 仅 `INTERNET`、`ACCESS_NETWORK_STATE`（无 Wi-Fi 投屏权限） |
| 第三方组件 | hls.js、libVLC 3.7.0（LGPLv2.1，含 FFmpeg；仅 ARM ABI，随 APK 打包） |
| 原生库 | `libvlc.so`、`libvlcjni.so`、`libc++_shared.so`（`arm64-v8a`、`armeabi-v7a`） |
| 原生库打包 | `jniLibs useLegacyPackaging`（`.so` 压缩存储，安装时由系统解压） |
| 投屏 / 屏幕分享 | **已移除**（无按钮、无弹窗、无 DLNA / 代理实现与权限） |

**手机竖屏版 V4.1（当前手机发行版）**

| 项目 | 值 |
| --- | --- |
| 应用名 | LeTV |
| 包名 | `com.letv.webview` |
| 版本 | V4.1（versionCode 39） |
| 安装包 | `LeTV4.1.apk`（310,462 字节，约 303 KB） |
| MD5 | `1a1278002b309bc814256f2be3a00759` |
| 屏幕方向 | `portrait`（竖屏，播放时自动横屏全屏） |
| 最低系统 | Android 5.0（API 21） |
| 目标系统 | Android 14（API 34） |
| 签名 | 正式签名 `CN=LeTV`，v1 + v2 |
| 证书 SHA-256 | `208a81164e6c3476b223f105eb9996f0fa473edd5428aae5bcb6f2a793d4bf62` |
| 权限 | 同上 4 项 |
| 第三方组件 | hls.js（随 APK 打包，无外部请求） |

**4.2 平板版 / 4.3 电视版发行校验**

- 两个 APK 均通过 `apksigner verify`（v1 + v2，证书 SHA-256 `208a81164e6c3476b223f105eb9996f0fa473edd5428aae5bcb6f2a793d4bf62` 与历史版本一致）与 `zipalign -c -v 4`。
- `LeTV4.2-tablet.apk`：`com.letv.webview.tablet`、`LeTV for tablet`、versionCode 40 / 4.2、`sensorLandscape`、4 项权限、**无 `native-code`**（不内置解码）、保留真实 `DlnaCaster` / `LocalProxyServer` 与 SSDP / SOAP 代码。
- `LeTV4.3-television.apk`：`com.letv.webview.tv`、`LeTV for television`、versionCode 41 / 4.3、`sensorLandscape`、`LEANBACK_LAUNCHER` 与 banner、`native-code` 仅 `arm64-v8a` 与 `armeabi-v7a`、**仅 2 项权限**，投屏类为空桩、dex 中无 SSDP / MulticastLock / 本地代理实现。
- 两个 APK 的 5 个 `assets` 文件均与源码逐字节 MD5 一致；离线 `--offline` 构建通过，libVLC 来自仓库内置 `app/libs/libvlc-all-3.7.0-arm.aar`。
- 自动化校验：47 项发布拆分断言 + 55 项横屏布局断言 + 58 项详情页分集断言 + 91 项软解断言 + 92 项大屏交互断言 + 17 项 4.1 断言 + 24 项 3.29 断言全部通过；JS 语法检查通过。
- 手机 flavor 回归构建通过：`LeTV`、`com.letv.webview`、竖屏、versionCode 39 / 4.1、340,182 字节、无原生库、权限与签名不变。

**4.1 手机版发行校验**

- `apksigner verify`：v1 + v2 签名有效，证书与 3.10+ 发行版一致；`zipalign -c -v 4` 通过。
- 5 个 `assets` 文件与源码逐字节 SHA-256 一致；`dex` 含新增缩放与触摸相关调用。
- 权限仅 4 项最小集；未设置 `android:debuggable`，为发布构建。
- 自动化校验：17 项 UI 修复断言 + 24 项原有逻辑断言全部通过，JS 语法检查通过。
- 与 4.0 的 APK 条目对比：仅 `AndroidManifest.xml`、`classes.dex`、`assets/style.css`、`assets/index.html` 与签名文件变化，其余条目一致。

**历史版本 MD5**

| 版本 | MD5 |
| --- | --- |
| 4.3（电视版 · 当前） | `c7066eff63af40fb5bd92aa9c75760c5` |
| 4.3（电视版 · 初版附件） | `2908a0e0f06b247d3dbcc866e59ac85d` |
| 4.3（早期横屏版 · 归档） | `7c3fe37fe1f8a2419dbdeaa02d532bf4` |
| 4.2（平板版 · 当前） | `d4b8d6c2ffc19d6d19c36a42a00e3d9a` |
| 4.2（平板版 · 初版附件） | `6c3a5cfd800226c8eb3625d0924eb9a8` |
| 4.2（早期横屏版 · 归档） | `307e587b85fe1201ace0417334e0abaf` |
| 4.1（手机版） | `1a1278002b309bc814256f2be3a00759` |
| 4.0 | `14972576eaec0af3cb168383bc17fe68` |
| 3.29 | `7a8f470a544fc4cb47c39f14b5dd4264` |

---

## 更新日志

| 版本 | 类型 | 主要内容 |
| --- | --- | --- |
| **4.3（电视版）** | 调整 / 新增 | 独立发行 `LeTV for television`（`LeTV4.3-television.apk`，包名 `com.letv.webview.tv`，versionCode 41）：内置 libVLC 3.7.0 软解模块（FFmpeg 强制软解、自动兜底 + 手动「软解」按钮、软解层遥控器切台与暂停快退快进），AAR 随仓库内置、离线可构建；**去掉屏幕分享 / 投屏功能与显示**，移除全屏「投屏」按钮、投屏弹窗、DLNA / 本地代理实现与 Wi-Fi 投屏权限，仅保留 2 项必要权限；并入横屏布局优化 |；同步并入 128px 右列、单列纵向分集、护眼简介与大尺寸直播播放区优化
| **4.2（平板版）** | 调整 / 新增 | 独立发行 `LeTV for tablet`（`LeTV4.2-tablet.apk`，包名 `com.letv.webview.tablet`，versionCode 40）：左侧竖向导航、宽屏多列网格、详情 / 直播双栏、设置分栏、遥控器焦点导航与媒体键控制、播放器「全屏」按钮与原生手势注入；**不内置解码器**（仅 WebView + hls.js，约 334 KB），保留完整投屏能力；并入横屏布局优化：▶ logo 在上、LeTV 文字在下并撑满侧栏宽度，隐藏顶部栏、详情页右栏收窄至 128px 与单列分集（每按钮一行，遥控器上下键沿单列移动并自动滚入可见区）、两个点播源按钮固定同行且只测速不显示毫秒数值、直播页仅用绿 / 黄 / 红点标记且单列频道、播放器左上角显示当前频道名 |；直播页右列 128px 并与放大后的播放区底部对齐、新增 2~3 行当前频道简介（含护眼提示）、焦点红框仅在遥控器操作时显示
| 4.1 | 修复 | 首页搜索按钮补齐 46px 热区与最小宽度；关闭 overview 缩放、固定字体缩放；支持回车搜索 |
| 4.0 | 正式版 | 以 3.29 为稳定基线升版本号，功能代码零改动 |
| 3.29 | 修复 | 红牛源搜索无结果：Java TLS 指纹被 Cloudflare 拦截，改为 WebView XHR 分流 |
| 3.28 | 新增 | 直播 iptv-org 全量索引与内置快照并存（合并约 1.15 万频道），分段渲染与缓存扩容 |
| 3.27 | 改进 | 系统无线投屏改为屏幕镜像引导：外接显示检测、三步提示、多厂商入口兜底 |
| 3.26 | 新增 | 投屏本地转发代理：HLS 转连续 TS、AES-128 解密、补 UA / Referer，解决电视黑屏 |
| 3.25 | 修复 | 播放后直接旋转不进全屏：注入合成触摸建立 User Activation |
| 3.24 | 修复 | 横置略倾斜被判平放：平放保护阈值 4.0 收窄到 1.5 |
| 3.23 | 新增 | 加速度传感器持续姿态监测，横置必进全屏、竖着必退全屏 |
| 3.22 | 修复 | 慢起播时自动选线错过更优线路：`linePlaying` 粘滞标记替代时间窗口 |
| 3.21 | 修复 | 慢起播时自动全屏被误判为手动：`pending` 标志替代时间窗口 |
| 3.20 | 修复 | 磁滞方向判定 + 500 ms 常驻对账，根治旋转全屏时好时坏 |
| 3.19 | 修复 | 放宽方向判定区间、增加补进轮询、放宽活动视频判定 |
| 3.17 | 新增 | 播放历史页：自动记录、分类筛选、单条删除、清空确认 |
| 3.16 | 审核 | 修复投屏发现并发锁提前释放；修正签名与升级说明 |
| 3.15 | 优化 | 投屏线程池弹性化：忙时不排队、闲时自动回收 |
| 3.13 | 加固 | 全屏切集补回、WebView 销毁释放、测速结果并发读写保护 |
| 3.12 | 修复 | 竖屏自动退出全屏改由原生直出，不再依赖失效的 JS 接口 |
| 3.11 | 优化 | 直播合并列表缓存秒开、测速增量更新不重排、索引化命中 |
| 3.10 | 新增 | 旋转自动进 / 退全屏、右上角旋转锁定按钮 |
| 3.9 | 重构 | 直播页多源合并展示、自动分批测速三色排序、切页停播 |
| 3.7 | 优化 | 自适应起播：先按播放优先稳住，稳定后再按网络自动调整 |
| 3.6 | 加固 | 修正组播权限、返回键路由、真实分页、正式签名与 Wrapper |
| 3.5 | 新增 | 自适应播放偏好（播放优先 / 画质优先 / 自适应） |
| 3.4 | 新增 | 红牛点播源，线路地址自动规范化 |
| 3.3 | 优化 | 弱网识别、ABR 参数收紧、持续吞吐选线、失败自动换线 |
| 3.0–3.2 | 优化 | 播放偏好、缓冲与重试优化、按屏限码率、硬件加速、定版审核 |

---

## 常见问题

**Q：安装时提示「未知来源」或安装失败？**
请在系统设置中允许当前安装来源。手机版包名为 `com.letv.webview`，电视版为 `com.letv.webview.tv`（可与旧版横屏包覆盖升级），平板版为 `com.letv.webview.tablet`；均为 `CN=LeTV` 同签名。若从 3.9 或更早版本升级手机版，需先卸载旧版。

**Q：首页「搜索」按钮很小或点不动？**
4.1 已修复：搜索按钮固定 46px 高度与 76px 最小宽度，输入框支持回车 / 搜索键，并关闭了可能导致缩放偏移的 overview 模式。请确认安装的是 4.1 及以上版本。

**Q：搜索结果里没有红牛资源？**
3.29 起已修复，红牛源通过 WebView XHR 请求，不再被源站 TLS 指纹策略拦截。若仍无结果，请在设置页确认红牛源处于启用状态。

**Q：某部影片一直转圈或无法播放？**
自动择优只检测线路连通性与吞吐，不保证片源有效。可尝试切换其他线路、换关键词重搜，或更换片源。

**Q：直播频道播不了或很卡？**
优先选择绿色标记的频道；红色表示极慢，无标记表示暂不可达。全量索引包含大量海外频道，可用性参差，内置中文频道已排在前面。也可在设置页增删直播源。

**Q：电视上直播频道黑屏、转圈或提示无法播放？**
多为该电视 / 盒子 WebView 缺少硬件解码器、MSE 不完整或 m3u8 变体不兼容。4.3 电视版（`LeTV for television`）已内置 libVLC 软解：播放失败会自动切换到原生软解层，也可在直播播放器右上角点「软解」手动开启；软解层内上下键换台、确定键播放暂停、返回键退回直播页。4.2 平板版与手机版不含软解模块，平板遇到此类问题请使用系统浏览器或其他播放器打开对应直播源。

**Q：旋转手机后没有自动进全屏？**
请确认正在播放且未开启旋转锁定（全屏右上角锁形按钮）。应用通过加速度传感器持续判定姿态，横置即可进入；锁定状态下旋转不会切换。大屏横屏版不启用旋转自动全屏，请使用播放器「全屏」按钮。

**Q：平板版、电视版和手机版有什么区别？该装哪个？**
三者包名独立、可同时安装，界面与核心播放能力一致：手机装 V4.1 `LeTV`（竖屏、旋转自动全屏、约 303 KB、支持投屏）；平板装 V4.2 `LeTV for tablet`（固定横屏、左侧竖向导航、遥控器焦点导航、支持投屏、**不内置解码**，约 332 KB）；Android TV / 电视盒子装 V4.3 `LeTV for television`（相同横屏布局与遥控器导航、**内置 libVLC 软解**、**无屏幕分享 / 投屏**，约 40.6 MB）。

**Q：平板版 / 电视版怎么用遥控器操作？**
方向键按屏幕位置移动红色焦点环，确定键点击焦点元素；焦点在视频上（或全屏时）确定键播放 / 暂停、左右键快退 / 快进 10 秒；媒体键的上一曲 / 下一曲切换频道或剧集；返回键退出全屏或返回上一级。播放器右上角有「全屏」按钮，焦点在视频上按「上」即可选中。完整按键表见「平板版与电视版（横屏）」。

**Q：电视上按遥控器没反应或找不到焦点？**
请确认安装的是 `LeTV4.3-television.apk`（应用名 `LeTV for television`，包名 `com.letv.webview.tv`）或 `LeTV4.2-tablet.apk`（`LeTV for tablet`）；手机版不消费遥控器方向键。若焦点丢失，按任意方向键或确定键会自动回到当前页面的默认焦点（首页搜索、详情播放器、直播首个频道等）。

**Q：平板版 / 电视版全屏后怎么退出？会自动全屏吗？**
按遥控器返回键即可退出全屏回到详情 / 直播页。横屏版固定横屏，不会根据设备方向自动进出全屏，全屏只由「全屏」按钮触发。

**Q：没有触摸屏的电视盒子能装吗？**
可以。`LeTV for television` 声明 `android.software.leanback` 与 `android.hardware.touchscreen` 均为非必需，支持 Android 5.0+ 的 Android TV 与电视盒子，并提供桌面入口与 banner；平板用户可装 `LeTV for tablet`。部分定制系统需在「设置 → 安全」中允许安装未知来源应用。

**Q：投屏后电视黑屏或不播放？（手机版 / 平板版）**
4.3 电视版已移除投屏功能，本条仅适用于手机版与 `LeTV for tablet`。DLNA 方式默认走本机转发代理（把 HLS 转为标准 TS 流并补 UA / Referer），可解决大多数电视不认 m3u8 的问题；仍无法播放时，改用「系统无线投屏」（手机解码、电视只显示画面），或复制地址到电视浏览器。使用 DLNA 时手机与电视需在同一 Wi-Fi，且路由器未开启 AP 隔离。

**Q：系统无线投屏入口没反应？**
应用会先检测是否已连接外接显示，未连接时弹出三步引导，并依次尝试标准投屏设置入口与主流厂商组件。若全部未找到，可直接从下拉快捷开关开启「无线投屏 / 屏幕镜像」。

**Q：直播全量索引首次加载慢？**
首次需拉取约 2.6 MB 索引（数秒），之后 12 小时内命中缓存秒开；内置频道会先显示，不等待索引完成。

**Q：收藏或历史会丢吗？**
收藏、历史、播放偏好与自定义源均保存在应用本地，覆盖安装保留，卸载或清除应用数据后清除。删除收藏文件夹不会删除其中的收藏，会自动移入「默认收藏」。

---

## 免责声明

> 本项目为个人技术验证与学习研究用途，仅演示客户端与公开接口的对接、播放列表解析与视频播放技术，**不提供、不托管、不分发任何影视或直播内容**。应用所展示内容均来自第三方公开接口与 m3u 列表，其合法性、准确性与可用性由内容提供方负责。使用者应自行确认所访问内容在所在国家或地区的合法性，遵守当地法律法规，不得用于商业或非法用途；因使用本应用产生的任何直接或间接后果由使用者自行承担。完整条款见应用内首次启动展示的《免责声明》。
