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
    summary: '黄河上游的新石器时代陶工把旋纹画上鼓起的壶腹。沿着这些曲线，观察一件双耳彩陶壶的形状。',
    cover: './cases/majiayao/cover.webp', alt: '带双环耳的半山彩陶壶，连续黑彩绕过器腹',
    caption: '大都会艺术博物馆藏 · 1992.165.9',
  },
  dazuizi: {
    site: '大连大嘴子', title: '大嘴子聚落调查', headline: '大嘴子聚落', context: '青铜时代 · 大连湾',
    question: '这片海边台地上，人们曾在不同房屋里做过什么？',
    summary: '从鸟瞰选择地点，沿石块、陶片和土色清理 39 座房址与周边遗迹，用自己的发现解释这片海边聚落。',
    cover: './cases/dazuizi/cover.webp', alt: '大嘴子两个发掘区的房址、坑迹和石墙分布图',
    caption: '据《大嘴子》1987 年发掘分布图转绘',
  },
  nanhai: {
    site: '广东阳江', title: '南海Ⅰ号沉船调查', headline: '南海Ⅰ号沉船', context: '南宋商船 · 广东海上丝绸之路博物馆',
    question: '一片瓷片离开海床后，怎样找回它出土的位置？',
    summary: '沿导向绳下潜，在左舷找钢钎、给瓷沿定位。取一管有出处的海泥，再把记过位置的散落瓷片送入回收篮。',
    cover: './cases/nanhai/cover.webp', alt: '南海Ⅰ号馆内发掘俯视照片，木隔板间仍有成组船货',
    caption: '船体俯视 · Wang 等，图 2（裁切）· CC BY 4.0',
  },
  liangzhu: {
    site: '浙江余杭', title: '良渚玉璧三维观察', headline: '良渚玉璧', context: '新石器时代 · 良渚文化 · 世界遗产',
    question: '外圆内孔之间，玉璧为何是礼天之器？',
    summary: '按选料到打磨的工序亲手“磨”出一件玉璧，再转动三维玉璧，看好肉、中孔与厚缘，把观察与推测分开记录。',
    cover: './cases/liangzhu/cover.jpg', alt: '良渚文化玉璧实物：圆盘状、中有穿孔',
    caption: '玉璧 · 克利夫兰艺术博物馆藏 1917.974 · CC0',
  },
'blue-white-vase': {
    site: '江西景德镇', title: '青花瓷盘', headline: '青花瓷盘', context: '明晚期 · 釉下钴蓝',
    question: '钴料如何在盘面分层绘出青花？',
    summary: '在盘面画布上亲手画青花、调分水，入窑后查看你绘制的三维瓷盘，把观察与推测分开记录。',
    cover: './cases/blue-white-vase/cover.jpg', alt: '青花凤凰牡丹盘实物：白地青花',
    caption: '青花凤凰牡丹盘 · 克利夫兰艺术博物馆藏 1954.579 · CC0',
  },
  'bronze-mirror': {
    site: '汉 · 中原', title: '中国铜镜', headline: '中国铜镜', context: '公元 9 年至 23 年 · 多乳丁 TLV 纹',
    question: '铜镜两面各有什么讲究？',
    summary: '拖拽打磨把铜镜擦亮，再翻到正面看镜面、背面看钮与 TLV 纹、铭文，把观察与推测分开记录。',
    cover: './cases/bronze-mirror/cover.jpg', alt: '中国铜镜实物：圆盘，背面有纹饰',
    caption: '多乳丁 TLV 纹铜镜 · 克利夫兰艺术博物馆藏 1995.298 · CC0',
  },
}
export type CaseId = keyof typeof caseCards
export const OpenCases = createContext<readonly CaseId[]>([])
export const caseLabels = ['第一探方', '第二探方', '第三探方', '第四探方', '第五探方', '第六探方', '第七探方']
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
