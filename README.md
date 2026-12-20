# 探方

《探方》开放九个考古教学案例。你可以根据断口拼回彩陶壶，从房址里的谷粒推测房屋用途，或用五枚木简核对一笔粮仓账。桌面浏览器和触屏均可使用，无需登录。**进度和案卷保存在本机浏览器中，各案独立。**

[选择探方](#选择探方) · [本地运行与续玩](#本地运行与续玩) · [第一次调查](#第一次调查) · [器物观察与小测](#器物观察与小测) · [编钟、藻井与汉简](#编钟藻井与汉简) · [开发与验证](#开发与验证) · [开发交接](docs/HANDOFF.md) · [课程材料与体验报告](#课程材料与体验报告)

## 选择探方

首次打开[封面](specs/portal/evidence/cover-1440.png)时按下「进入」印章。用键盘也可以按 Tab 选中印章，再按 Enter。进入后，在「选择探方」点缩略图或名称先看本案概览，无需等待轮播。点页眉「返回封面」可再次查看封面。大嘴子、南海Ⅰ号、编钟、藻井和汉简的概览使用 `#intro`，下表保留原来的直达书签。[桌面首页](specs/portal/evidence/desktop-1440.png)在 1366×768 和 1440×900 下分三行三列。[手机首页](specs/portal/evidence/mobile-390.png)向下滚动可见全部九案。

| 探方 | 案例与场景规格 | 直达地址后缀 | 第一次可以做什么 |
| --- | --- | --- | --- |
| 01 | [半山彩陶壶复原](specs/majiayao/requirements.md) | `?case=majiayao#home` | 登记八块陶片的模拟出土位置，按断口与黑彩拼回整壶。 |
| 02 | [大嘴子聚落调查](specs/dazuizi/requirements.md) | `?case=dazuizi#home` | 从全景选房，跟随 F3 路线，用破罐和谷粒解释房屋用途。 |
| 03 | [南海Ⅰ号沉船调查](specs/nanhai/requirements.md) | `?case=nanhai#dive` | 布尺复测、取泥样、托取散片，提交交接手记。 |
| 04 | [良渚玉璧三维观察](specs/liangzhu/requirements.md) | `?case=liangzhu#home` | 完成四道磨璧工序，翻看玉璧的内孔、外缘和表面。 |
| 05 | [青花瓷盘](specs/blue-white-vase/requirements.md) | `?case=blue-white-vase#home` | 在盘心、内壁和口沿分区绘画，查看自己的三维瓷盘。 |
| 06 | [中国铜镜](specs/bronze-mirror/requirements.md) | `?case=bronze-mirror#home` | 擦亮模拟镜面，翻到背面，找出镜钮与 TLV 纹。 |
| 07 | [曾侯乙编钟听辨](specs/bianzhong/requirements.md) | `?case=bianzhong#home` | 比较三口钟的正鼓和侧鼓，听示范后复奏四个音。 |
| 08 | [敦煌藻井复原](specs/dunhuang/requirements.md) | `?case=dunhuang#home` | 沿圆周拖动三圈莲瓣，对照参考图接续纹样。 |
| 09 | [居延汉简编联](specs/juyan/requirements.md) | `?case=juyan#home` | 从右向左编排五枚木简，按出入账补写月末结余。 |

**课堂选案**　01–03 练习[现场调查](#第一次调查)，04–06 可做[器物观察与小测](#器物观察与小测)，07–09 在[编钟、藻井与汉简操作台](#编钟藻井与汉简)练习。最后三案无需 WebGL，编钟还可静音练习。编号随[开放清单](public/cases/index.json)变化，制作书签时请用表中的案例 ID。

目录上方的轮播每 7 秒换图。进入轮播区后按左右方向键或点「上一张」「下一张」会暂停轮播。按 Tab 进入轮播区也会暂停，点「播放轮播」可恢复。用 Tab 选中「跳到探方入口」，按 Enter 直达目录。系统开启「减少动态效果」时默认暂停。

进入案例后可点「操作手册」查看步骤，在页脚点「数据来源与署名」查阅出处。点左上角「探方」返回首页。[大辛庄 H690](specs/h690/requirements.md) 暂停开放，旧链接会返回首页。

## 本地运行与续玩

**已有交付包时**，保持 `dist/` 目录完整，在它的上一级目录启动静态服务器，打开[本地首页](http://127.0.0.1:4173/)。下面的命令适用于已安装 Python 3 和 `py` 启动器的 Windows 电脑。

```powershell
py -3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

**从源码启动**需要 Node.js 24 和 pnpm，依赖版本见 [package.json](package.json)。部分 pnpm 版本会在运行项目脚本前自动安装缺少的依赖。缺少依赖时，按[项目约定](AGENTS.md)确认安装方案后再执行 `pnpm install`。只核验案例资料时，可直接运行[下文的 Node.js 命令](#开发与验证)。

依赖就绪后，在仓库根目录运行 `pnpm dev`，打开终端显示的地址。要预览构建结果，依次运行 `pnpm build` 和 `pnpm preview`。构建会先检查 TypeScript，再生成 `dist/`。

**制作课堂书签时**，可让学生跳过封面直达案例。把表中的后缀加在站点地址后，例如[在本地预览中打开大嘴子](http://127.0.0.1:4173/?case=dazuizi#home)。保留 `?case=...` 才能指定案例。单独使用 `#field`、`#lab` 或 `#archive` 会打开清单中的第一案。链接只定位页面，个人案卷保存在本机。

**继续调查时**，请使用同一浏览器配置、协议、主机和端口重新打开。每个案例独立保存。`localhost` 和 `127.0.0.1` 各有一份存档，开发服务与预览服务使用不同端口时也一样。清除站点数据会移除案卷。

| 案例 | 换页或刷新后可继续 | 需要留意 |
| --- | --- | --- |
| 半山、大嘴子 | 已登记的发现、操作记录与案卷 | 先登记再离开现场。大嘴子的首次路线和按范围暂存的用途推测草稿只在当前标签页内延续。 |
| 南海Ⅰ号 | 潜水日志、视角、已提交的交接手记 | 手板选项、待返回的任务和未提交的手记暂存在当前标签页。交接前请保留这个标签页。 |
| 良渚玉璧 | 磨制工序、已保存的文字记录 | 「形制观察」的勾选进度只在当前页面保留。 |
| 青花瓷盘、中国铜镜 | 已保存的文字记录 | 青花画稿、烧成效果和磨镜进度会在离开操作页时重置。 |
| 编钟、藻井、汉简 | 操作进度与已写入的案卷 | 「重新练习」会清空本轮操作与草稿，保留已入卷的记录。 |

**交作业前先检查案卷。** 玉璧、瓷盘和铜镜的观察与推测至少填一栏，点「保存记录」后再换页或答题。编钟、藻井和汉简需先完成练习，两栏都填写后才能保存。未保存的文字和小测答案不会随刷新恢复。可用「打印案卷」留存已写入的记录。若器物记录提示未能保存到本机，请在刷新或离开本案前点「重试保存」或打印留存。

| 页面提示或现象 | 如何处理 |
| --- | --- |
| 「探方目录未能载入」 | 通过 HTTP 打开完整站点，确认同一站点下的 `cases/index.json` 返回 JSON 数组，再点「重新读取」。直接双击 `index.html` 可能无法加载目录和模型。 |
| 「当前没有开放的探方」 | 目录已读到，但没有可用案例。核对[开放清单](public/cases/index.json)中的编号是否与[案例目录](src/caseCatalog.ts)一致。 |
| 封面或缩略图缺失 | 仍可点目录中的案例名称进入。按[案例目录](src/caseCatalog.ts)的 `cover` 路径检查站点上的图片。 |
| 前三个案例提示「无法打开本机案卷」 | 检查站点存储权限和磁盘空间后点「重新读取」。也可从空白案卷开始「临时试玩」，不覆盖原档。试玩进度仅在当前页面保留，刷新或离开本案后会丢失。 |
| 操作台提示「案例资料未载入」 | 检查站点上的 `cases/<id>/case.json` 能否读取、案号是否与网址一致。修复后点「重试」。 |
| 操作台提示「本机存档不可用」或「浏览器未能保存案卷」 | 先复制两栏文字，保留当前页面。检查站点存储权限和可用空间，再重试。排查时请勿清除原站点数据。 |

## 第一次调查

### 马家窑 · 半山彩陶壶复原

1. 在概览点「进入第一探方」。新调查从 C1 的 `BS05` 开始，也可在 3×4 布方小图或「放大全景」中选点。用鼠标或手指按住陶面向外扫，移出土面即停笔，再按下才能继续。临近完成时跟着虚线圈来回刷，一笔能清理多个点。也可聚焦土面后按空格辅助清扫。
2. 陶面出露达到 100% 后，翻看模型，点「返回探方」，依次点「登记出土位置」「提取陶片」。点「前往下一探点」继续发掘，默认第二片在 C3，编号为 `BS02`。
3. 点「前往拼合台」，从[标本盘](specs/majiayao/evidence/bench-empty.png)里依次点取两片，放到空白工作垫上。若只提取了一片，点「返回发掘现场，再取一片来比对」即可继续发掘。
4. 对照黑彩、器壁弧度和断口。拖近相配的断缘，看到[两条金线和半透明落位轮廓](specs/majiayao/evidence/bench-fit-preview.png)后，在台内松手。八片合拢后点「复查接缝」可单独对照自己拼过的两片。打开「调查案卷」，点「看登记与拼合经过」回看八条登记和七次拼合。

| 拼合台操作 | 操作方法 |
| --- | --- |
| 取出 | 点按盘中标本或聚焦后按 Enter，第一组居中，之后优先放到空位。用鼠标或手指拖入工作垫可指定位置，台外松手或按 Esc 取消。 |
| 选中与收回 | 点标有「在台」的缩略图选中该组，点「放回标本盘」整组收好。再取出时保留接缝和朝向。 |
| 移动与试拼 | 从盘中拖入只会摆放标本。落桌后左拖陶片或片组试拼。键盘选中标本后用方向键移动，聚焦台面按 Enter 试拼。 |
| 调整朝向 | 右拖陶片，或点编号旁的「旋转」。红色 X 环前后翻（W/S），绿色 Y 环左右转（A/D），蓝色 Z 环在画面内旋转（Q/E）。点轴标后可按 15° 微调，按 Esc 收起。 |
| 切换视角 | 拖空白处环绕，滚轮缩放，点「全桌视角」复位。 |

刷新后，留在台上的片组会恢复原来的位置和朝向。旧案卷没有取放记录时，已拼好的片组会保留在盘中，取出即可续拼。已复原的整壶可直接查看。

模型依据大都会艺术博物馆藏品 [`1992.165.9`](https://www.metmuseum.org/art/collection/search/44723) 的四张原照建立。断口、内壁、出土格位和埋深均为教学设定。

### 大连大嘴子 · 聚落调查

首次可在「遗址全景」点「去 F3 看破罐里留下了什么」，也可自由选房。直接从地图进入 F3 时，点「跟着破罐做一次调查」也能接入路线。沿这条路线完成以下三步即可入卷。

1. 在 F3 选「陶片断面」，沿痕迹轻刷或点「沿线索清理一笔」。破罐出露后点**「登记原位发现」**。
2. 点「去文物台观察谷粒」，依次点「放大谷粒」「写下谷粒观察」。写下自己看到的颜色或形状，点「保存器物观察」。
3. 点「去案卷写 F3 的判断」。在「我的用途推测」中，**把解释范围选为 F3**，勾选「破罐与炭化谷物」，写下判断并点「保存用途推测」。出现「这次调查已入卷」后，可查看案卷或继续探索。针对整个遗址的推测会单独保存。

切换范围时，文字和勾选按范围分别暂存。目标范围还没有草稿或记录时，可以主动复制上一份草稿。入卷后可试答谷物证据能否证明「专用粮仓」。想进一步比较房址、渔具、石墙和邻址，可从全景的「聚落专题」进入，引用两项记录写聚落小结。

[1987 年分布图](https://contents.nahf.or.kr/viewer/viewImage.do?fileName=sk_0013967.jpg&levelId=sk.d_0001_0080_0010_0030)对应两个发掘区的 39 座房址、8 个编号坑迹和两段可辨石墙。两次发掘合计发现 51 座房址。全景可按房号选点，查看 [30 座房址的结构示意](public/cases/dazuizi/house-plans.json)。遇到叠压，先登记上层房址边界，再清理下层。文物台另提供 [12 项图录参考标本](public/cases/dazuizi/specimens.json)，可按同一比例比较 F8 与 F27 的纺轮或 F35 的两方石砚。

[F3 平面与剖面图](https://contents.nahf.or.kr/item/level.do?levelId=sk.d_0001_0080_0010_0030_0150&viewImage=Y)提供 15 处遗物和 5 个柱洞的位置。半透明木构是复原假说。[现场记录](https://www.sohu.com/a/191131654_556515)与[展览资料](https://www.dl-library.net.cn/wenxian/dlnet/content.php?id=488416)记载六罐炭化谷物，其中有稻米。六个教学观察点与盛粮器的逐件对应关系、每罐所含物种仍待核对。

### 广东阳江 · 南海Ⅰ号沉船调查

进入海底后，用 WASD 游动，Q 上浮、E 下潜，拖动空白处或用方向键环顾，L 切换潜水灯。触屏可滑动转头、按住游动键。[桌面手板](specs/nanhai/evidence/dive-guide-1440.png)在视野右侧，[手机手板](specs/nanhai/evidence/dive-guide-390.png)在视野下方。

第一次潜水跟着手板即可。找不到作业点时，看测绘图上的金圈，点「转向目标」再自行游近。打开[任务清单](specs/nanhai/evidence/dive-tasks-1440.png)可随时换项，收起清单后朝向不变。手板按 9 个主项计进度，钢钎观察和第二管对照样选做。若某项缺少记录，点「先做…」补齐，再点「继续…」回到原任务。下面是手板推荐的路线，换序时可查[交接条件](specs/nanhai/requirements.md#任务清单与交接条件)。

1. **下潜布线**　沿导向绳下潜，在绳脚附近固定黄尺零端，向北放尺并固定四米端。
2. **瓷片调查**　给瓷沿断口搭尺，沿黄尺拖动尺端，或在手板上逐格微调。看到直角标记后登记读数，另行登记旁边的散片。摆好方格框和比例尺，拍照或画草图。
3. **清理取样**　扫开瓷沿与北侧壁脚的浮泥，点「检查接触线」即可[圈出缺口](specs/nanhai/evidence/dive-brush-gap-1440.png)。清出连续的一段后点「停手，保留剖面」。

   从比例尺一侧面向北壁，开「侧光」，等浮泥沉降。选「实线 · 可见」，沿砂粒上缘从[一枚金点向另一枚横描](specs/nanhai/evidence/dive-trace-1440.png)。可分笔，实线左右跨度要达到 **13.2 厘米**。虚线只标待查处。点「收录层界观察」，再从相近角度复拍或参照原状草图的灰线补画剖面。

   在[泥壁高亮处](specs/nanhai/evidence/dive-sampling-1440.png)取一管泥样，选好管签再点圈出的取样孔。换到四米端复测同一处瓷沿断口，偏差不超过 0.1 米才算完成。若选错断口或超差，手板会并列显示两次的距零端读数、垂距和差值。每次复测均留在案卷里。
4. **托取返航**　对照原状记录，点散片或[沿箭头推进承托盘](specs/nanhai/evidence/dive-tray-1440.png)，连盘托起并装入带签容器。回程测量断木。每管泥样都标明出处后，才能送入回收篮。示意收篮，补齐剩余主项，分别填写「能确认什么」和「哪里还待查」并提交。

误点海床上的换项箭头时，可在手板上直接返回刚才的任务。交接后，在「潜水案卷」可对读影像、草图、复测偏差和样管出处，也可在无提示点的泥壁上练习找层界和取样位置。旧馆内链接回到海床，旧照片归入「早期调查」。调查窗、泥层和散片位置为教学复原，水下记录由玩家生成。[现场依据与图像署名](public/cases/nanhai/case.json)

## 器物观察与小测

良渚玉璧、青花瓷盘和中国铜镜都能从概览进入操作页，也可直接用 `#lab`、`#knowledge` 和 `#archive` 打开操作、文物知识和观察案卷。书签要保留案例参数，例如[本地预览中的铜镜知识页](http://127.0.0.1:4173/?case=bronze-mirror#knowledge)。

- **良渚玉璧**　点「开始磨璧」，依次选料、切割成圆、管钻中孔、打磨抛光。选错后根据提示重试。到[成品观察](specs/liangzhu/evidence/observation-1440.png)拖动或用方向键转动玉璧，滚轮缩放。在「形制观察」逐一点击八个部位。右侧「观察分区」可单独选取要记录的位置。
- **青花瓷盘**　点「开始绘青花」，可以先看[四种纹样](specs/blue-white-vase/evidence/painting-1440.png)，也可以从空盘起笔。选盘心、内壁或口沿，调「分水浓淡」并按住拖画。点「分区线」可隐藏参考线，画稿不受影响。**套用样式、随机样式和清空都会覆盖整张画稿**。点「入窑烧成」看[三维瓷盘](specs/blue-white-vase/evidence/plate-1440.png)。改画后再烧一次。底足只供观察和记录。
- **中国铜镜**　点「开始磨镜」，在圆内来回擦拭，[进度](specs/bronze-mirror/evidence/polishing-1440.png)达到 55% 后点「镜成」。选「钮」或「内区纹饰」查看[镜背](specs/bronze-mirror/evidence/mirror-1440.png)，选「镜面」回到正面。照镜功能可选，需在 HTTPS 或本机安全环境中主动开启。拒绝授权仍可观察、记录和答题。

**怎样写一条记录**　先选分区。以铜镜为例，在观察栏写“镜背中央有一个凸起”，在推测栏写“它可能用来系绳”。至少填一栏再点「保存记录」。切换到「观察案卷」核对分区和两栏文字，可以继续添加或打印。

**怎样做小测**　每案的「文物知识」有六张知识卡和六道题。可点页首「知识小测」直接跳到题目，每题选一个答案。答完全部题目才能提交，随后可看分数和逐题解析。点「重做」会清空本轮答案并重新打乱选项，案卷保留。

### 馆藏照片与教学模拟

三件器物的参考照片来自克利夫兰艺术博物馆的 [CC0 开放馆藏](https://www.clevelandart.org/open-access)。三维器形、工艺步骤和互动效果用于教学。课堂引用实物尺寸与产地时，请使用下表的馆方记录。

| 馆藏记录 | 实物资料 | 页面与模型的区别 |
| --- | --- | --- |
| [良渚玉璧 1917.974](https://www.clevelandart.org/art/1917.974) | 外径 32 厘米，厚 1 厘米，孔径 5.4 厘米 | 教学资料依次标为 22.4、0.9、5.2 厘米。模型两面共用一张原照。 |
| [青花凤凰牡丹盘 1954.579](https://www.clevelandart.org/art/1954.579) | 明代，16 世纪末至 17 世纪初，福建南部，直径 47.3 厘米 | 页面标有景德镇和约 28 厘米。三维盘面采用自己的画稿。 |
| [多乳丁 TLV 纹铜镜 1995.298](https://www.clevelandart.org/art/1995.298) | 公元 9 年至 23 年，直径 16.9 厘米 | 项目标为约 16 厘米。镜背用馆藏照片，正面和锈层由程序生成。 |

## 编钟、藻井与汉简

从首页选案后，点概览里的进入按钮即可打开操作台。打开「操作手册」可随时查看步骤。以下链接指向操作截图。

### 曾侯乙编钟听辨

1. 在[三口钟](specs/bianzhong/evidence/study-1440.png)上分别点圆形的正鼓和菱形的侧鼓，也可按数字键 1 至 6。比较同一口钟的两个读数。重复敲同一处只算一个测点。
2. 测满六处后，按「复奏短句」提示敲完四个音。可点「听示范」看钟位依次亮起，或点「回听敲击」检查自己最近的演奏。敲错后从当前音继续。
3. 记录一对频率和你听到的差别。静音时可以只读表格和高亮。钟声由浏览器合成，频率、音色和旋律都为教学设定。

### 敦煌藻井复原

1. 在[莲花纹样](specs/dunhuang/evidence/study-1440.png)上沿圆周拖动花瓣，松手后吸附到最近一格。也可选外圈、中圈或内圈，再点「左转一格」「右转一格」。聚焦图案后可按左右方向键。
2. 点「查看参考图」对比轮廓，点「返回复原」继续。每圈有八个重复单元，转过 45° 后纹样等价。三圈都显示「已对齐」即可记录。
3. 选一处接缝，写下颜色、轮廓或叶脉如何接续。练习图参考莫高窟第 407 窟的莲花结构，分圈和错位由程序设定。

### 居延汉简编联

1. 在[木简编联台](specs/juyan/evidence/study-1440.png)点一枚简看释文，再点另一枚互换位置，也可拖放。月初库存放在最右，按日期向左排至月末。
2. 点「核对简序并编联」。顺序有误时，从提示的位置重新看日期。出现编绳后顺序锁定，按入粟加、出粟减推算结余，选择末简缺字。选错可重试。
3. 记录哪些字说明先后顺序、哪些数字支持补字。五枚简的文字、日期和收支均为教学创作。

### 保存和重做

看到「练习已完成」后点「写入案卷」。把能直接看到或听到的内容写在「观察到的现象」，把自己的解释和疑问写在「我的推测」。点「保存并查看案卷」，等页面进入案卷后再离开。每条记录同时保留操作证据和两栏文字，最新记录在上方。

从「我的案卷」可回看或打印，也可以直接打开 `?case=<id>#archive`。点「返回操作台」可继续原进度。确认「重新练习」会清空本轮操作和草稿，已保存的案卷仍可查看。

## 大辛庄 H690 灰坑调查（暂停开放）

[开放清单](public/cases/index.json)决定首页显示的案例及顺序。H690 的[案例资料](public/cases/h690/)和本机存档独立保留。需要重新开放时，将 `h690` 加回清单并重新构建。运行 H690 浏览器测试时，[测试辅助函数](tests/e2e/case-catalog.ts)会临时替换清单响应，无需改动公开目录。

课堂可用上层 B2 的 `JD00076` 和下层 D2 的 `JD13918` 做两次平行调查。按住左键清土，滚轮可放大至 2.5 倍，点「斜看土面」观察凹痕和断面。一次在提取前登记两处位置，另一次漏记一处。

在三维实验台给两件陶片各标一处疑似断缘，提交后对照专家表。案卷保留学生标记，未收录的组合显示「尚无核验记录」。提取后的「补记」保留回忆的层位，无法补回原位坐标。只有专家核验通过且两处均在提取前登记，案卷才会在剖面上连线。

研究者在 [Daxinzhuang-18K 1.0.0](https://doi.org/10.5281/zenodo.21553799) 中核验了 251 对实物拼合，其中 93 对跨层。本案选用 15 件标本、30 张内外壁原照和 3 组配对。原始编号、作者及 CC BY 4.0 署名见[案例清单](public/cases/h690/case.json)。三层填土和探点坐标为教学设计。

## 开发与验证

前端使用 React、TypeScript 和 Vite。站点可托管在域名根目录或子目录，保留 `dist/` 内的相对路径。[入口](src/main.tsx)读取[开放清单](public/cases/index.json)并处理旧链接，[案例目录](src/caseCatalog.ts)提供封面、署名与入口文案。[App](src/App.tsx)在选案后才加载对应场景。

| 维护范围 | 实现入口 | 验收依据 |
| --- | --- | --- |
| 页面设计与评审 | [项目技能 `$design-tanfang-page`](.agents/skills/design-tanfang-page/SKILL.md) · [主题与通用控件](src/style.css) · [共用概览](src/CaseOverview.tsx) | [跨案场景](specs/portal/requirements.md) · [配色检查](scripts/check-contrast.mjs) |
| 首页与旧链接 | [首访封面](src/CoverLanding.tsx) · [选案目录](src/SiteHome.tsx) · [响应式布局](src/site-home.css) · [案例导航](src/CaseLayout.tsx) | [场景与截图](specs/portal/requirements.md) · [浏览器测试](tests/e2e/case-catalog.spec.ts) |
| 半山彩陶 | [陶片与断口](src/majiayao/vessel.ts) · [标本盘](src/majiayao/SpecimenTray.tsx) · [实验台](src/majiayao/Bench.tsx) · [拼合判定](src/majiayao/table.ts) · [回放](src/majiayao/journal.ts) | [场景与截图](specs/majiayao/requirements.md) |
| 大嘴子 | [首次路线](src/dazuizi/FirstSurveyGuide.tsx) · [地点路由](src/dazuizi/siteRoutes.ts) · [发现与推测](src/dazuizi/digRecord.ts) · [案卷](src/dazuizi/record.ts) | [场景与资料](specs/dazuizi/requirements.md) |
| 南海Ⅰ号 | [潜水现场](src/nanhai/DiveSurvey.tsx) · [任务清单](src/nanhai/DiveChecklist.tsx) · [作业条件](src/nanhai/fieldwork.ts) · [描线工具](src/nanhai/FieldTools.tsx) · [回放](src/nanhai/journal.ts) | [场景与截图](specs/nanhai/requirements.md) · [浏览器测试](tests/e2e/nanhai.spec.ts) |
| 良渚玉璧 | [观察页](src/liangzhu/Liangzhu.tsx) · [工序](src/liangzhu/craft.ts) · [模型](src/liangzhu/biModel.ts) | [场景](specs/liangzhu/requirements.md) · [浏览器测试](tests/e2e/liangzhu.spec.ts) |
| 青花瓷盘 | [操作页](src/blue-white-vase/BlueWhiteVase.tsx) · [画布](src/blue-white-vase/PaintGame.tsx) · [模型](src/blue-white-vase/plateModel.ts) | [场景](specs/blue-white-vase/requirements.md) |
| 中国铜镜 | [操作页](src/bronze-mirror/Mirror.tsx) · [磨镜](src/bronze-mirror/PolishGame.tsx) · [照镜](src/bronze-mirror/useCamera.ts) | [场景](specs/bronze-mirror/requirements.md) · [年代测试](tests/e2e/bronze-mirror.spec.ts) |
| 三件器物的共用功能 | [记录与案卷](src/liangzhu/ArtifactJournal.tsx) · [记录框样式](src/liangzhu/liangzhu.css) · [知识卡与小测](src/liangzhu/Knowledge.tsx) · [数据校验](src/liangzhu/knowledgeTypes.ts) | [案卷与小测验收](specs/portal/requirements.md#器物案例的共用检查) · [浏览器测试](tests/e2e/artifact-pages.spec.ts) |
| 编钟、藻井、汉简 | [操作台与案卷](src/study/Study.tsx) · [判定与证据](src/study/rules.ts) · [敲钟](src/study/Bells.tsx) · [转动莲瓣](src/study/Lotus.tsx) · [编简](src/study/Slips.tsx) · [布局](src/study/study.css) | [三案共用检查](specs/portal/requirements.md#编钟藻井和汉简的共用检查) · [规则测试](src/study/rules.test.ts) · [浏览器测试](tests/e2e/study.spec.ts) |
| H690 | [现场](src/excavation/) · [实验台](src/lab/) · [案卷](src/archive/) · [证据规则](src/investigation.ts) | [规格](specs/h690/requirements.md) · [设计](specs/h690/design.md) · [验收记录](specs/h690/tasks.md) |

半山、大嘴子、南海Ⅰ号、编钟、藻井、汉简和 H690 通过[存档模块](src/notebook.ts)分案打开 IndexedDB，打开失败时回退到 localStorage。两者之间不会自动迁移。玉璧、瓷盘、铜镜直接将文字记录写入各自的 localStorage 键，玉璧另存[磨制进度](src/liangzhu/store.ts)。各案存档键、刷新后的恢复顺序和排查步骤见[开发交接](docs/HANDOFF.md#排查存档与续玩)。

**只核验资料**时，在仓库根目录用已有的 Node.js 24 运行下方命令。[核验脚本](.agents/skills/check-sherd-evidence/scripts/check-case.mjs)检查四个现场案例的本地记录和铜镜知识卡配图。三件器物的馆藏号、年代、尺寸、图片来源和题目仍需按[证据核对说明](.agents/skills/check-sherd-evidence/SKILL.md)核实。[编钟](public/cases/bianzhong/case.json)、[藻井](public/cases/dunhuang/case.json)和[汉简](public/cases/juyan/case.json)的背景资料与教学说明需分别对照各案列出的出处。

```powershell
node .agents/skills/check-sherd-evidence/scripts/check-case.mjs
```

**项目依赖就绪后**，按改动范围选择检查。

| 命令 | 检查内容 |
| --- | --- |
| `pnpm check:case` | 与上面的 Node.js 命令二选一。核对馆藏照片、房址图版和标本、沉船调查依据与图像授权、H690 原照与专家配对、铜镜知识卡配图。 |
| `node scripts/check-contrast.mjs` | 检查[脚本](scripts/check-contrast.mjs)读取的主题色与预设配色。玉璧、瓷盘和铜镜记录框的文字和光标另按[共用检查](specs/portal/requirements.md#器物案例的共用检查)在浏览器里核对。 |
| `pnpm test` | 用 Vitest 运行 `src/**/*.test.ts`，检查登记、拼合、推测引用、潜水作业、旧档回放，以及复奏、对齐、编联和入卷条件。 |
| `pnpm build` | 运行 `tsc --noEmit` 和 Vite 构建，更新 `dist/`。 |
| `pnpm test:e2e cover-landing.spec.ts case-catalog.spec.ts study.spec.ts` | 对最新构建检查首访封面、九案目录、旧链接、三个操作台、存档恢复和异常提示。 |
| `pnpm test:e2e artifact-pages.spec.ts liangzhu.spec.ts bronze-mirror.spec.ts` | 检查器物分区、绘制、烧成、磨镜、模拟视频流、知识页重试与案卷。 |
| `pnpm test:e2e` | 运行完整 [Playwright 套件](tests/e2e/)。测试会启动或复用 `127.0.0.1:4173` 上的预览服务，默认使用本机 Edge。 |

浏览器验收前先运行 `pnpm build`，确认 4173 端口空闲或正在提供本项目的最新构建。[Playwright 配置](playwright.config.ts)在本地允许复用服务。[南海Ⅰ号测试](tests/e2e/nanhai.spec.ts)中有用例直接访问 `127.0.0.1:4173`，只改全局 `baseURL` 会让这些用例连到其他服务或连接失败。在已安装 Chrome 的电脑上，可在 PowerShell 当前会话设置 `$env:PLAYWRIGHT_CHANNEL = 'chrome'`。九案合并时的定向测试与覆盖范围见[开发交接](docs/HANDOFF.md#复现本轮检查)。

部分浏览器测试会写入 `specs/<case-id>/evidence/` 下的截图。运行前后用 `git status --short` 检查变化。修改交互时同步对应场景，复核 1366×768、1440×900、禁用 WebGL，以及各案的触屏和存储降级路径。

若其他工程已有兼容的 React、React DOM、Vite、TypeScript、Vitest 和 React 类型包，可运行 `node tools/build-existing.mjs <已有工具项目路径...>` 复用依赖。有 Three.js 及其类型时，该脚本用 Three.js 渲染 H690 探方，缺少它们时使用共用几何与投影的原生 WebGL 2 渲染器。设备缺少 WebGL 时，H690 仍可用二维剖面完成调查。

维护 H690 时，[导入脚本](tools/import_case.py)可按需重新下载本案档案。运行 `node tools/export-pottery.mjs` 可从浏览器使用的网格重新导出[绳纹陶片教学模型](public/cases/h690/models/cord-marked-sherd.glb)。器形与尺度为教学设定。

## 课程材料与体验报告

这些材料保留汇报或测试当时的界面。当前九案的入口和操作指南见[选择探方](#选择探方)。

| 材料 | 文件 |
| --- | --- |
| 课堂汇报 | [可编辑幻灯片](docs/探方-课堂汇报.pptx) |
| 开题汇报 | [可编辑幻灯片](docs/探方-开题汇报.pptx) · [打包文件](docs/Tanfang-Proposal.zip) |
| 开题汇报（含土坑演示） | [可编辑幻灯片](docs/探方-开题汇报-含土坑演示.pptx) · [打包文件](docs/Tanfang-Proposal-Pit.zip) |
| 单人首次游玩体验 | [HTML](docs/探方-单人首次游玩体验报告.html) · [PDF](docs/探方-单人首次游玩体验报告.pdf) |
| 三个探方的操作指引 | [逐步指引体验报告](docs/探方-三个探方逐步指引体验报告.html) · [引导优化复测报告](docs/探方-三个探方引导优化复测报告.html) |
