// 文字对比度自测（WCAG 2.1 AA）。照片和渐变另在浏览器里检查。
import { readFileSync } from 'node:fs'
const rgb = (s) => { s = s.replace('#', ''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) }
const L = (h) => { const c = rgb(h).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const cr = (a, b) => { const x = L(a), y = L(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05) }

// 跨案通用颜色直接读主题值，避免主题改动后仍在检查旧配色。
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
const root = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? ''
const colors = new Map(Array.from(root.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\s*;/gi), ([, name, hex]) => [name, hex]))
const color = (name) => {
  if (!colors.has(name)) throw Error('未找到主题色 --' + name)
  return colors.get(name)
}
const theme = [
  ['ivory', 'bg'],
  ['muted', 'bg'],
  ['copper', 'surface'],
  ['ivory', 'surface'],
  ['muted', 'surface'],
  ['copper', 'tool-active'],
  ['done-ink', 'done-bg'],
  ['error-ink', 'error-bg'],
  ['done-ink', 'panel'],
  ['error-ink', 'panel'],
  ['ivory', 'panel'],
  ['muted', 'panel'],
  ['copper', 'panel'],
  ['action-ink', 'action'],
  ['action-ink', 'action-hover'],
  ['paper-ink', 'paper'],
  ['paper-link', 'paper'],
  ['paper-ink', 'paper-input'],
  ['paper-placeholder', 'paper-input'],
]

// level: normal ≥4.5, large ≥3
const items = [
  ...theme.map(([fg, bg]) => ({ id: fg + ' / ' + bg, fg: color(fg), bg: color(bg), level: 'normal' })),
  // 保留既有预设配色作为对照。
  { id: 'A1 .lz-facts b', fg: '#3a3526', bg: '#f2ead6', before: '#f2eadb', level: 'normal' },
  { id: 'A2 .lz-shape-done p', fg: '#3a3526', bg: '#f7f2e4', before: '#f2eadb', level: 'normal' },
  { id: 'A3 .lz-paper td', fg: '#3a3526', bg: '#fffdf7', before: '#f2eadb', level: 'normal' },
  { id: 'A4 .lz-dot.active', fg: '#4a2f00', bg: '#e8b45a', before: '#ffffff', level: 'normal' },
  { id: 'A5 .lz-facts small', fg: '#4a4232', bg: '#f2ead6', before: '#8a7c5c', level: 'normal' },
  { id: 'A6 .lz-photo-cap', fg: '#4a4232', bg: '#f4efe2', before: '#8a7c5c', level: 'normal' },
  { id: 'A7 .lz-step.done', fg: '#4d5f2a', bg: '#fbf7ec', before: '#7a8a5a', level: 'normal' },
  { id: 'A8 .lz-craft-step.done', fg: '#4d5f2a', bg: '#eef1df', before: '#6b7a45', level: 'normal' },
  { id: 'A10 .case-reading h2', fg: '#241f14', bg: '#f2ead6', before: '#f2eadb', level: 'normal' },
  { id: 'A10 .case-reading p', fg: '#4a4232', bg: '#f2ead6', before: '#cec6b6', level: 'normal' },
  { id: 'A-89 .lz-text link', fg: '#6b4f1d', bg: '#f2ead6', before: '#8a6320', level: 'normal' },
  // 已达标对照（正常文字）
  { id: 'body text', fg: '#3a3526', bg: '#f2ead6', level: 'normal' },
  { id: '.lz-card p', fg: '#33301f', bg: '#fffdf7', level: 'normal' },
  { id: '.lz-card-theme', fg: '#6b4f1d', bg: '#fffdf7', level: 'normal' },
  { id: '.lz-q-title', fg: '#241f14', bg: '#fffdf7', level: 'normal' },
  { id: '.lz-note', fg: '#4a4232', bg: '#f2ead6', level: 'normal' },
  { id: '.lz-hero-copy h2 (生效)', fg: '#241f14', bg: '#f2ead6', level: 'normal' },
  { id: 'h1 heading', fg: '#241f14', bg: '#f2ead6', level: 'large' },
  { id: '.lz-card body on warm', fg: '#3a3526', bg: '#fffdf7', level: 'normal' },
  { id: '.lz-shape-done text', fg: '#3a3526', bg: '#f7f2e4', level: 'normal' },
  { id: '.lz-photo-cap alt', fg: '#4a4232', bg: '#f4efe2', level: 'normal' },
  { id: '.lz-step.done alt', fg: '#4d5f2a', bg: '#fbf7ec', level: 'normal' },
  { id: '.lz-dot.active alt', fg: '#4a2f00', bg: '#e8b45a', level: 'normal' },
  { id: '.case-reading p alt', fg: '#4a4232', bg: '#f2ead6', level: 'normal' },
]

let pass = 0
let total = 0
let fail = 0
for (const it of items) {
  const min = it.level === 'large' ? 3 : 4.5
  const after = cr(it.fg, it.bg)
  const beforeStr = it.before ? cr(it.before, it.bg).toFixed(2) : '—'
  total++
  const ok = after + 1e-9 >= min
  if (ok) pass++
  else fail++
  console.log(`${ok ? 'AA ' : 'FAIL'} | ${it.id} | 前 ${beforeStr} → 后 ${after.toFixed(2)}:1 | 需≥${min}`)
}
console.log(`\nPASS ${pass}/${total}`)
if (fail > 0) { console.error(`有 ${fail} 处未达 AA`); process.exit(1) }