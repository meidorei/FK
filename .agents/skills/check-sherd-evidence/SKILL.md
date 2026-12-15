---
name: check-sherd-evidence
description: 新增、替换或审核《探方》案例证据时，核对原始档案、照片与图版授权、专家配对、测量记录和教学模拟。覆盖六个开放案例和暂停开放的 H690。
---

# 核对案例证据

在仓库根目录用现有 Node.js 24 运行 `node .agents/skills/check-sherd-evidence/scripts/check-case.mjs`。依赖就绪时也可用 `pnpm check:case`，两者调用[同一脚本](scripts/check-case.mjs)，同一输入校验一次即可。脚本核查下列四案的本地记录，并检查铜镜知识卡的六张配图。玉璧、瓷盘和铜镜的馆藏信息与小测内容需另行核对。

按所改资料对照 `public/cases/<case-id>/` 原始摘录、出处和 [场景规格](../../../specs/)，区分自动校验范围与需人工核实的事实。

## 现场记录与教学复原

- **H690**　保留标本编号前导零、两列内外壁照片号、层位、原图 CRC32 及专家表原始行号。核对 [Daxinzhuang-18K](https://doi.org/10.5281/zenodo.21553799) 版本、作者与 CC BY 4.0 署名。未收录配对显示“尚无核验记录”。探点 `spot` 单列，回放只引用提取前保存的坐标。原表更新时核对版本，再用 `tools/import_case.py` 生成摘录并复查。
- **半山彩陶**　核对馆藏 `1992.165.9` 四张照片的 SHA-256、八个教学编号及模拟探点。复原仅使用本案数字断口，观察稿和展台标明建模依据。
- **大嘴子**　按 `sk_0013982.jpg` 核对 F3 米尺、15 处遗物及 5 个柱洞。六罐谷物含稻米，逐罐身份与物种需容器、图号和样品对应。Li Liu 等（2007）表 1 的 F3 籽粒平均 4.5 × 2.4 毫米，`F3:14` 为另一行小穗记录。保留测量对象和单位，照片 15 仅作外形对照。
- **南海Ⅰ号**　分开核对原址调查、后期船板暴露时的钢钎、泥样与瓷器提取记录。方格、露头、样管和托取属教学复原。检查测点、旧档编号、图号、许可和图像校验值。

## 馆藏器物与知识卡

按馆藏号查克利夫兰艺术博物馆的藏品页。确认照片中嵌入的编号与馆方图像相符，区分原图、裁切封面和示意图。保留 [CC0 开放获取说明](https://www.clevelandart.org/open-access)及各案的馆藏链接。与馆方同版本图像比对时，可用 `Get-FileHash -Algorithm SHA256` 校验。图像相同只能证明素材来源。

| 案例 | 对应馆藏原图 | 另需人工核对 |
| --- | --- | --- |
| [良渚玉璧](../../../specs/liangzhu/requirements.md) | [1917.974](https://www.clevelandart.org/art/1917.974) · `bi-front.jpg` | 用玉璧的照片核对器形、孔径及外径。分清正面原照、背面模拟和礼仪用途的推测。 |
| [青花瓷盘](../../../specs/blue-white-vase/requirements.md) | [1954.579](https://www.clevelandart.org/art/1954.579) · `plate-photo.jpg` | 核对产地、年代与盘径。区分凤凰牡丹盘原照、教学样式与学生画稿。保留历史 ID `blue-white-vase`。 |
| [中国铜镜](../../../specs/bronze-mirror/requirements.md) | [1995.298](https://www.clevelandart.org/art/1995.298) · `mirror-back.jpg` | 以藏品页主记录核对起止年、纪元和直径。分开核对本镜铭文和其他铜镜的示例。镜面、锈层与打磨进度均为模拟。 |

逐项对读 [首页文案](../../../src/caseCatalog.ts)、各案 `data.ts`、已有的 `case.json`、`knowledge.json` 和界面。按选项 ID 找到正确答案，核对题干、选项及解析。选项会随机排序。

报告不一致的案例、标本、字段及依据。脚本通过只说明本地数据满足其断言。
