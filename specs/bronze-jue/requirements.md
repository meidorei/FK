# 青铜爵部位观察

从[目录](../portal/requirements.md)进入 `?case=bronze-jue#home`。默认清单下显示「第十探方」，换序后跟随开放清单。概览可直接进入部位观察、文物知识或观察案卷。

开放第十案时，[桌面目录](../portal/evidence/desktop-1440.png)在 1366×768 和 1440×900 下分五列两行，首屏可见全部入口。[手机目录](../portal/evidence/mobile-390.png)保持单列，可滚动到第十项。十张封面与目录链接一一对应，轮播一周后回到半山。保留原九案的概览地址、页面导航、案卷和键盘操作。

[首页轮播](evidence/cover-1440.png)、缩略图、概览和第一张知识卡共用[青铜爵轮廓](../../src/bronze-jue/outline.svg)。检查桌面和手机上的流、尾、双柱、鋬和三足，足尖须在画面内，鋬内空隙与四周背景连续。局部照片要能看到两根柱的顶部。

## 图像依据

- 封面和二维观察用克利夫兰艺术博物馆藏[青铜爵 1960.78](https://www.clevelandart.org/art/1960.78)，CC0。约公元前 1200 年和 20.3 × 19.7 厘米对应这件器物。
- [三维观察](evidence/observation-1366.png)采用 Jordan Schnitzer Museum of Art 发布的 [Ritual Wine Vessel (Jue) 2020:31.1](https://sketchfab.com/3d-models/ritual-wine-vessel-jue-2fcf0bc0ce374fd493f1203a2e70c36a)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。两件藏品分别记录，三维标注、陶范分块与浇口位置为教学示意。详见[素材清单](../../public/cases/bronze-jue/README.txt)。

## 验收场景

1. 在 `#lab` 拖动旋转，滚轮缩放，用方向键调整视角。点选图中圆点、两侧标注或部位列表，逐一查看流、尾、鋬、柱、三足和纹饰带的说明。标注跟随模型，重复选择同一部位只计一次，拖动不增加计数。「标注」切换图层，「复位」恢复初始视角，两者都保留进度。
2. 关闭 WebGL 或模拟模型加载失败，改用带标注的馆藏照片。在[手机观察页](evidence/photo-390.png)核对照片编号 1960.78、轮廓及六处标注。触屏点选照片热点或部位列表均可完成观察。
3. 标注六处后点「写记录」，焦点转到观察栏。填好观察和推测两栏才能入卷。写入失败保留文字，成功后在 `#archive` 分栏显示证据和文字，刷新后从 localStorage 的 `tanfang-bronze-jue-v2` 读回。手机上逐条显示操作证据、观察和推测，打印时保留四列表格和出处。「重新观察」仅清空本轮标注，保留本页输入和已入卷记录。
4. 在 `#knowledge` 查看六张知识卡及配图。六道题全部作答后可提交，按选项 ID 判分，显示得分和解析。

查阅[规则测试](../../src/bronze-jue/observation.test.ts)和[浏览器测试](../../tests/e2e/bronze-jue.spec.ts)。
