// 中国铜镜 · 教学复原数据
export type Zone = { id: number; name: string; side: 'front' | 'back' }

export const vessel = {
  relic: '多乳丁 TLV 纹铜镜（克利夫兰艺术博物馆 1995.298）',
  period: '公元 9 年至 23 年',
  diameterCm: 16,
  museum: '克利夫兰艺术博物馆',
  note: '教学复原 · 非精确测绘',
}

export const zones: Zone[] = [
  { id: 1, name: '镜面', side: 'front' },
  { id: 2, name: '钮', side: 'back' },
  { id: 3, name: '内区纹饰', side: 'back' },
  { id: 4, name: '外区铭文', side: 'back' },
]

export const zoneDesc: Record<number, string> = {
  1: '镜面（正面）：打磨光亮的照容面；古代铜镜需常磨才亮。',
  2: '钮（背面中心）：背面中央的凸起，穿孔可系绳持握。',
  3: '内区纹饰：背面中心区，常见 TLV 纹、乳丁、神兽等。',
  4: '外区铭文：背面外圈，常铸吉语铭文，如“见日之光，天下大明”。',
}

export const source = {
  title: '多乳丁 TLV 纹铜镜',
  museum: '克利夫兰艺术博物馆',
  scale: `直径约 ${vessel.diameterCm}cm`,
  note: '器形与纹饰据公开资料整理；尺度与细节为教学复原，非精确测绘。',
  url: 'https://www.clevelandart.org/art/1995.298',
}