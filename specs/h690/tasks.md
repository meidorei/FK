# 首案验收记录

课堂使用 1366×768 投影与 1440×900 桌面浏览器。每次新调查采用相同的教学探点，便于比较学生选择对案卷证据的影响。

| 规格 | 已实现与复核的行为 | 复核依据 |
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

静态包通过 TypeScript 检查和 Vite 构建。Vitest 通过 16 项测试，Playwright 在本机 Edge 中通过 10 个场景。标本核验脚本检查 15 件档案、30 张原始照片和 3 组拼合摘录。专家工作表第 2 至第 4 行另已逐行比对。
