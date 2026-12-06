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
| `supabase-schema.sql` | Supabase 建表、索引、RLS 与授权脚本 |

## 部署到 GitHub Pages

推送本仓库后，在仓库 Settings → Pages 中选择 `main` 分支、根目录 `/` 作为发布源；站点地址为 `https://<用户名>.github.io/<仓库名>/`。

## 安全说明

- 前端只使用 Supabase publishable 公钥，服务端 `sb_secret_` 不得写入前端。
- 数据库 RLS 目前为匿名试用策略，正式开放前需按用户鉴权收紧。
