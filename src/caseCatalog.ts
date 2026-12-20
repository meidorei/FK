import { createContext, useContext } from 'react'

export const caseCards = {
  h690: {
    site: '大辛庄', title: 'H690 灰坑调查', headline: '大辛庄灰坑', context: '大辛庄遗址 · H690',
    question: '不同层位出土的陶片，怎样证明它们曾经相连？',
    summary: '济南大辛庄的一座灰坑里出土了上万块陶片。有些碎片埋在不同土层，断口却能严丝合缝地接起来。',
    cover: './cases/h690/photos/JD_00151.jpg', alt: 'H690 出土腹片 JD00076 的外壁原照',
    caption: 'Daxinzhuang-18K · JD00076 外壁',
  },
  majiayao: {
    site: '马家窑', title: '半山彩陶壶复原', headline: '半山彩陶壶', context: '马家窑文化 · 半山类型',
    question: '怎样凭断口和黑彩，把八块陶片拼回一把壶？',
    summary: '拼回黄河上游的新石器时代陶工做的壶',
    cover: './cases/majiayao/cover.webp', alt: '带双环耳的半山彩陶壶，连续黑彩绕过器腹',
    caption: '大都会艺术博物馆藏 · 1992.165.9',
  },
  dazuizi: {
    introTarget: '#home',
    site: '大连大嘴子', title: '大嘴子聚落调查', headline: '大嘴子聚落', context: '青铜时代 · 大连湾',
    question: '这片海边台地上，人们曾在不同房屋里做过什么？',
    summary: '从 39 座房址寻找聚落生活的证据',
    cover: './cases/dazuizi/cover.webp', alt: '大嘴子两个发掘区的房址、坑迹和石墙分布图',
    caption: '据《大嘴子》1987 年发掘分布图转绘',
  },
  nanhai: {
    introTarget: '#dive', visit: '进入海底调查',
    site: '广东阳江', title: '南海Ⅰ号沉船调查', headline: '南海Ⅰ号沉船', context: '南宋商船 · 广东海上丝绸之路博物馆',
    question: '一片瓷片离开海床后，怎样找回它出土的位置？',
    summary: '下潜测绘，取样并托起瓷片',
    cover: './cases/nanhai/cover.webp', alt: '南海Ⅰ号馆内发掘俯视照片，木隔板间仍有成组船货',
    caption: '船体俯视 · Wang 等，图 2（裁切）· CC BY 4.0',
  },
  liangzhu: {
    site: '浙江余杭', title: '良渚玉璧三维观察', headline: '良渚玉璧', context: '新石器时代 · 良渚文化 · 世界遗产',
    question: '外圆内孔之间，玉璧为何是礼天之器？',
    summary: '磨制玉璧，转动观察器形',
    cover: './cases/liangzhu/cover.jpg', alt: '良渚文化玉璧实物：圆盘状、中有穿孔',
    caption: '玉璧 · 克利夫兰艺术博物馆藏 1917.974 · CC0',
  },
  'blue-white-vase': {
    site: '江西景德镇', title: '青花瓷盘', headline: '青花瓷盘', context: '明晚期 · 釉下钴蓝',
    question: '钴料如何在盘面分层绘出青花？',
    summary: '绘制纹样，在三维瓷盘上看成品',
    cover: './cases/blue-white-vase/cover.jpg', alt: '青花凤凰牡丹盘实物：白地青花',
    caption: '青花凤凰牡丹盘 · 克利夫兰艺术博物馆藏 1954.579 · CC0',
  },
  'bronze-mirror': {
    site: '汉 · 中原', title: '中国铜镜', headline: '中国铜镜', context: '公元 9 年至 23 年 · 多乳丁 TLV 纹',
    question: '铜镜两面各有什么讲究？',
    summary: '打磨镜面，翻看背面纹饰',
    cover: './cases/bronze-mirror/cover.jpg', alt: '中国铜镜实物：圆盘，背面有纹饰',
    caption: '多乳丁 TLV 纹铜镜 · 克利夫兰艺术博物馆藏 1995.298 · CC0',
  },
  bianzhong: {
    introTarget: '#home', visit: '开始听辨',
    site: '湖北随州', title: '曾侯乙编钟听辨', headline: '一钟双音', context: '战国早期 · 曾侯乙墓',
    question: '敲击同一口钟的不同位置，会听到几个音？',
    summary: '敲响三口钟，听辨并复奏四个音',
    cover: './cases/bianzhong/cover.webp', alt: '青铜编钟的枚与鼓部纹饰',
    caption: '曾侯乙编钟 · 教学绘制与合成音',
  },
  dunhuang: {
    introTarget: '#home', visit: '开始复原',
    site: '甘肃敦煌', title: '敦煌藻井复原', headline: '莲花藻井', context: '莫高窟 · 窟顶纹样',
    question: '怎样沿着断开的花瓣，找回井心的秩序？',
    summary: '转动三圈莲瓣，接续断开的纹样',
    cover: './cases/dunhuang/cover.webp', alt: '石青与朱红相间的八瓣莲花藻井示意图',
    caption: '莫高窟莲花纹样 · 教学重绘',
  },
  juyan: {
    introTarget: '#home', visit: '开始编联',
    site: '额济纳河流域', title: '居延汉简编联', headline: '居延汉简', context: '汉代 · 边塞仓储文书',
    question: '五枚散简，能否拼出一整月的粮仓收支？',
    summary: '编排五枚散简，推算仓粟结余',
    cover: './cases/juyan/cover.webp', alt: '墨书仓粟账目的五枚木简',
    caption: '居延简牍 · 自拟账文与教学木简',
  },
  'bronze-jue': {
    site: '商代酒器', title: '青铜爵部位观察', headline: '青铜爵', context: '商代 · 青铜礼器',
    question: '从流到尾，青铜爵的六个部位各在哪里？',
    summary: '转动青铜爵，标注六个部位',
    cover: './cases/bronze-jue/cover.jpg', alt: '青铜爵正面的纹饰、口沿双柱与一侧的鋬',
    caption: '青铜爵 · 克利夫兰艺术博物馆藏 1960.78 · CC0',
  },
}
export type CaseId = keyof typeof caseCards
export type ArtifactId = 'liangzhu' | 'blue-white-vase' | 'bronze-mirror' | 'bronze-jue'
export const OpenCases = createContext<readonly CaseId[]>([])
export const caseLabels = Array.from('一二三四五六七八九十', (n) => '第' + n + '探方')
export function useCaseLabel(id: CaseId) {
  return caseLabels[useContext(OpenCases).indexOf(id)]
}

export async function loadOpenCases(): Promise<CaseId[]> {
  const response = await fetch('./cases/index.json', { cache: 'no-cache' })
  if (!response.ok) throw Error('探方目录读取失败。')
  const list: unknown = await response.json()
  if (!Array.isArray(list)) throw Error('探方目录格式有误。')
  return [...new Set(list.filter((id): id is CaseId => typeof id === 'string' && Object.hasOwn(caseCards, id)))]
}
