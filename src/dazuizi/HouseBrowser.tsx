import { Icon } from '../icons'
import { byId, loci, portableFind, titleOf, type Area, type Locus } from './landscape'
import type { DigBook } from './digRecord'

const topics = [
  '全部房址',
  '出入口与铺石',
  '柱洞分布',
  '石砌房壁',
  '叠压与打破',
  '房内器物',
  '坑迹与石墙',
] as const
export type HouseTopic = (typeof topics)[number]
export function matchesTopic(l: Locus, topic: HouseTopic) {
  const has = (...keys: string[]) => l.features.some((f) => keys.includes(f.key))
  if (topic === '坑迹与石墙') return !l.id.startsWith('F')
  if (!l.id.startsWith('F')) return false
  switch (topic) {
    case '出入口与铺石':
      return has('threshold', 'paving')
    case '柱洞分布':
      return has('posts', 'postRing')
    case '石砌房壁':
      return has('stonework', 'clayFloor') && (l.shape.startsWith('stone') || l.id === 'F29')
    case '叠压与打破':
      return (
        !!l.under ||
        has('cutEdge') ||
        loci.some(
          (other) =>
            other.under === l.id ||
            (other.neighbor === l.id && other.features.some((f) => f.key === 'cutEdge')),
        )
      )
    case '房内器物':
      return l.features.some((f) => portableFind(f.key))
    default:
      return true
  }
}
export function HouseBrowser({
  area,
  book,
  topic,
  setTopic,
  highlight,
  onHighlight,
  pick,
}: {
  area: Area
  book: DigBook
  topic: HouseTopic
  setTopic: (value: HouseTopic) => void
  highlight?: string
  onHighlight: (id?: string) => void
  pick: (l: Locus) => void
}) {
  const sites = loci.filter((l) => l.area === area)
  const rooms = sites.filter((l) => l.id.startsWith('F'))
  const selected = sites.filter((l) => matchesTopic(l, topic))
  const preview = highlight ? byId.get(highlight) : undefined
  return (
    <div className="house-browser">
      <div className="site-side-kicker">
        <Icon name="compass" size={18} />
        {area === 1 ? 'Ⅰ 区' : 'Ⅱ 区'} · 1987 年发掘
      </div>
      <h2>{rooms.length} 座房址</h2>
      <p>
        {area === 1
          ? '点房号或图上的房基就能开挖。虚线房号位于较早的地层。'
          : '点房号就能调查。靠近发掘边界时，留意哪些房缘只保留了一段。'}
      </p>
      <label className="house-filter">
        <span>按线索找地点</span>
        <select
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value as HouseTopic)
            onHighlight()
          }}
        >
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}（{sites.filter((l) => matchesTopic(l, t)).length}）
            </option>
          ))}
        </select>
      </label>
      <div className="house-grid" role="group" aria-label="可调查的地点" onMouseLeave={() => onHighlight()}>
        {selected.map((l) => (
          <button
            key={l.id}
            className={[l.under && 'buried', l.id === highlight && 'highlight', book.soil[l.id] && 'worked']
              .filter(Boolean)
              .join(' ')}
            aria-label={'调查 ' + titleOf(l) + ' · ' + l.lead}
            title={l.lead}
            onMouseEnter={() => onHighlight(l.id)}
            onFocus={() => onHighlight(l.id)}
            onBlur={() => onHighlight()}
            onClick={() => pick(l)}
          >
            {titleOf(l)}
          </button>
        ))}
        {!selected.length && <p>这张图幅没有收录这类线索，可以换到另一发掘区。</p>}
      </div>
      {preview && preview.area === area ? (
        <div className="house-preview">
          <b>{titleOf(preview)}</b> {preview.lead}
          {preview.under && <small>先清理上层 {preview.under}</small>}
        </div>
      ) : (
        <div className="house-preview">
          <Icon name="layers" size={14} />
          {area === 1 ? '主图 36 座，东南部有三层房址相叠。' : '局部图 3 座，F38 和 F39 仅存部分轮廓。'}
        </div>
      )}
    </div>
  )
}
