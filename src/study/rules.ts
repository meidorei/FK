export type StudyId = 'bianzhong' | 'dunhuang' | 'juyan'
export const bells = ['甲', '乙', '丙']
export const frequencies = [261.63, 329.63, 293.66, 349.23, 392, 493.88]
export const melody = [0, 2, 1, 4]
export const noteName = (index: number) => bells[Math.floor(index / 2)] + (index % 2 ? '侧' : '正')
export const layers = ['外圈', '中圈', '内圈']
export const slips = [
  ['丙', '月初倉有粟卅石', '月初，仓内存有粟三十石。'],
  ['戊', '二日入粟十石', '二日，收进粟十石。'],
  ['甲', '五日出粟六石', '五日，发出粟六石。'],
  ['丁', '九日又出粟四石', '九日，又发出粟四石。'],
  ['乙', '月終餘粟□石', '月末，剩余数量的字迹缺失。'],
]
export const blank = () => ({
  heard: [] as number[], recent: [] as number[], matched: 0,
  turns: [3, -2, 2], order: [2, 0, 4, 1, 3], bound: false, balance: 0,
  entries: [] as { time: number; evidence: string; observation: string; inference: string }[],
})
export type RecordBook = ReturnType<typeof blank>
export type Change = (old: RecordBook) => RecordBook
export function strike(book: RecordBook, note: number) {
  const heard = book.heard.includes(note) ? book.heard : [...book.heard, note]
  const hit = book.heard.length === frequencies.length && melody[book.matched] === note
  return { ...book, heard, recent: book.recent.slice(-11).concat(note), matched: book.matched + Number(hit) }
}
export function rotate(book: RecordBook, layer: number, steps: number) {
  return { ...book, turns: book.turns.map((turn, i) => i === layer ? turn + steps : turn) }
}
export function swap(book: RecordBook, from: number, to: number) {
  if (book.bound || from === to) return book
  const order = [...book.order]
  ;[order[from], order[to]] = [order[to], order[from]]
  return { ...book, order }
}
export const inOrder = (book: RecordBook) => book.order.every((v, i) => i === v)
export const aligned = (turn: number) => turn % 8 === 0
export function complete(id: StudyId, b: RecordBook) {
  switch (id) {
    case 'bianzhong': return b.heard.length === 6 && b.matched === melody.length
    case 'dunhuang': return b.turns.every(aligned)
    case 'juyan': return b.bound && inOrder(b) && b.balance === 30
  }
}
export function evidence(id: StudyId, book: RecordBook) {
  if (id === 'bianzhong') return bells.map((n, i) =>
    n + '钟 ' + frequencies.slice(i * 2, i * 2 + 2).join(' / ') + ' Hz').join('　') + '。复奏顺序为' + melody.map(noteName).join('、') + '。'
  if (id === 'dunhuang') return '外圈、中圈、内圈的花瓣接缝已对齐。每圈重复八次，每个单元占 45°。'
  return '从右至左依次为' + book.order.map(i => slips[i][0]).join('、') + '。仓粟结余为 30 + 10 − 6 − 4 = 30 石。'
}
export function addRecord(id: StudyId, book: RecordBook, observation: string, inference: string, time: number) {
  if (!complete(id, book) || !observation.trim() || !inference.trim()) return book
  const entry = { observation: observation.trim(), inference: inference.trim(), time, evidence: evidence(id, book) }
  return { ...book, entries: [entry, ...book.entries] }
}
export type ActivityProps = { book: RecordBook; change: (action: Change) => void; pending: boolean }
