# 良渚玉璧 · 磨制与三维观察

[首页](../portal/requirements.md)选「良渚玉璧三维观察」，或打开 `?case=liangzhu#home`。点「开始磨璧」进入 `#lab`。`#knowledge` 打开文物知识，`#archive` 打开观察案卷。参看[操作页](../../src/liangzhu/Liangzhu.tsx)和[成品观察示例](evidence/observation-1440.png)。

## 器形与依据

- 克利夫兰艺术博物馆的[良渚玉璧 1917.974](https://www.clevelandart.org/art/1917.974)为圆盘形软玉器，中央穿孔，年代为公元前 3300 年至公元前 2200 年。[正面照片](../../public/cases/liangzhu/bi-front.jpg)与[馆方公开图像](https://openaccess-cdn.clevelandart.org/1917.974/1917.974_print.jpg)逐字节相同，许可为 CC0。[三维模型](../../src/liangzhu/biModel.ts)用同一张照片生成正反面贴图，背面纹理不能作为独立观察证据。
- 馆方记载外径 32 厘米、厚 1 厘米、孔径 5.4 厘米。[案例清单](../../public/cases/liangzhu/case.json)与[教学数据](../../src/liangzhu/data.ts)依次标为 22.4、0.9、5.2 厘米。引用实物数据时按馆藏记录。
- 按故宫博物院[「肉、好」释义](https://www.dpm.org.cn/collection/jade/234394.html)，「好」指中孔，「肉」指孔周的玉质部分。界面和[小测](../../public/cases/liangzhu/knowledge.json)沿用「好肉」一词，教学时需分清两个概念。器形和孔沿可以观察，礼仪用途属于解释，记录时分栏书写。

## 操作与验收

| 编号 | 场景与预期 |
| --- | --- |
| R-401 至 R-404 | 按当前清单，玉璧排第四。概览可直达。清单移除本案时，旧书签返回首页。其他案例及 H690 的[旧链接规则](../portal/requirements.md#开放清单与旧链接)保持有效。 |
| R-410 至 R-412 | [三维视图](../../src/liangzhu/BiViewer.tsx)显示圆盘、外缘和贯穿中孔。拖动旋转、滚轮缩放，聚焦画布后用四个方向键转动。禁用 WebGL 时使用软件渲染。原照加载失败时提示刷新重试。 |
| R-420、R-421 | 在[形制观察](../../src/liangzhu/ShapeGame.tsx)逐一点击八个部位，模型随之转向，重复点击同一部位只计一次。集齐后可「重新观察」。直接点「观察分区」也会切换视角和记录部位，但不增加认识计数。 |
| R-430、R-431 | [磨制玉璧](../../src/liangzhu/CraftGame.tsx)按[四道工序](../../src/liangzhu/craft.ts)推进。依次选料、切割成圆、管钻中孔、打磨抛光。选错时给出原因，留在当前工序重试。完成后可查看成品或「重新磨一件」。旁边「工艺要点（参考）」可自由翻步，不改变磨制进度。 |
| R-440、R-450 | 选「内孔 · 孔沿」，在观察栏描述孔沿，在推测栏写可能的加工方式，保存后核对案卷。刷新应保留文字和磨制进度，形制观察勾选重置。重新磨制不会删除案卷。 |
| R-460 | 在页脚「数据来源与署名」及案卷核对馆藏号、CC0 和教学复原说明。 |
| R-490 至 R-492 | 按[首页与器物共用检查](../portal/requirements.md#器物案例的共用检查)核对两档桌面尺寸、触屏、键盘、软件渲染、案卷打印和小测。 |

## 存档与复核

文字案卷使用 localStorage 键 `tanfang-liangzhu-v1`，[磨制工序](../../src/liangzhu/store.ts)另存于 `tanfang-liangzhu-craft-v1`。在任一步刷新，核对已完成的步骤与下一题。按[开发与验证](../../README.md#开发与验证)构建后，运行 `pnpm test:e2e liangzhu.spec.ts`。现有[浏览器测试](../../tests/e2e/liangzhu.spec.ts)覆盖入口、三维视图、分区和案卷读写，工序与形制计数需另行核对。
