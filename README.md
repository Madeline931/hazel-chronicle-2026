# 灰泽满Hazel·风纪手账2026

[打开在线手账](https://madeline931.github.io/hazel-chronicle-2026/) · [部署记录](https://github.com/Madeline931/hazel-chronicle-2026/actions/workflows/pages.yml) · [素材来源与纠错](SOURCES.md)

![灰泽满Hazel和绿冻的年度手账封面](assets/share.jpg)

非官方粉丝手账，整理2026年1月16日至12月31日（跨年收官至2027年1月1日凌晨）的直播记录。初次来访可以从[年度回忆录](https://madeline931.github.io/hazel-chronicle-2026/#year)读起，也可以按Ctrl+K搜索关键词。

## 站内导览

- **直播编年**收录290条记录，覆盖252个开播日、12个连载专题和12章年度回忆录。已知录像合计768小时11分33秒。
- **冷知识**收录388条贴吧记录、42篇经典梗、36份人物档案、42张满语词典翻翻卡和353句宝宝文学。47张审核通过的配图保留在对应条目中，实证图库去重后展示43张。
- **切片与测验**提供1076条核心切片、19部官方投稿和120道题。答题后可按时间点回看。部分投稿为补发或二创。切片库可搜「待考据」查看尚未定位到具体场次的投稿。
- **找人和查梗**可在`#people`选分组、点图谱节点，或切换到列表目录。虚线表示档案互引，包含对照阅读。打开`#stories`可按类别、时间和关联视频最高播放量找梗。`#lexicon`支持点击或按Enter翻面、查看出处、收藏和记笔记。
- **满歌单**在`#songs`收录107条索引，涉及75个不同BV。独立视频、整场回放和分P分列。可查曲名、已注明的歌手和BV，选中「片单」后分享。小窗须主动点击才连接B站，随时可跳到原页。
- **互动**支持12套衣橱封面、日夜主题、Live2D小满看板娘和满区Manqu桌宠。手机默认收起看板娘、隐藏桌宠，点开时再加载对应资源。
- **我的手账**支持收藏、待补档、已看完、私人笔记、JSON备份和恢复。在场次、切片或歌单条目上选中「片单」，再到「我的手账」分享。片单链接仅含所选条目编号，所有链接共用同一张预览封面，显示方式取决于接收平台。

首页和编年页可按偏好抽签，默认跳过已看完的场次或切片。「我的手账」和测验结算页展示16枚印章及900×1600本地PNG海报。右键满区可以开关台词气泡。

手账保存在当前浏览器的localStorage中。本机预览和线上网站各自独立。换设备或切换站点前，请先导出备份。备份包含条目标记、标签、笔记、封面、错题、测验最高分和印章互动记录。导入新版备份会替换这些记录。旧版备份没有`stamps`字段，导入时保留本机最高分与印章记录。桌宠显示偏好和日夜主题仍保存在本机。

## 安装与年度资料

HTTPS或受支持的本机地址可使用浏览器的安装入口。首次联网加载并完成缓存后，可以离线查阅文字档案。视频、小窗、模型和未缓存的配图仍需网络。浏览器禁用Service Worker时可正常在线浏览。

2026年沿用`data/`与原有链接。追加2027年时，新建`data/2027/`并在`js/year.js`登记独立章节和数据路径，用`readYear(2027)`读取快照。校验和开通入口见[年度维护说明](BUILD_REPORT.md#追加年度资料)。

## 本地预览

Windows可双击`start-local.cmd`。也可以在仓库根目录运行`python -B scripts/preview.py`或`node scripts/preview.cjs`，访问[本机手账](http://127.0.0.1:39626/)。请通过HTTP加载页面，直接打开HTML文件无法读取模块和数据。

## 校验和发布

使用Python3.12和Node.js22.16或更高版本，在仓库根目录执行以下命令。常规检查无需安装第三方依赖。

```sh
python -B scripts/check_data.py
node scripts/check_search.mjs
node scripts/check_stories.mjs
node scripts/check_people.mjs
node scripts/check_year.mjs
node scripts/check_site.mjs
node scripts/check_lexicon.mjs
node scripts/check_songs.mjs
node scripts/check_next.mjs
```

[工作流](.github/workflows/pages.yml)在面向main的拉取请求和main推送时执行上述检查。只有main上的推送或手动运行通过校验后才会部署。发布内容限于`index.html`、`manifest.webmanifest`、`sw.js`、`.nojekyll`以及`assets/`、`css/`、`js/`、`data/`、`vendor/`。

浏览器回归、分享封面生成和数据范围见[验收与维护说明](BUILD_REPORT.md)。图片处理记录见[隐私复核说明](IMAGE_PRIVACY_AUDIT.md)。
