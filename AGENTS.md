# 《探方》项目约定

使用简体中文。React、TypeScript、Vite，桌面优先，保留触控。用两空格缩进，组件 PascalCase，函数和变量 camelCase。按[开发与验证](README.md#开发与验证)定位实现，接手时查[开发交接](docs/HANDOFF.md)中的排查步骤和待核对项。行为变更同步 `specs/<case-id>/` 场景。

## 证据与交互

[开放清单](public/cases/index.json)决定首页顺序，保留案例 ID、旧链接和存档键。素材与署名在 `public/cases/<case-id>/`，铜镜的器物资料见 [data.ts](src/bronze-mirror/data.ts)。保留原始编号、授权与出处，明确区分实测、推测和教学模拟。修改资料时按[证据核对技能](.agents/skills/check-sherd-evidence/SKILL.md)验证。

- H690 即使暂停开放也要兼容旧档。三维桌面比较两件出土陶片，保存拟合边标记。区分专家配对、未核验和补记，只连线提取前登记的探点。
- 半山彩陶以大都会艺术博物馆藏品 `1992.165.9` 的四张照片为依据，断口、位置和深度标明模拟。两张 3×4 图均能选点。已提取陶片和拼合组同桌展示，拖动移动、右拖旋转、空白处环绕、滚轮缩放，匹配边高亮，松开时在桌内吸附。
- 大嘴子 F3 各视图共用实测边界、15 处遗物和 5 个柱洞。教学罐与半透明建筑要标明，罐与物种的对应须有样品记录。
- 南海Ⅰ号在同一海床完成测量、取样、托取和交接，区分文献依据与教学坐标。手板允许换项和补齐记录后返回，按[作业条件](specs/nanhai/requirements.md#任务清单与交接条件)判定进度，保留每次复测。WebGL 与 Canvas 共用泥面和层界，描线按可见实线的横向跨度判定。
- [玉璧](specs/liangzhu/requirements.md)、[青花瓷盘](specs/blue-white-vase/requirements.md)和[铜镜](specs/bronze-mirror/requirements.md)分别以馆藏照片、学生画稿和镜背照片为建模参考或贴图。区分实物照片与模拟工艺。核对概览、知识卡、小测答案和解析的出处，观察与推测分栏保存。按[器物案例共用检查](specs/portal/requirements.md#器物案例的共用检查)核对输入文字、光标和案卷恢复。照镜由用户主动开启，关闭或离开时释放视频流。
- [编钟](specs/bianzhong/requirements.md)、[藻井](specs/dunhuang/requirements.md)和[汉简](specs/juyan/requirements.md)共用[操作台](src/study/Study.tsx)与[判定规则](src/study/rules.ts)。区分合成音、教学纹样、自拟账目和文献依据。测音与复奏、三圈对齐、简序与结余分别判定。练习完成后，观察与推测两栏都要填写，保存时一并记录操作证据。重新练习保留已入卷记录。

现场与研究视图共享网格，Three.js 与原生 WebGL 保持几何和判定一致。指针离开即结束刷土，再按下才继续。兼容旧动作，组位姿独立于相机。

半山、大嘴子、南海Ⅰ号、编钟、藻井、汉简和 H690 分案记入 IndexedDB，打开失败时回退到同名 localStorage 键。玉璧、瓷盘、铜镜的案卷直接用 localStorage，磨璧进度另存。各案存档键见[开发交接](docs/HANDOFF.md#排查存档与续玩)。

标题用思源宋体，正文用思源黑体，编号等宽。保留 H690 炭黑侧光封面、日光探方、暖灰接触阴影工作台及象牙色报告。

## 开发与验证

- 复用已有 Node.js 24 和 pnpm。工具自动补依赖也属于安装。下载依赖或模型、安装及环境变更前，先说明版本、来源、绝对路径、影响和回退方案，获明确同意再执行。
- `pnpm dev` 启动，`pnpm test` 跑 Vitest，`pnpm build` 类型检查并构建，`pnpm preview` 预览。浏览器验收基于最新构建，`pnpm test:e2e` 跑 Playwright。`pnpm check:case` 与技能内的 Node 校验入口二选一。
- 按受影响场景用浏览器核对缺失记录、地图、拼合、工艺操作、小测、刷新及恢复。覆盖 1366×768、1440×900、禁用 WebGL 和案例规定的触控、存储降级路径。
- 首页或编钟、藻井、汉简有改动时，可运行 `pnpm test:e2e case-catalog.spec.ts study.spec.ts`。按[操作台共用检查](specs/portal/requirements.md#编钟藻井和汉简的共用检查)核对触屏、资料重试、分案续玩和写入失败提示。
- 提交用祈使句。PR 关联问题或场景，列出已执行检查，视觉变更附截图。
