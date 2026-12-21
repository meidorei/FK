# 《探方》开发交接

**2026-12-20 · 第十探方已合入**　`main` 在九案界面更新（`ad1787f`、`2a63e24`）后合入了[青铜爵部位观察](../specs/bronze-jue/requirements.md)（`ae2a235`）。当前[开放清单](../public/cases/index.json)包含十案，顺序从半山彩陶壶到青铜爵。接手时用 `git log -1 --oneline` 和 `git status --short` 核对版本及已有改动，再查[分版本验收结果](#复现本轮检查)。

在项目根目录按[项目约定](../AGENTS.md)核对环境。已有依赖时用 `pnpm dev` 启动开发服务，按[开发入口表](../README.md#开发与验证)定位代码。只有 `dist/` 时，按[本地运行与续玩](../README.md#本地运行与续玩)启动静态服务。

各案的概览、操作地址和第一次调查建议见[选择探方](../README.md#选择探方)。H690 暂停开放，保留旧档和资料。[课程材料与体验报告](../README.md#课程材料与体验报告)保留当时的界面。

## 从最近的改动接手

### 从概览查到案卷

修改界面前先看[页面设计技能 `$design-tanfang-page`](../.agents/skills/design-tanfang-page/SKILL.md)。先从[目录](../src/SiteHome.tsx)进入[概览](../src/CaseOverview.tsx)，再点主按钮进入现场或操作台，最后打开本案案卷。各案有独立的页面样式，概览和操作区需要分别检查。

| 复查位置 | 实现与判断依据 |
| --- | --- |
| 首访封面与旧书签 | [入口](../src/main.tsx)读取清单后，由[封面会话](../src/coverSession.ts)判断是否展示印章。会话存储可用时，点击印章或打开已开放案例的书签都会在 sessionStorage 写入 `tanfang.cover.seen.v1`。复现首次访问请用新浏览器上下文。 |
| 概览与操作页 | [案例目录](../src/caseCatalog.ts)中含 `introTarget` 的五案用 `#intro` 显示概览，操作地址由该字段指定。半山和四件器物用 `#home` 显示概览。按[目录与旧链接场景](../specs/portal/requirements.md#封面与入口)核对顺序、主按钮和[页内导航](../src/CaseLayout.tsx)。 |
| 操作面板与记录纸面 | [主题样式](../src/style.css)用 `--panel` 作深色面板底，`--copper` 标出当前项。四件器物的[标题](../src/liangzhu/ArtifactHeading.tsx)和[练习台](../src/study/Study.tsx)共用 `.work-heading`、`.work-context`、`.work-links`。保留浅色的书写区、纸面报告与测绘图，核对表头在实际底色上的可读性。 |
| 工艺与取景 | [器物布局](../src/liangzhu/liangzhu.css)控制操作、知识和案卷内页。[绘青花与磨镜](../src/blue-white-vase/bw.css)共用画布和工具区布局。检查[三维取景](../src/liangzhu/artifactView.ts)与[贴图测试](../src/liangzhu/artifactView.test.ts)，分别核对器缘、滚轮缩放和镜背文字方向。 |

**快速复查绘青花**　从 `?case=blue-white-vase#home` 点「开始绘青花」，确认进入 [`#lab` 工作台](../specs/blue-white-vase/evidence/painting-1440.png)。选「盘心」落笔，开关「分区线」应保留画稿。入窑后选「盘面部位」写一条记录，再从「我的案卷」进入 `#archive`，刷新核对文字。打开 [`#knowledge` 知识页](../specs/portal/evidence/knowledge-1440.png)，点「知识小测 · 6 题」，焦点应移到小测，地址保持不变。换页会重置画稿，复查时保留学生原来的标签页。

### 第七至第九探方

三个案例共用[操作台和案卷](../src/study/Study.tsx)、[判定规则](../src/study/rules.ts)与[响应式布局](../src/study/study.css)。`#home` 直接打开操作台，`#archive` 读回本案记录。手册、考古背景、出处和教学说明从各案 `case.json` 读取。

| 操作台 | 素材 | 进度字段 | 排查完成条件 |
| --- | --- | --- | --- |
| [编钟听辨](../src/study/Bells.tsx) | [三钟共用图](../public/cases/bianzhong/bell.webp) | `heard`、`recent`、`matched` | 测满六处后才累计复奏音。示范和回听只播放声音与高亮。无声时查频率表，见[听辨场景](../specs/bianzhong/requirements.md)。 |
| [藻井复原](../src/study/Lotus.tsx) | [莲花底图](../public/cases/dunhuang/lotus.webp) | `turns` | 检查三圈各自的格数能否被 8 整除。拖动时只预览，松手才提交旋转，见[复原场景](../specs/dunhuang/requirements.md)。 |
| [简牍编联](../src/study/Slips.tsx) | [木简图](../public/cases/juyan/) `strip0.webp` 至 `strip4.webp` | `order`、`bound`、`balance` | 数组首项在画面最右侧。排对后还需确认编联并选对结余，见[编联场景](../specs/juyan/requirements.md)。 |

**目录缺少案例时**，先查看浏览器实际请求的 `cases/index.json`。源码读 [public/cases/index.json](../public/cases/index.json)，预览读 `dist/cases/index.json`。若清单已有十项却缺入口，检查[案例目录](../src/caseCatalog.ts)的 ID，未知项会被过滤。能看到入口但打不开时，核对 [App](../src/App.tsx) 的延迟加载、[导航](../src/CaseLayout.tsx)和对应案例的素材目录。

**显示「案例资料未载入」时**，核对响应状态和 JSON 内容。`id` 须匹配当前案号。`guide` 至少有一项，每项为字符串。`subject`、`question`、`example`、`background`、`source`、`url`、`note` 去掉首尾空白后都应有文字。修复后点「重试」。具体检查见 [loadDetails](../src/study/Study.tsx)。

### 常见问题与复查路径

| 要核对的现象 | 从哪里查起 | 最短复查路径 |
| --- | --- | --- |
| 概览已更新，操作台仍显示旧版 | 先确认预览地址和端口。预览服务读取 `dist/`，源码有改动时需重新构建。 | 保留有画稿的标签页，另开 `?case=blue-white-vase#lab`。核对四个纹样缩略图和「分区线」。检查 `.bw-studio` 的计算样式是否使用 `--panel`，并对照[跨案测试](../tests/e2e/case-catalog.spec.ts)。 |
| 暂停案例与旧链接 | [H690 的兼容测试](../tests/e2e/case-catalog.spec.ts)与 [withH690](../tests/e2e/case-catalog.ts) 分别覆盖暂停与开放状态。 | 保持默认清单，打开 `?case=h690&spot=JD00076&view=section#archive` 应回到目录。验证案内功能时仅替换测试中的清单响应。 |
| 大嘴子房址与标本 | [全景侧栏](../src/dazuizi/siteSurvey.css)和[文物台](../src/dazuizi/specimens.css)分别控制房址与标本操作区。 | 从 `?case=dazuizi#home` 跟随 F3 路线，登记破罐，去文物台「放大谷粒」。核对[样本表](../specs/dazuizi/evidence/grain-study-1366.png)的行列标题、读数和出处。 |
| 南海Ⅰ号手板与作业顺序 | 桌面上的[手板](../src/nanhai/dive.css)位于海床右侧，手机上位于视野下方。[任务清单](../src/nanhai/DiveChecklist.tsx)记住当前任务和返回目标。[作业规则](../src/nanhai/fieldwork.ts)按已有记录决定下一步。 | 在 `?case=nanhai#dive` 提前选「清理与剖面」，跟随提示补原状记录，中途刷新再返回。按[交接条件](../specs/nanhai/requirements.md#任务清单与交接条件)核对每一步。 |
| 泥壁描线与案卷 | [描线工具](../src/nanhai/FieldTools.tsx)取有效笔迹，[潜水现场](../src/nanhai/DiveSurvey.tsx)显示进度，[案卷](../src/nanhai/Archive.tsx)展示结果。 | 先画虚线，再用实线分笔横描至 13.2 厘米。撤回、刷新、补足并收录。复拍或补画后取样，核对泥样位置及历次复测读数。 |
| 玉璧、瓷盘和铜镜记录框 | 三案复用[记录框样式](../src/liangzhu/liangzhu.css)，各自保存文字。 | 保留 `?case=<id>`，在 `#lab` 选记录部位，在观察和推测两栏分别输入中文，移开焦点后检查文字。保存后进入 `#archive`，刷新并核对分区与两栏内容。 |
| 青铜爵封面有黑边或缺角 | [轮廓](../src/bronze-jue/outline.svg)按 1920×1080 的 `cover.jpg` 定位。[共用样式](../src/style.css)控制蒙版，[首页](../src/site-home.css)设定光区与取景，[照片观察和知识卡](../src/bronze-jue/bronze-jue.css)单独调整比例。 | 对照[第十张封面](../specs/bronze-jue/evidence/cover-1440.png)核对轮播、缩略图、概览、第一张知识卡和[照片观察](../specs/bronze-jue/evidence/photo-390.png)。看双柱、足尖和鋬内空隙。 |
| 青铜爵热点错位或模型未显示 | [观察器](../src/bronze-jue/JueViewer.tsx)分别保存扫描网格与二维照片的标注坐标。[素材清单](../public/cases/bronze-jue/README.txt)列出两件藏品的编号和授权。 | 从 `?case=bronze-jue#lab` 对照[三维截图](../specs/bronze-jue/evidence/observation-1366.png)点六处热点。关闭 WebGL 后应在照片上完成同一组标注。隐藏标注和复位视角保留进度，重复点击不增加计数。 |
| 器物知识页与铜镜年代 | [知识页](../src/liangzhu/Knowledge.tsx)读取各案 `knowledge.json`，按选项 ID 判分。铜镜还要核对[器物资料](../src/bronze-mirror/data.ts)和[知识数据](../public/cases/bronze-mirror/knowledge.json)。 | 按选项文字答题，核对每案六张卡、六道题和逐题解析。铜镜的封面、概览、知识卡及年代题解析都应显示「公元 9 年至 23 年」，见[年代测试](../tests/e2e/bronze-mirror.spec.ts)。 |

## 排查存档与续玩

先核对浏览器配置、协议、主机和端口。开发服务与预览服务可能使用不同存档。排查时保留原标签页，在独立浏览器上下文复现，避免清除学生记录。

| 案例 | 数据库名或 localStorage 键 | 另存或暂存的内容 |
| --- | --- | --- |
| [半山](../src/majiayao/journal.ts) | `tanfang-majiayao-v1` | 待写入的动作暂存于 sessionStorage 的 `tanfang-majiayao-v1-pending`。 |
| [大嘴子](../src/dazuizi/record.ts) | `tanfang-dazuizi-f3-v1` | sessionStorage 的 `tanfang-dazuizi-first-survey` 记录是否正在引导，`tanfang-dazuizi-hypothesis-drafts` 按解释范围存放[文字和引用草稿](../src/dazuizi/useNoteDrafts.ts)。 |
| [南海Ⅰ号](../src/nanhai/journal.ts) | `tanfang-nanhai-v1` | 作业记录和已提交手记随日志恢复。视角、任务与草稿见下文。 |
| [H690](../src/storage.ts) | `tanfang-h690-v1` | 旧链接返回首页时，原存档保留。 |
| [良渚玉璧](../src/liangzhu/Liangzhu.tsx) | `tanfang-liangzhu-v1` | [磨制进度](../src/liangzhu/store.ts)另存于 `tanfang-liangzhu-craft-v1`。形制观察的勾选会重置。 |
| [青花瓷盘](../src/blue-white-vase/BlueWhiteVase.tsx) | `tanfang-blue-white-plate-journal` | 网址仍用 `blue-white-vase`。离开操作页会重置画稿和烧成效果。 |
| [中国铜镜](../src/bronze-mirror/Mirror.tsx) | `tanfang-bronze-mirror-journal` | 离开操作页会重置磨镜进度。案卷只保留部位、文字和时间。 |
| [曾侯乙编钟](../src/study/Bells.tsx) | `tanfang-bianzhong-v1` | 保存测音位置、最近十二次敲击、复奏进度和案卷。 |
| [敦煌藻井](../src/study/Lotus.tsx) | `tanfang-dunhuang-v1` | 保存三圈转角和案卷。拖动松手后才记录角度。 |
| [居延汉简](../src/study/Slips.tsx) | `tanfang-juyan-v1` | 保存简序、编联状态、所选结余和案卷。 |
| [青铜爵](../src/bronze-jue/BronzeJue.tsx) | `tanfang-bronze-jue-v2` | localStorage 保存时间、部位证据、观察和推测。离开操作页会清空本轮标注和未保存文字。 |

- 半山、大嘴子、南海Ⅰ号、编钟、藻井、汉简和 H690 由[存档模块](../src/notebook.ts)打开 IndexedDB，在 `notebook` 对象仓库中读写 `state`。打开失败才回退到同名 localStorage 键。两处没有自动迁移。若打开成功但写入失败，检查事务错误。
- 半山、大嘴子和南海Ⅰ号在首次读取失败时可选[临时试玩](../src/NotebookStatus.tsx)。该页使用独立的空白内存案卷和会话数据，不同步其他标签页。刷新回到正常读取流程。用[隔离测试](../tests/e2e/first-visit.spec.ts)复核原待写动作、草稿和视角未变。已有案卷打开后的写入失败仍显示错误，不自动转入试玩。
- 南海Ⅰ号的[视角](../src/nanhai/DiveCamera.tsx)按顺序取第一个有效值。先读 sessionStorage 的 `tanfang-nanhai-dive-view-1`，再查日志的 `view`，最后查 localStorage 同名键。都无效时回到入水视角。
- 手板的 `tanfang-nanhai-slate-choice` 和手记草稿 `nanhai-handover-draft` 只写 sessionStorage。同一标签页刷新可继续。确认交接完成应查看案卷里的两栏手记。
- 玉璧、瓷盘和铜镜的[共用表单](../src/liangzhu/ArtifactJournal.tsx)在观察、推测至少一栏有文字时追加记录，按保存顺序展示。未点保存的文字和小测答案随换页清空。写入 localStorage 失败时，本案内切换页面仍能查看刚追加的记录。离开本案或刷新前点「重试保存」或打印案卷。重试会写回现有列表，不会重复追加。
- 青铜爵按[标注规则](../src/bronze-jue/observation.ts)识别六处，观察和推测都填好才能入卷。保存成功后跳到 `#archive`。写入失败时停留在操作页并保留输入，先复制文字，恢复写入后再点「写入案卷」。
- 编钟、藻井、汉简在操作完成且待保存动作处理完毕后开放「写入案卷」。两栏去掉首尾空白后都要有文字。案卷 `entries` 按新到旧排列，每条含时间、操作证据、观察与推测。确认重新练习只重置本轮操作与草稿。
- 看到「正在保存…」时等待事务提交。若提示进度变化，返回操作台核对完成状态。若提示存档不可用或保存失败，先复制文字。当前页面可继续操作，刷新可能丢失进度。按[三案共用检查](../specs/portal/requirements.md#编钟藻井和汉简的共用检查)复现。

## 复现本轮检查

**青铜爵界面复查（2026-12-21）**　类型检查、构建、116 项单元测试、资料脚本和 43 组配色检查通过。Edge 定向运行下表前四组，共 52 项通过。另模拟三维模型加载失败，核对照片标注、滚轮缩放、复位、手机长记录和 A4 打印样式。触屏使用浏览器模拟。

**十案版 `ae2a235`**　合并前的修复提交 `0508f47` 与合并结果的文件一致。Vitest 的 15 个文件共 116 项通过，TypeScript 类型检查和 Vite 构建通过。Edge 定向运行首访封面、目录与跨案、临时试玩、器物内页、编钟等三案操作台和青铜爵，共 46 项通过。最后微调二维标注间距，重新构建后复跑目录和青铜爵的 14 项，全部通过。

**九案版 `2a63e24`**　使用 Node.js 24.24.0、项目已有依赖及本机 Edge 验收。本机 pnpm 版本为 11.25.0。下表保留该版本的验收结果。

| 范围 | 结果 |
| --- | --- |
| 资料与配色 | [资料脚本](../.agents/skills/check-sherd-evidence/scripts/check-case.mjs)通过。[配色脚本](../scripts/check-contrast.mjs)中 43 组主题色和预设配色全部达标。照片、渐变、表头与输入框另在浏览器中检查。 |
| 单元测试与构建 | Vitest 的 14 个文件共 110 项通过，TypeScript 类型检查和 Vite 构建通过。 |
| 浏览器 | Playwright 的 16 个文件共 116 项通过。覆盖首访、九案概览与操作面板、三件器物的内页、存档恢复、无 WebGL 和存储异常等场景。 |
| 补充检查 | 在 1366×768 和 320×568 下核对九案的操作手册、来源弹窗与关闭后的焦点。用长文本核对三件器物的 A4 打印预览，表格和出处保留，导航与操作按钮隐藏。 |

### 选择检查命令

按[项目约定](../AGENTS.md#开发与验证)核对已有工具和[依赖清单](../package.json)。只查本地案例资料和主题色时，在仓库根目录执行前两条命令即可。

```powershell
node .agents/skills/check-sherd-evidence/scripts/check-case.mjs
node scripts/check-contrast.mjs
pnpm test
pnpm build
```

浏览器测试使用最新的 `dist/`。[Playwright 配置](../playwright.config.ts)在本地会复用 `127.0.0.1:4173` 上的服务，运行前确认该端口空闲或提供本项目最新构建。[南海Ⅰ号用例](../tests/e2e/nanhai.spec.ts)有直接访问该端口的地址。部分测试会写入 `specs/<case-id>/evidence/`，运行前后检查 `git status --short`，逐张核对受影响的截图。

十案版用 `pnpm test:e2e --list` 可列出 17 个文件共 120 项。完整检查用 `pnpm test:e2e`。定向复查可按下表选择。跨案调整配色或布局时，同时检查入口和器物内页，避免遗漏按需加载的样式。

| 复查范围 | 命令 | 本版用例数 |
| --- | --- | ---: |
| 封面、十案入口与面板、临时试玩 | `pnpm test:e2e cover-landing.spec.ts case-catalog.spec.ts first-visit.spec.ts` | 24 |
| 玉璧、青花瓷盘、铜镜 | `pnpm test:e2e artifact-pages.spec.ts liangzhu.spec.ts bronze-mirror.spec.ts` | 13 |
| 青铜爵取景、三维标注、触屏降级与小测 | `pnpm test:e2e bronze-jue.spec.ts` | 4 |
| 编钟、藻井、汉简 | `pnpm test:e2e study.spec.ts` | 11 |
| 半山、H690 与现场视角 | `pnpm test:e2e majiayao.spec.ts majiayao-controls.spec.ts field-camera.spec.ts h690.spec.ts h690-table.spec.ts` | 36 |
| 大嘴子全景、F3 路线与标本 | `pnpm test:e2e dazuizi.spec.ts dazuizi-landscape.spec.ts dazuizi-specimens.spec.ts` | 18 |
| 南海Ⅰ号海床作业与交接 | `pnpm test:e2e nanhai.spec.ts` | 14 |

自动化重填南海Ⅰ号手记时，可用 `getByRole('textbox', { name: '哪里还待查', exact: true })` 定位。输入后外层标签的文本包含已填内容，按标签全文匹配会超时。

## 待核对项

1. **调整开放顺序时**　按[首页规格](../specs/portal/requirements.md#封面与入口)核对目录、器物概览与操作台的序号。保留案例 ID、旧链接和存档键，瓷盘仍使用 `blue-white-vase`。
2. **馆藏与教学数据**　玉璧尺寸、瓷盘产地及直径、铜镜直径在教学页面和馆方记录间有差异，见[实物与教学资料对照](../README.md#馆藏照片与教学模拟)。按[证据核对说明](../.agents/skills/check-sherd-evidence/SKILL.md)逐项查证。资料脚本只检查本地记录和部分配图，小测通过仅说明判分与当前题库一致。
3. **真机与打印**　触屏使用浏览器模拟。[铜镜测试](../tests/e2e/bronze-mirror.spec.ts)模拟拒绝授权、视频流与轨道释放。课堂设备上的摄像头授权、实际镜像和纸张输出仍需现场确认。可按[照镜步骤](../specs/bronze-mirror/requirements.md#可选的摄像头照镜)和[器物共用检查](../specs/portal/requirements.md#器物案例的共用检查)复核。
