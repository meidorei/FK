import type { PartId } from './observation'

export const source = {
  title: '青铜爵 · 部位观察',
  museum: 'Jordan Schnitzer Museum of Art · 2020:31.1',
  note: '照片为克利夫兰艺术博物馆藏 1960.78，三维模型为 Jordan Schnitzer Museum of Art 藏 2020:31.1。',
  photoUrl: 'https://www.clevelandart.org/art/1960.78',
  url: 'https://sketchfab.com/3d-models/ritual-wine-vessel-jue-2fcf0bc0ce374fd493f1203a2e70c36a',
  license: 'CC BY 4.0',
}

export type CastStep = { id: number; name: string; points: string[] }

export const steps: CastStep[] = [
  { id: 1, name: '观察器形', points: ['拖动或用方向键旋转青铜爵，滚动滚轮缩放', '点「复位」恢复初始视角，已识别的部位会保留'] },
  { id: 2, name: '标注部位', points: ['点选图中的圆点、标注或列表中的部位名称，查看器形和铸造说明', '点「标注」可以隐藏或显示引线和名称'] },
  { id: 3, name: '记录观察', points: ['找齐流、尾、鋬、柱、三足和纹饰带后，分别写下观察和推测', '点「写入案卷」保存记录和标注顺序'] },
]

export const facts = [
  ['照片中器物的年代', '商代晚期 · 约公元前 1200 年'],
  ['形制', '三足 · 前流 · 后尾 · 带鋬'],
  ['工艺', '陶范铸造'],
  ['体验时长', '约 5 分钟'],
] as const

export const distinctions = [
  '三维模式显示馆藏扫描模型，兼容模式使用另一件青铜爵的馆藏照片。',
  '依据：看器形各部位的形态与位置，理解每个部位在铸造中的工艺含义。',
  '工艺讲解采用教学示意，浇口位置和浇铸顺序属于模拟。',
]

export type PartDetail = {
  id: PartId
  name: string
  shortHint: string
  description: string
  castNote: string
}

export const PART_DETAILS: PartDetail[] = [
  {
    id: 'spout',
    name: '流',
    shortHint: '前部槽形倾注口',
    description: '流是爵前部的槽形倾注口，狭长上扬。流的空腔需要在外范上单独做出，与器身一次铸成。',
    castNote: '流腔在外范中是一段窄长的型腔，铸型合围时必须对准，否则流会歪斜或堵塞。',
  },
  {
    id: 'tail',
    name: '尾',
    shortHint: '后部尖尾',
    description: '尾是爵后部与流相对的尖角，上扬如尾。尾的尖角形状要求范缝避开尖端，以保证铸件完整。',
    castNote: '尾尖是铸型中最薄的部位之一，铜液到达此处时已接近凝固终点，最易缺铸。',
  },
  {
    id: 'handle',
    name: '鋬',
    shortHint: '侧面半环把手',
    description: '鋬是爵侧面的半环形把手。鋬的内空需要一块独立的泥芯（鋬芯），在外范合围时一并放入。',
    castNote: '鋬芯是合范中最难定位的部件：芯偏了，鋬就厚薄不均；芯掉了，鋬就成了实心。',
  },
  {
    id: 'pillars',
    name: '柱',
    shortHint: '口沿上两枚伞状柱',
    description: '柱是口沿上立的两枚伞状小柱，可能是放置滤网的支架。柱细而高，铸型中柱腔最窄。',
    castNote: '柱腔细长，浇铸时铜液流经此处阻力最大，是最容易缺铸的部位。',
  },
  {
    id: 'legs',
    name: '三足',
    shortHint: '三条外撇尖足',
    description: '三足外撇，支撑爵身。倒置浇铸时，足端朝上，正是浇口的位置。',
    castNote: '铜液从足端浇口注入，经器身充满铸型，最后到达流和柱。足端浇口是倒置浇铸的关键。',
  },
  {
    id: 'decor',
    name: '纹饰带',
    shortHint: '器身中部兽面纹',
    description: '纹饰带是器身中部的兽面纹或云雷纹，是爵最醒目的装饰。',
    castNote: '纹饰直接刻在外范内壁上，铸出的纹饰与范上的刻纹互为镜像——范上凸起，铸出凹陷。',
  },
]
