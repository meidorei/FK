# 青花瓷盘 · 分区绘制与成品观察

从[首页](../portal/requirements.md)选「青花瓷盘」，或打开 `?case=blue-white-vase#home`。点「开始绘青花」进入 `#lab`。`#knowledge` 打开文物知识，`#archive` 打开观察案卷。案例对象为盘，书签与资源目录沿用 `blue-white-vase`。参看[操作页](../../src/blue-white-vase/BlueWhiteVase.tsx)和[成品示例](evidence/plate-1440.png)。

## 馆藏参照与画稿

[青花凤凰牡丹盘 1954.579](https://www.clevelandart.org/art/1954.579)藏于克利夫兰艺术博物馆。馆方记为明代、16 世纪末至 17 世纪初、福建南部，直径 47.3 厘米。[参考照片](../../public/cases/blue-white-vase/plate-photo.jpg)与[馆方公开图像](https://openaccess-cdn.clevelandart.org/1954.579/1954.579_print.jpg)逐字节相同，许可为 CC0。

- [案例清单](../../public/cases/blue-white-vase/case.json)、[器物数据](../../src/blue-white-vase/data.ts)与[知识页](../../public/cases/blue-white-vase/knowledge.json)使用约 1550–1610 年这一范围，页面标注景德镇，教学盘径约 28 厘米。引用此件的年代、产地和尺寸时以馆方记录为准。
- [盘体](../../src/blue-white-vase/plateModel.ts)由程序生成。「入窑烧成」把当前画稿贴到三维盘面。预设样式、分水档位与成品颜色都是教学模拟，不能用来推断原器的绘制顺序或烧成参数。

## 操作与验收

| 场景 | 操作与预期 |
| --- | --- |
| [工具布局](evidence/painting-1440.png) | 在 1366×768 和 1440×900 下，画盘在左，画笔与「入窑烧成」在右，首屏可直接操作。窄屏依次显示工具、画盘和烧成按钮。画笔分区和所选样式均有可识别的选中状态。 |
| [分区落笔](../../src/blue-white-vase/PaintGame.tsx) | 从空盘开始，选「盘心」后在中央按住拖动。移到口沿，超出当前分区的触点不再落笔。改选「内壁」「口沿」后可在各自圆环内补画。 |
| 分水与样式 | 将「分水浓淡」从 1 调到 5，对照新笔迹的颜色。可套用宝相莲、富贵牡丹、清廉莲池、松梅高洁，也可点「随机样式」。选样式会重绘整盘，「清空」会清掉全部分区。样式按钮前说明整盘重绘的后果。套用后补第一笔应显示「已落笔 1 下」。 |
| [三维成品](../../src/blue-white-vase/PlateViewer.tsx) | 初始为素盘。点「入窑烧成 · 看 3D 瓷盘」，检查自己的纹样是否上盘。拖动旋转、滚轮缩放，聚焦画布后用左右键转动。更换画稿再点入窑，三维视图应更新。 |
| 部位与案卷 | 「盘面部位」独立于画笔分区，可选盘心、内壁、口沿、底足。底足只供观察和记录。选「口沿」，写下边饰的重复方式，另栏写用途推测，保存后核对案卷。 |
| 续玩 | 离开操作页再返回，画稿和三维纹样重置。刷新后保存过的文字记录仍在。小测和画稿均不随案卷保存。 |

[器物页面测试](../../tests/e2e/artifact-pages.spec.ts)覆盖桌面鼠标和窄屏触控下的分区、清空、套用样式、手绘和烧成。文字案卷使用 localStorage 键 `tanfang-blue-white-plate-journal`。按[共用检查](../portal/requirements.md#器物案例的共用检查)复核空记录、触控、软件渲染、图片重试、小测和打印。
