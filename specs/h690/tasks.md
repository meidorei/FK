# 大辛庄 H690 灰坑调查 · 验收记录与复核入口

按[验收规格](requirements.md)在 1366×768 投影与 1440×900 桌面浏览器复核。每次新调查采用相同的教学探点，便于比较学生选择对案卷证据的影响。

H690 暂停开放期间，[首页测试](../../tests/e2e/case-catalog.spec.ts)检查旧链接返回首页。案内测试通过 [`withH690`](../../tests/e2e/case-catalog.ts) 拦截当前页面的目录请求，临时把 H690 放在首位，无需修改仓库清单。

| 规格 | 复核内容 | 测试、截图或实现依据 |
| --- | --- | --- |
| E1 | 鼠标按住往返可以继续清土，空地笔迹保留，滚轮以指针为中心缩放，斜视显示土坑和陶片断面。刷新后保留出露程度。 | [斜视现场](evidence/projector-ground-oblique.png) · [部分出露](evidence/projector-ground-partial.png) |
| E2 | 取出前的登记保存教学层位和坐标，可附现场照片。事后补记保存玩家选填的层位。 | [发掘规则测试](../../src/investigation.test.ts) |
| E3 | 实验台支持翻面、拖动、旋转与双面立体观察。选择两件标本提交时查询专家配对表。 | [实验台](evidence/projector-lab-1366.png) · [原始专家表](../../public/cases/h690/expert_confirmed_physical_refit_pairs.xlsx) |
| E4–E5 | 完整登记后回放两个发现点并连线，缺一处时标记缺项。两条路径都可以结案，案卷支持打印、刷新和历史查询。 | [完整记录回放](evidence/projector-replay-1366.png) · [已签署案卷](evidence/projector-archive-1366.png) |
| E6 | 投影尺寸能直接操作画布和工具栏，桌面能观察封面的两面与断口。关闭 WebGL 后可完成同一调查。 | [桌面封面](evidence/desktop-cover-1440.png) · [剖面与完整流程测试](../../tests/e2e/h690.spec.ts) |
| E7 | 现场教学随出露推进，从找断缘到观察纹理、再到原位登记。辨析题要求区分外观线索与实物核验。 | [初始探点](evidence/projector-ground-before.png) · [本层已出露](evidence/projector-ground-exposed.png) |
| E8 | 对照提取前后断缘外同一片土的亮度，核实影子随标本消失。分别使用上层 B2、下层 D2 验证清扫完成自动展示本件模型、翻面、刷新与再次查看。 | [断缘和投影](evidence/projector-ground-contact.png) · [原位查看陶片模型](evidence/projector-excavated-model.png) |
| E9 | 清扫始终显示系统指针。拖出土面、全景或模型后视图停止，越界结束的最后一笔保存后可手动打开模型。 | [鼠标越界测试](../../tests/e2e/h690.spec.ts) |
| E10 | 用第三层 E3 核对浅色陶面和两个视图上传的实际网格，保留修复前已登记、提取的案卷。 | [清扫中](evidence/projector-rim-partial.png) · [完整出露](evidence/projector-rim-in-place.png) · [立体观察](evidence/projector-rim-model.png) |
| E11 | 逐件切换内外壁，核对十五件图鉴的照片、档案层号、教学探点和不同的观察说明。从立体模型往返图鉴后保留模型朝向。 | [口沿片图鉴](evidence/projector-field-guide.png) · [浏览器验证](../../tests/e2e/h690.spec.ts) |
| E12 | 逐层切换教学剖面的填土说明，图上选中层与正文同步，原档实测图另外提供来源。翻阅资料后回到原探点。 | [灰坑剖面](evidence/projector-pit-guide.png) |
| E13 | 将两件已提取标本拖上实验台，各标一处疑似断缘。提交、刷新后标记仍在，案卷保留学生标记及专家结果。 | [三维标记与重载测试](../../tests/e2e/h690-table.spec.ts) |
| E14 | 拉开三层填土，切换两处发现点。对照完整登记和事后补记，核对记录卡、现场照片及连线条件。 | [回放实现](../../src/archive/Replay.tsx) · [原位与补记测试](../../src/investigation.test.ts) |
| E15 | 人工对照 E3 的 `JD02017` 外翻口沿和 B2 的 `JD00076` 绳纹起伏，斜视检查凹沟与凸起上的残土差异。 | [网格生成](../../src/model/specimenMesh.ts) · [口沿模型](evidence/projector-rim-model.png) · [斜视土面](evidence/projector-ground-oblique.png) |
| E16 | 从小图和全景切换探点，预览另一层后取消，确认仍在原点。平移途中再次选点，核对最终位置和原有笔迹。 | [布方图与镜头测试](../../tests/e2e/field-camera.spec.ts) |
| E17 | 从测试目录进入概览，区分研究中 251 对实物拼合、其中 93 对跨层与教学选用的 3 组配对。 | [概览文案](../../src/Home.tsx) · [概览与完整调查测试](../../tests/e2e/h690.spec.ts) |

## 早期验收记录

当时的静态包通过 TypeScript 检查和 Vite 构建，Vitest 通过 16 项测试，Playwright 在本机 Edge 中通过 10 个场景。标本核验脚本检查了 15 件档案、30 张原始照片和 3 组拼合摘录，专家工作表第 2 至第 4 行另已逐行比对。以上数字仅对应当次 H690 验收。当前项目的检查命令见[项目说明](../../README.md#开发与验证)。
