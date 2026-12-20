# 《探方》开发交接

**2026-12-15 · 九案版**　验收基于 `827446f` 加上九案合并时的工作区改动。该提交本身只开放前六案。接手时用 `git log -1 --oneline` 和 `git status --short` 确认版本，再核对[开放清单](../public/cases/index.json)末三项是否依次为 `bianzhong`、`dunhuang`、`juyan`。

在项目根目录按[项目约定](../AGENTS.md)核对环境。已有依赖时用 `pnpm dev` 启动开发服务，按[开发入口表](../README.md#开发与验证)定位代码。只有 `dist/` 时，按[本地运行与续玩](../README.md#本地运行与续玩)启动静态服务。

各案顺序、地址和首次操作见[选择探方](../README.md#选择探方)。H690 暂停开放，保留旧档和资料。[课程材料与体验报告](../README.md#课程材料与体验报告)保留当时的界面。

## 从最近的改动接手

### 第七至第九探方

三个案例共用[操作台和案卷](../src/study/Study.tsx)、[判定规则](../src/study/rules.ts)与[响应式布局](../src/study/study.css)。`#home` 直接打开操作台，`#archive` 读回本案记录。手册、考古背景、出处和教学说明从各案 `case.json` 读取。

| 操作台 | 素材 | 进度字段 | 排查完成条件 |
| --- | --- | --- | --- |
| [编钟听辨](../src/study/Bells.tsx) | [三钟共用图](../public/cases/bianzhong/bell.webp) | `heard`、`recent`、`matched` | 测满六处后才累计复奏音。示范和回听只播放声音与高亮。无声时查频率表，见[听辨场景](../specs/bianzhong/requirements.md)。 |
| [藻井复原](../src/study/Lotus.tsx) | [莲花底图](../public/cases/dunhuang/lotus.webp) | `turns` | 检查三圈各自的格数能否被 8 整除。拖动时只预览，松手才提交旋转，见[复原场景](../specs/dunhuang/requirements.md)。 |
| [简牍编联](../src/study/Slips.tsx) | [木简图](../public/cases/juyan/) `strip0.webp` 至 `strip4.webp` | `order`、`bound`、`balance` | 数组首项在画面最右侧。排对后还需确认编联并选对结余，见[编联场景](../specs/juyan/requirements.md)。 |

**首页仍只有六案时**，先查看浏览器实际请求的 `cases/index.json`。源码读 [public/cases/index.json](../public/cases/index.json)，预览读 `dist/cases/index.json`。若清单已有九项却缺入口，检查[案例目录](../src/caseCatalog.ts)的 ID，未知项会被过滤。能看到入口但打不开时，核对 [App](../src/App.tsx) 的延迟加载、[导航](../src/CaseLayout.tsx)和三个案例的素材目录。

**显示「案例资料未载入」时**，核对响应状态和 JSON 内容。`id` 须匹配当前案号。`guide` 至少有一项，每项为字符串。`subject`、`question`、`example`、`background`、`source`、`url`、`note` 去掉首尾空白后都应有文字。修复后点「重试」。具体检查见 [loadDetails](../src/study/Study.tsx)。

### 首页与原有案例

| 要核对的现象 | 从哪里查起 | 最短复查路径 |
| --- | --- | --- |
| 首页顺序、旧书签与封面 | [入口](../src/main.tsx)读取清单，[案例目录](../src/caseCatalog.ts)提供封面与署名，[首页](../src/SiteHome.tsx)显示入口。 | 封面停在半山时，从目录进入另一案。再打开 `?case=h690&spot=JD00076&view=section#archive`，应回首页。测试案内功能用 [withH690](../tests/e2e/case-catalog.ts) 临时替换清单响应。 |
| 南海Ⅰ号手板与作业顺序 | [清单](../src/nanhai/DiveChecklist.tsx)记住当前任务和返回目标。[作业规则](../src/nanhai/fieldwork.ts)按已有记录决定下一步。 | 在 `?case=nanhai#dive` 提前选「清理与剖面」，跟随提示补原状记录，中途刷新再返回。按[交接条件](../specs/nanhai/requirements.md#任务清单与交接条件)核对每一步。 |
| 泥壁描线与案卷 | [描线工具](../src/nanhai/FieldTools.tsx)取有效笔迹，[潜水现场](../src/nanhai/DiveSurvey.tsx)显示进度，[案卷](../src/nanhai/Archive.tsx)展示结果。 | 先画虚线，再用实线分笔横描至 13.2 厘米。撤回、刷新、补足并收录。复拍或补画后取样，核对泥样位置及历次复测读数。 |
| 玉璧、瓷盘和铜镜记录框 | 三案复用[记录框样式](../src/liangzhu/liangzhu.css)，各自保存文字。 | 保留 `?case=<id>`，在 `#lab` 选记录部位，在观察和推测两栏分别输入中文，移开焦点后检查文字。保存后进入 `#archive`，刷新并核对分区与两栏内容。 |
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

- 半山、大嘴子、南海Ⅰ号、编钟、藻井、汉简和 H690 由[存档模块](../src/notebook.ts)打开 IndexedDB，在 `notebook` 对象仓库中读写 `state`。打开失败才回退到同名 localStorage 键。两处没有自动迁移。若打开成功但写入失败，检查事务错误。
- 半山、大嘴子和南海Ⅰ号在首次读取失败时可选[临时试玩](../src/NotebookStatus.tsx)。该页使用独立的空白内存案卷和会话数据，不同步其他标签页。刷新回到正常读取流程。用[隔离测试](../tests/e2e/first-visit.spec.ts)复核原待写动作、草稿和视角未变。已有案卷打开后的写入失败仍显示错误，不自动转入试玩。
- 南海Ⅰ号的[视角](../src/nanhai/DiveCamera.tsx)按顺序取第一个有效值。先读 sessionStorage 的 `tanfang-nanhai-dive-view-1`，再查日志的 `view`，最后查 localStorage 同名键。都无效时回到入水视角。
- 手板的 `tanfang-nanhai-slate-choice` 和手记草稿 `nanhai-handover-draft` 只写 sessionStorage。同一标签页刷新可继续。确认交接完成应查看案卷里的两栏手记。
- 三件器物的[共用表单](../src/liangzhu/ArtifactJournal.tsx)直接写入各案的 localStorage 键。小测答案和未保存的文字随页面切换清空。若提示写入失败，先检查站点存储权限，刷新或离开本案前点「重试保存」或打印案卷。
- 编钟、藻井、汉简在操作完成且待保存动作处理完毕后开放「写入案卷」。两栏去掉首尾空白后都要有文字。案卷 `entries` 按新到旧排列，每条含时间、操作证据、观察与推测。确认重新练习只重置本轮操作与草稿。
- 看到「正在保存…」时等待事务提交。若提示进度变化，返回操作台核对完成状态。若提示存档不可用或保存失败，先复制文字。当前页面可继续操作，刷新可能丢失进度。按[三案共用检查](../specs/portal/requirements.md#编钟藻井和汉简的共用检查)复现。

## 复现本轮检查

本次使用 Node.js 24.24.0、pnpm 11.25.0、项目已有依赖和本机 Edge。在仓库根目录先核对[依赖清单](../package.json)及[安装约定](../AGENTS.md#开发与验证)。仅检查资料和预设配色时，执行前两条 Node.js 命令即可。

```powershell
node .agents/skills/check-sherd-evidence/scripts/check-case.mjs
node scripts/check-contrast.mjs
pnpm test
pnpm build
```

[Playwright 配置](../playwright.config.ts)允许在本地复用 `127.0.0.1:4173` 上的服务。先确认端口空闲或正在提供本项目的最新 `dist/`。[南海Ⅰ号用例](../tests/e2e/nanhai.spec.ts)有直接访问该端口的地址，且会写入 `specs/nanhai/evidence/`。运行前后检查 `git status --short`，保留已有截图改动。

九案合并时通过的 **27 个浏览器用例**可分两组复现。第一组共 21 个，覆盖首页、三个操作台、玉璧和铜镜。第二组按测试名选取 6 个，覆盖大嘴子、H690、半山和南海Ⅰ号。

```powershell
pnpm test:e2e case-catalog.spec.ts study.spec.ts liangzhu.spec.ts bronze-mirror.spec.ts
pnpm test:e2e --grep '可选的首次调查从 F3 原位到自己的案卷 1366|H690 可在全景|半山从全景平移到土面|旧版八片案卷|桌面 · 手板逐步讲解|旧馆内链接回海床'
```

只复查首页和第七至第九探方时，运行 `pnpm test:e2e case-catalog.spec.ts study.spec.ts`，共 18 个用例，已包含在第一组内。完整套件用 `pnpm test:e2e`。在测试命令末尾加 `--list` 可先核对所选用例。

| 2026-12-15 验收范围 | 本地结果 |
| --- | --- |
| 资料与素材 | 既有资料脚本通过。另行核对编钟、藻井、汉简的出处，三案共 13 个静态文件在源码包、`public/` 和 `dist/` 中的 SHA-256 逐件一致。 |
| 配色、规则与构建 | 24 组预设配色、94 个单元测试、TypeScript 检查和 Vite 构建通过。 |
| [首页](../specs/portal/requirements.md)与[操作台](../tests/e2e/study.spec.ts) | 两档桌面尺寸可见九项，390×844 下可滚动至第九项。三案均通过完成练习、入卷、刷新恢复和重练保留案卷检查。 |
| 额外补测 | 在模拟触屏、禁用 WebGL 且 IndexedDB 不可用时，三案均能用 localStorage 完成练习并恢复案卷。两种存储均被禁用时，编钟保存失败会提示并保留两栏输入。 |
| 按文档复核 | 在 Edge 中逐一核对九项标题、顺序和地址。三个操作台均可连续保存两条记录，刷新后新记录在前。取消重练保留进度，确认重练保留案卷。打印只验证按钮调用浏览器打印接口。 |

**此前的专项检查**　2026-12-14 已检查南海Ⅰ号七条交接路线及[三件器物的输入与小测](../specs/portal/requirements.md#器物案例的共用检查)。若需重跑全部海床场景，用 `pnpm test:e2e nanhai.spec.ts`。自动化重填手记时，可用 `getByRole('textbox', { name: '哪里还待查', exact: true })` 定位。输入后外层标签的文本包含已填内容，按标签全文匹配会超时。

## 待核对项

1. **调整开放顺序时**　按[首页规格](../specs/portal/requirements.md#封面与入口)核对目录、器物概览与操作台的序号。保留案例 ID、旧链接和存档键，瓷盘仍使用 `blue-white-vase`。
2. **馆藏与教学数据**　玉璧尺寸、瓷盘产地及直径、铜镜直径在教学页面和馆方记录间有差异，见[实物与教学资料对照](../README.md#馆藏照片与教学模拟)。按[证据核对说明](../.agents/skills/check-sherd-evidence/SKILL.md)逐项查证。资料脚本只检查本地记录和部分配图，小测通过仅说明判分与当前题库一致。
3. **测试范围**　九案合并时运行了 82 个浏览器用例中的 27 个，触屏使用模拟设备，未调用真实摄像头。现有[器物页面测试](../tests/e2e/artifact-pages.spec.ts)已补上青花分区、绘制与烧成、案卷和知识页重试。[铜镜测试](../tests/e2e/bronze-mirror.spec.ts)用模拟视频流检查照镜。工艺改动可按[磨璧](../specs/liangzhu/requirements.md)、[绘青花与烧成](../specs/blue-white-vase/requirements.md)、[磨镜与照镜](../specs/bronze-mirror/requirements.md)复核，照镜可模拟授权拒绝及视频轨道释放。
