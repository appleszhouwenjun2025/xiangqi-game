# 中国象棋（浏览器对弈）

纯前端单文件中国象棋网页：单机 AI 对弈、MQTT 联机、Supabase 云端观战 / 断线保留 / 战绩棋谱 / 对局分享。

## 运行

直接用浏览器打开 `index.html` 即可，无需构建、无需后端。

- 单机：选择难度后本地走子。
- 联机：通过 MQTT 房间邀请或加入对局。
- 云端能力：`index.html` 内预填 Supabase Project URL 与 publishable 公钥；未配置时不影响单机与联机。

## 目录

| 文件 | 说明 |
| --- | --- |
| `index.html` | 应用全部代码（HTML / CSS / JS 单文件） |
| `sw.js` | PWA 离线缓存（当前 `xq-v8`） |
| `icon.svg` | PWA / 站点图标 |
| `manifest.webmanifest` | PWA 清单 |
| `tests/engine.test.js` | 引擎级回归测试（node，走法生成 / 将军 / FEN / 走子回退） |
| `tests/sanity.js` | 棋规常量回归测试 |
| `supabase-schema.sql` ~ `v6` | 建表与迁移脚本，按版本顺序在 SQL Editor 执行 |

## 测试

```bash
node tests/engine.test.js
node tests/sanity.js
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

## 仍待后端 / 架构演进

- 非首屏脚本拆分、内联引擎抽为独立模块（与"双击离线单文件"目标存在取舍，需单独拍板）。
- v5 / v6 迁移均已在 Supabase 库内执行生效：`submit_game`、`leaderboard`、`save_preferences`、`claim_seat`、`match_player`（段位+评分）、`sweep_expired_seats` 等 RPC 在线可达；前端对 RPC 缺失保留旧库直写兜底。

## 部署到 GitHub Pages

推送本仓库后，在仓库 Settings → Pages 中选择 `main` 分支、根目录 `/` 作为发布源；站点地址为 `https://<用户名>.github.io/<仓库名>/`。

## 安全说明

- 前端只使用 Supabase publishable 公钥，服务端 `sb_secret_` 不得写入前端。
- 数据库 RLS 目前为匿名试用策略，正式开放前需按用户鉴权收紧。
