# 中国象棋（浏览器对弈）

纯前端中国象棋网页：单机 AI 对弈、MQTT 联机、Supabase 云端观战 / 断线保留 / 战绩棋谱 / 对局分享。引擎、联机、云端、面板与列表组件已按职责拆成独立模块。

## 运行

用任意静态站点托管本目录（或本地 `python3 -m http.server`）后访问 `index.html`；Web Worker 与模块脚本需在 http(s) 下运行，不再支持双击 `file://` 离线单文件。

- 单机：选择难度后本地走子。
- 联机：通过 MQTT 房间邀请或加入对局。
- 云端能力：`js/cloud.js` 内预填 Supabase Project URL 与 publishable 公钥；未配置时不影响单机与联机。

## 目录

| 文件 / 目录 | 说明 |
| --- | --- |
| `index.html` | 页面骨架、样式与脚本加载顺序 |
| `js/engine.js` | 纯引擎：常量 / 走法生成 / 将军判定 / 评估 / 搜索，可被主线程与 Worker 复用 |
| `js/search-worker.js` | 后台搜索 Worker，`importScripts` 加载引擎，离线跑深度搜索 |
| `js/search-client.js` | 主线程编排：投递局面、接收结果，超时 / 异常回退主线程搜索 |
| `js/vlist.js` | 真虚拟滚动列表组件（按可视区渲染，DOM 规模与数据量解耦） |
| `js/i18n.js` | 统一文案翻译入口与语言偏好 |
| `js/net.js` | MQTT 联机大厅 / 房间握手 / 落子对账 / 断线自愈 |
| `js/game-core.js` | 对局状态、棋盘渲染、输入交互、AI 编排，对外暴露 `window.XQ` |
| `js/loader.js` | 首屏后按需加载编排：核心脚本 defer 直载，其余面板 / 云端 / 层 / 二维码 / PWA 串行注入 |
| `js/cloud.js` | Supabase BaaS：账号 / 战绩 / 收藏 / 题库 / 公告 / 排行 / 云端列表 |
| `js/panels-a.js` `js/panels-b.js` | 面板绑定：视角 / 皮肤 / 风格 / 习题 / 提示 / 分享 / 无障碍 |
| `js/ui-enhance.js` | 折叠分组 / 终局弹窗 / 复盘滑杆 / 筹码 / 快捷键 / 偏好持久化 |
| `js/layer-60.js` | 60 项增强叠加层（规则 / 教学 / 界面 / 移动 / 合规 / 运营） |
| `js/layer-v5.js` | 多语言 / 开局名称 / 知识库 / 段位 / 棋谱标注 / 列表窗口化 |
| `js/layer-v6.js` | 房间二维码 / 断线保座重连 / 自动匹配 RPC 兜底 |
| `js/qrcode.js` | MIT 二维码编码器库 |
| `glass/` | 青音液态玻璃 2.0.0（MIT, © 2026 Qyin24）：弹簧 / 按压 / 按钮 / 标签栏 / 滑块 / 开关；WebGL 光学层已关闭（`quality:'light'`），仅用 CSS 磨砂与高光 |
| `js/glass-mount.js` | 玻璃挂载编排：自然融合配色，主操作常驻、次级按压显现，保留原生事件 / 键盘 / ARIA |
| `js/pwa.js` | 注册 Service Worker |
| `sw.js` | PWA 离线缓存（当前 `xq-v26`） |
| `icon.svg` | PWA / 站点图标 |
| `manifest.webmanifest` | PWA 清单 |
| `tests/engine.test.js` | 引擎级回归测试（node，走法生成 / 将军 / FEN / 走子回退） |
| `tests/sanity.js` | 棋规常量回归测试 |
| `tests/i18n.test.js` | 多语言字典一致性回归（条目双语非空 / 关键文案在位） |
| `supabase-schema.sql` ~ `v7` | 建表与迁移脚本，按版本顺序在 SQL Editor 执行（v7 已执行：GitHub OAuth 建档昵称兼容） |

## 测试

```bash
node tests/engine.test.js
node tests/sanity.js
node tests/i18n.test.js
```

## v5 已落地

- 引擎级单测；简中 / 繁中 / English 界面字典与切换；开局名称启发式；开局与杀法知识库词条；本地战绩段位与星级；棋谱备注 / 标签 / 置顶 / 公开私有（本地落库，云端列见 v5 SQL）；日志与历史列表窗口化；断线状态提示。
- `supabase-schema-v5.sql`：collections/games 标注列、accounts 段位/头像/偏好、profiles/rooms/members RLS 收紧、`match_player` / `save_preferences` RPC、段位排行榜视图。

## v6 已落地

- 房间码内嵌二维码（MIT 编码器离线可用）；刷新后按本地暂存自动回到原房间；历史列表窗口化（先 12 条，展开全部）。
- AI 深度搜索迁入 Web Worker，超时 / 异常自动回退主线程；快速匹配优先调用 `match_player` RPC，无后端时回退大厅挑房。

## v7 已落地

- 棋盘静态层（网格 / 河界 / 边线标注）离屏缓存，走子与悬停只重绘高亮与棋子，不再每帧整盘重画；SW 缓存版本升至 `xq-v8`。

