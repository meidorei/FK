import type { PartId } from './observation'

export const vessel = {
  relic: '商代青铜爵（Jordan Schnitzer Museum of Art 2020:31.1）',
  period: '商代晚期 · 约公元前 1200 年',
  heightCm: 20.3,
  widthCm: 19.7,
  museum: 'Jordan Schnitzer Museum of Art',
  note: '三维扫描模型 · CC BY',
}

export const source = {
  title: '青铜爵 · 部位观察',
  museum: 'Jordan Schnitzer Museum of Art · 商代',
  scale: '通高约 20.3cm，宽约 19.7cm',
  note: '三维模型为博物馆公开扫描数据；器形与纹饰据模型和公开资料整理。',
  url: 'https://sketchfab.com/3d-models/ritual-wine-vessel-jue-2020-31-1',
  license: 'CC BY',
}

export type CastStep = { id: number; name: string; points: string[] }

export const steps: CastStep[] = [
  { id: 1, name: '观察器形', points: ['拖动旋转青铜爵三维模型', '注意流、尾、鋬、柱、足和纹饰的位置'] },
  { id: 2, name: '标注部位', points: ['点击模型上的橙色热点或右侧部位名', '每识别一个部位，会显示该部位的铸造工艺说明'] },
  { id: 3, name: '记录观察', points: ['全部六个部位识别完成后', '在观察与推测栏写下你的发现'] },
]

export const facts = [
  ['器物年代', vessel.period],
  ['形制', '三足 · 前流 · 后尾 · 带鋬'],
  ['工艺', '陶范分铸 · 一范一器'],
  ['体验时长', '约 5 分钟'],
]

export const distinctions = [
  '对象：观察的是真实青铜爵扫描模型，不是教学示意或程序化复原。',
  '依据：看器形各部位的形态与位置，理解每个部位在铸造中的工艺含义。',
  '目标：认识青铜爵的结构，理解范铸法如何一次铸成复杂器形。',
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