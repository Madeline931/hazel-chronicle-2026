# 高一八班 · 灰泽满 Hazel 2026 风纪手账

> **在线访问（GitHub Pages）**：https://madeline931.github.io/hazel-chronicle-2026/

非官方粉丝整理的 **灰泽满 Hazel**（VirtuaReal 27 期生）2026 年度直播编年、冷知识百科与互动手账网页。纯静态架构，零外部 CDN 与后端依赖，开箱即用，支持 GitHub Pages / Cloudflare Pages / Vercel 或本机一键预览。

## 主要功能

- **直播编年史（`#events` / `#arcs` / `#year`）**：收录 2026.01.16–12.28 共 **286 条**开播记录（249 个开播日、753:38:06 已知录像、19 个同场子段），配全年热力图、12 个连载专题与 12 章 **年度回忆录**。
- **冷知识百科（`#trivia` / `#stories` / `#people` / `#photos` / `#books`）**：
  - **贴吧冷知识 & 实证图库**：387 条贴吧楼层记录与 47 张隐私复核实证图。
  - **经典梗百科**：18 篇全年经典名场面时间线（53 段节点）。
  - **人物关系档案**：18 份人物关系档案（同学与师长、家人、直播伙伴与前后辈、粉丝与常驻梗人物四大分组）。
  - **宝宝文学双版本考据**：原版 231 句 + 自制投稿 122 句，人工校对 217 句素材关联与时间点空降。
- **切片与投稿库（`#clips`）**：724 个核心切片 BV + 19 部官方投稿，支持按分类、UP 主、播放量与投稿时间筛选排序。
- **绿冻浓度自测（`#quiz` / `#review`）**：完整收录 120 题 Hazel Quiz（支持 10 题 / 20 题 / 120 题 / 错题重练 / 背题模式），每题均带精准分 P 时间戳空降。
- **年度数据与我的手账（`#stats` / `#mine`）**：月度趋势图、分类占比、TOP 10 榜单、心之壁破冰时间线；支持本地收藏、待补档、已看完、私人笔记、JSON 备份恢复及精选片单链接分享。
- **双看板互动体验**：
  - **右下角 Live2D 小满看板娘**：24 种表情、13 种动作、半身/特写切换，并随答题和收藏互动。
  - **左下角满区 Manqu 桌宠**：16 方向眼神追踪、74 帧头顶绿冻同步跟随、左键挥手、双击 Wink、右键菜单、自由拖拽蠕动与重力弹跳、空闲散步哼歌与自动打盹吹泡泡；顶部工具栏可一键显隐。
- **衣橱图鉴 & 日夜主题**：12 套透明立绘（含 3 套厨娘造型）均可设为首页封面，支持清新学园日间与夜读双主题。

## 本地预览

浏览器通过 ES 模块读取本地 JSON，请勿直接双击 `index.html`，而是通过本地 HTTP 服务打开：

- **Windows 一键启动**：双击根目录的 `start-local.cmd`，浏览器自动打开 `http://127.0.0.1:39626/`。
- **手动启动（Python 3 / Node.js）**：
  ```bash
  python -B scripts/preview.py
  # 或
  node scripts/preview.cjs
  ```

## 数据校验

```bash
python -B scripts/check_data.py
node scripts/check_search.mjs
node scripts/check_stories.mjs
node scripts/check_people.mjs
node scripts/check_year.mjs
```

## 说明

- 本项目为非官方粉丝整理与二创互动页面，数据快照截至北京时间 2026 年 12 月 29 日早间。
- 所有用户收藏、补档勾选与私人笔记仅保存在当前浏览器 `localStorage` 中，不向任何服务器上传。
- 详细验收记录与隐私复核说明见 [`BUILD_REPORT.md`](./BUILD_REPORT.md) 与 [`IMAGE_PRIVACY_AUDIT.md`](./IMAGE_PRIVACY_AUDIT.md)。