## v8 已落地

- 棋盘完整键盘可达：方向键选格（虚线光标）、回车确认走子、Esc 取消；选中后状态行显示合法着法总数与可吃子数。

## v9 已落地

- 动态瞬态文案（toast / 状态行 / 日志）接入统一翻译入口，补全繁中 / English 案；云端对局、收藏、题库长列表分批渲染（每批 30 条，"加载更多" 追加），控制 DOM 规模。
- `supabase-schema-v6.sql`：段位优先 + 评分接近的 `match_player`、`claim_seat` 断线续座（默认保留 90 秒）、`sweep_expired_seats` 过期座位清扫；前端加入房间走 `claim_seat` RPC，RPC 不可用时回退直写成员表。

## v10 模块化拆分

- 内联引擎抽到 `js/engine.js`，主线程与 Web Worker 复用同一份纯引擎；不再从内联 `<script>` 取源码、不再用 Blob 拼 Worker。
- 非首屏脚本按职责拆分为 `panels-*` / `cloud` / `ui-enhance` / `layer-*` / `qrcode` 等独立文件；首屏核心只加载引擎、翻译、列表组件、搜索编排、联机与对局核心，其余由 `js/loader.js` 在首屏渲染后按依赖顺序串行注入。
- 云端对局 / 收藏 / 题库长列表从分批追加改为 `js/vlist.js` 真虚拟滚动：只渲染可视区（加缓冲）行，滚动高度用上下内边距撑出，DOM 规模与数据量解耦。
- AI 深度搜索完整下沉到独立 Worker 文件 `js/search-worker.js`，主线程只收发消息；Worker 加载失败或超时仍回退主线程搜索。
- 快速匹配调用 `match_player` RPC 时补传本地推导的段位 `p_tier`，与库内段位优先 + 评分接近排序对齐；SW 缓存版本升至 `xq-v11`。

## v11 补全（计时钟 / 复盘自动播放 / 联机延迟 / 更新提示）

- **对局计时钟**：设置区可选不限时 / 3 / 5 / 10 分钟，主动方倒计时，超时判负；新局或棋谱清空时自动重置，低用时标红。
- **复盘自动播放**：补齐原本未绑定的「自动」按钮，速度三档（0.6s / 1s / 1.6s）；手动上一手 / 下一手 / 拖动进度条时自动暂停。
- **联机延迟**：联机状态条展示心跳 ping 时延（ms）。
- **退出房间二次确认**；Service Worker 新版本就绪后温和提示刷新生效。
- **音效分项开关**：走子 / 吃子 / 将军 / 胜负可分别开关，总开关关闭时禁用分项；偏好本地持久化。
- **离线补传队列**：战绩 / 偏好提交失败先入本地队列，登录成功或恢复联网后自动重试，队列上限 20 条。
- 扩展层接口：`XQ` 补充 `viewIndex / historyLen / moveCount / spectator / getSoundCfg / setSoundCategory`，`NET` 补充 `latency()`；SW 缓存版本升至 `xq-v22`。
- v12 UI 体系层：玻璃质感三档 / 背景纹理 / 落点标记样式 / 网格线色 / 主题跟随系统 / 左撇子镜像 / 危险按钮警示色 / 骨架屏 / 棋谱折叠 / 将军呼吸边框 / 复制与离线反馈；新偏好键 `xq-glass / xq-bgtex / xq-marker / xq-linecolor / xq-thememode / xq-mirror / xq-hint-closed`；SW 缓存版本升至 `xq-v24`。
- v13 Mochi 设计语言层（参照 feice11/mochi-compose）：实色分组画布 / 分组列表 hairline 分隔 / 26–28dp 连续圆角 / 胶囊控件 / 弹簧按压回弹与指尖柔光 / 身体卡片去装饰玻璃、仅浮动镀铬保留磨砂；M3 表达色板（绿主色）与暗色对齐；SW 缓存版本升至 `xq-v25`。
- AI 解说改为浮动弹窗卡片呈现：弹簧淡入、可手动关闭、4.6s 自动隐去，不再写入棋谱记录；移动端吸附底部操作条上方；SW 缓存版本升至 `xq-v26`。

## 仍待后端 / 架构演进

- v5 / v6 迁移均已在 Supabase 库内执行生效：`submit_game`、`leaderboard`、`save_preferences`、`claim_seat`、`match_player`（段位+评分）、`sweep_expired_seats` 等 RPC 在线可达；前端对 RPC 缺失保留旧库直写兜底。
- `rooms` 表当前仅由前端更新观战开关，联机房间主流程仍走 MQTT 大厅；若要让 `match_player` 的段位 / 评分排序真正生效，需在开房 / 心跳时把房主段位与评分写入 `rooms.state`。

## 部署到 GitHub Pages

推送本仓库后，在仓库 Settings → Pages 中选择 `main` 分支、根目录 `/` 作为发布源；站点地址为 `https://<用户名>.github.io/<仓库名>/`。

## 安全说明

- 前端只使用 Supabase publishable 公钥，服务端 `sb_secret_` 不得写入前端。
- 数据库 RLS 目前为匿名试用策略，正式开放前需按用户鉴权收紧。
