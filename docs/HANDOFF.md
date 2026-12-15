# 《探方》开发交接

**核对日期为 2026-12-14。** 本次验收基于 `dd07378` 和当时的本地改动。接手时先看 `git status --short` 和 `git log -1 --oneline`。若只有该提交，交接文档、瓷盘与铜镜的场景规格、三件器物的验收截图及铜镜年代测试会缺失。

在项目根目录按[项目约定](../AGENTS.md)核对环境。已有依赖时用 `pnpm dev` 启动开发服务，按[开发入口表](../README.md#开发与验证)定位代码。只有 `dist/` 时，按[本地运行与续玩](../README.md#本地运行与续玩)启动静态服务。

[开放清单](../public/cases/index.json)按顺序列出半山、大嘴子、南海Ⅰ号、良渚玉璧、青花瓷盘和中国铜镜。H690 暂停开放，保留旧档和资料。各案地址见[选择探方](../README.md#选择探方)，课堂演示用的历史材料见[课程材料与体验报告](../README.md#课程材料与体验报告)。

## 从最近的改动接手

| 要核对的现象 | 从哪里查起 | 最短复查路径 |
| --- | --- | --- |
| 首页顺序、旧书签与封面 | [入口](../src/main.tsx)读取清单，[案例目录](../src/caseCatalog.ts)提供封面与署名，[首页](../src/SiteHome.tsx)显示入口。 | 封面停在半山时，从目录进入另一案。再打开 `?case=h690&spot=JD00076&view=section#archive`，应回首页。测试案内功能用 [withH690](../tests/e2e/case-catalog.ts) 临时替换清单响应。 |
| 南海Ⅰ号手板与作业顺序 | [清单](../src/nanhai/DiveChecklist.tsx)记住当前任务和返回目标。[作业规则](../src/nanhai/fieldwork.ts)按已有记录决定下一步。 | 在 `?case=nanhai#dive` 提前选「清理与剖面」，跟随提示补原状记录，中途刷新再返回。按[交接条件](../specs/nanhai/requirements.md#任务清单与交接条件)核对每一步。 |
| 泥壁描线与案卷 | [描线工具](../src/nanhai/FieldTools.tsx)取有效笔迹，[潜水现场](../src/nanhai/DiveSurvey.tsx)显示进度，[案卷](../src/nanhai/Archive.tsx)展示结果。 | 先画虚线，再用实线分笔横描至 13.2 厘米。撤回、刷新、补足并收录。复拍或补画后取样，核对泥样位置及历次复测读数。 |
| 玉璧、瓷盘和铜镜记录框 | 三案复用[记录框样式](../src/liangzhu/liangzhu.css)，各自保存文字。 | 保留 `?case=<id>`，在 `#lab` 选记录部位，在观察和推测两栏分别输入中文，移开焦点后检查文字。保存后进入 `#archive`，刷新并核对分区与两栏内容。 |
| 三案知识页与铜镜年代 | [知识页](../src/liangzhu/Knowledge.tsx)读取各案 `knowledge.json`，按选项 ID 判分。铜镜还要核对[器物资料](../src/bronze-mirror/data.ts)和[知识数据](../public/cases/bronze-mirror/knowledge.json)。 | 按选项文字答题，核对每案六张卡、六道题和逐题解析。铜镜的封面、概览、知识卡及年代题解析都应显示「公元 9 年至 23 年」，见[年代测试](../tests/e2e/bronze-mirror.spec.ts)。 |

## 排查存档与续玩

先核对浏览器配置、协议、主机和端口。开发服务与预览服务可能使用不同存档。排查时保留原标签页，在独立浏览器上下文复现，避免清除学生记录。

| 案例 | 数据库名或 localStorage 键 | 另存或暂存的内容 |
| --- | --- | --- |
| [半山](../src/majiayao/journal.ts) | `tanfang-majiayao-v1` | 待写入的动作暂存于 sessionStorage 的 `tanfang-majiayao-v1-pending`。 |
| [大嘴子](../src/dazuizi/record.ts) | `tanfang-dazuizi-f3-v1` | [首次路线](../src/dazuizi/Dazuizi.tsx)用 sessionStorage 的 `tanfang-dazuizi-first-survey` 记录是否正在引导。 |
| [南海Ⅰ号](../src/nanhai/journal.ts) | `tanfang-nanhai-v1` | 作业记录和已提交手记随日志恢复。视角、任务与草稿见下文。 |
| [H690](../src/storage.ts) | `tanfang-h690-v1` | 旧链接返回首页时，原存档保留。 |
| [良渚玉璧](../src/liangzhu/Liangzhu.tsx) | `tanfang-liangzhu-v1` | [磨制进度](../src/liangzhu/store.ts)另存于 `tanfang-liangzhu-craft-v1`。形制观察的勾选会重置。 |
| [青花瓷盘](../src/blue-white-vase/BlueWhiteVase.tsx) | `tanfang-blue-white-plate-journal` | 网址仍用 `blue-white-vase`。离开操作页会重置画稿和烧成效果。 |
| [中国铜镜](../src/bronze-mirror/Mirror.tsx) | `tanfang-bronze-mirror-journal` | 离开操作页会重置磨镜进度。案卷只保留部位、文字和时间。 |

- 半山、大嘴子、南海Ⅰ号和 H690 由[存档模块](../src/notebook.ts)打开 IndexedDB，在 `notebook` 对象仓库中读写 `state`。打开失败才回退到同名 localStorage 键。两处没有自动迁移。若打开成功但写入失败，检查事务错误。
- 南海Ⅰ号的[视角](../src/nanhai/DiveCamera.tsx)按顺序取第一个有效值。先读 sessionStorage 的 `tanfang-nanhai-dive-view-1`，再查日志的 `view`，最后查 localStorage 同名键。都无效时回到入水视角。
- 手板的 `tanfang-nanhai-slate-choice` 和手记草稿 `nanhai-handover-draft` 只写 sessionStorage。同一标签页刷新可继续。确认交接完成应查看案卷里的两栏手记。
- 三件器物的文字记录直接写入 localStorage。小测答案和未保存的文字随页面切换清空。若保存后刷新看不到记录，检查站点存储权限。

## 复现本轮检查

在仓库根目录使用已就绪的 Node.js 24、pnpm、项目依赖和本机 Edge。先核对[依赖清单](../package.json)及[安装约定](../AGENTS.md#开发与验证)。仅检查资料和预设配色时，直接执行前两条 Node.js 命令即可。

```powershell
node .agents/skills/check-sherd-evidence/scripts/check-case.mjs
node scripts/check-contrast.mjs
pnpm test
pnpm build
pnpm test:e2e case-catalog.spec.ts nanhai.spec.ts liangzhu.spec.ts bronze-mirror.spec.ts
```

[Playwright 配置](../playwright.config.ts)允许在本地复用 `127.0.0.1:4173` 上的服务。先确认端口空闲或正在提供本项目的最新 `dist/`。[南海Ⅰ号用例](../tests/e2e/nanhai.spec.ts)有直接访问该端口的地址，且会写入 `specs/nanhai/evidence/`。运行前后检查 `git status --short`，保留已有截图改动。

| 本次检查 | 本地结果 |
| --- | --- |
| 资料、配色与构建 | 资料校验、24 组预设配色、88 个单元测试、TypeScript 检查和 Vite 构建通过。 |
| 四个测试文件 | 19 个浏览器用例通过，包括南海Ⅰ号的七条完整交接路线。 |
| [南海Ⅰ号手记](../specs/nanhai/requirements.md#任务清单与交接条件)补测 | 现场摄影和禁用 WebGL 的草图路线均通过。只填一栏会提示补全，刷新保留草稿，提交后两栏可在案卷读回。 |
| [三件器物](../specs/portal/requirements.md#器物案例的共用检查)补测 | 在 1440×900、1366×768（禁用 WebGL）和 390×844（模拟触屏）分别通过输入样式、保存、刷新、判分及重做检查。 |

两项补测使用临时脚本，按表中链接可手动复核。自动化重填手记时，可用 `getByRole('textbox', { name: '哪里还待查', exact: true })` 定位。输入后外层标签的文本包含已填内容，按标签全文匹配会超时。

## 待核对项

1. **概览文案**　首页把瓷盘和铜镜排在第五、第六位，两案概览仍写「第六探方」「第七探方」。[案例导航](../src/CaseLayout.tsx)还显示「花瓶概览」。后续调整文案时保留案例 ID 和旧链接，并按[首页规格](../specs/portal/requirements.md#封面与入口)复核。
2. **馆藏与教学数据**　玉璧尺寸、瓷盘产地及直径、铜镜直径在教学页面和馆方记录间有差异，见[实物与教学资料对照](../README.md#馆藏照片与教学模拟)。按[证据核对说明](../.agents/skills/check-sherd-evidence/SKILL.md)逐项查证。资料脚本只检查本地记录和部分配图，小测通过仅说明判分与当前题库一致。
3. **测试范围**　本轮未跑完整浏览器套件，未调用真实摄像头。青花瓷盘尚无独立的浏览器测试。工艺改动可按[磨璧](../specs/liangzhu/requirements.md)、[绘青花与烧成](../specs/blue-white-vase/requirements.md)、[磨镜与照镜](../specs/bronze-mirror/requirements.md)复核，照镜可模拟授权拒绝及视频轨道释放。
