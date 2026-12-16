import { useEffect, useRef } from 'react'
import { Icon } from '../icons'
import { depthOf, revealed, type DigBook } from './digRecord'
import { evidenceFor } from './landscape'
import { labLink, siteLink } from './specimens'
import { studyLink } from './siteRoutes'

const grainFindId = 'F3/grain'
export const firstSurveyKey = 'tanfang-dazuizi-first-survey'
type View = 'overview' | 'field' | 'lab' | 'archive' | 'other'
const stops = {
  field: { href: siteLink(grainFindId), action: '去 F3 看破罐里留下了什么' },
  lab: { href: labLink(grainFindId), action: '去文物台观察谷粒' },
  archive: { href: '#archive/F3/write', action: '去案卷写 F3 的判断' },
}

export function FirstSurveyGuide({ book, active, onActive, view }: {
  book: DigBook
  active: boolean
  onActive: (enabled: boolean) => void
  view: View
}) {
  const filed = book.discoveries.includes(grainFindId)
  const observed = filed && !!book.observations?.[grainFindId]?.trim()
  const judgment = book.hypotheses.F3
  const finished = observed && judgment?.citations.includes(grainFindId) && !!judgment.text.trim()
  const completion = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (active && finished) completion.current?.focus()
  }, [active, finished])
  const target = !filed ? 'field' : !observed ? 'lab' : 'archive'
  const { href, action } = stops[target]
  if (!active && view === 'field' && !finished) {
    return (
      <a className="dz-route-invite" href={href} onClick={() => onActive(true)}>
        <Icon name="compass" size={16} />
        {target === 'field' ? '跟着破罐做一次调查' : '继续首次调查 · ' + action}
        <Icon name="arrow" size={15} />
      </a>
    )
  }
  if (!active && (view !== 'overview' || finished)) return null

  let instruction = ''
  if (active && !finished) {
    if (!filed) {
      const exposed = revealed(depthOf(book.soil.F3), evidenceFor(grainFindId)!)
      instruction = exposed
        ? 'F3 的破罐已出露。在「陶片断面」点「登记原位发现」，记下它在哪里。'
        : '在 F3 选「陶片断面」，沿圈里的痕迹轻刷，也可以点「沿线索清理一笔」。'
    } else if (!observed) {
      instruction = '破罐原位已登记。点「放大谷粒」，再点「写下谷粒观察」，记录看到的形状或颜色并保存。'
    } else {
      instruction = '谷粒观察已保存。在「我的用途推测」选择 F3，勾选「破罐与炭化谷物」，写下自己的判断并保存。'
    }
  }
  return (
    <aside className="dz-first-route" aria-label="首次调查路线">
      <div>
        <small>{active ? '首次调查 · F3' : '可选的首次调查'}</small>
        {finished ? (
          <h2 tabIndex={-1} ref={completion}>这次调查已入卷</h2>
        ) : (
          <p aria-live={active ? 'polite' : undefined}>
            {active ? instruction : '从破罐追到谷粒，写下对 F3 的判断就能入卷。也可以自由选房。'}
          </p>
        )}
      </div>
      <div className="dz-route-actions">
        {finished ? (
          <>
            <a href="#archive/F3/entry" onClick={() => onActive(false)}>查看本次案卷 <Icon name="book" size={15} /></a>
            <a href={studyLink('fishing')} onClick={() => onActive(false)}>专题 · 鱼骨罐能归到 F11 吗？</a>
            <a href="#home" onClick={() => onActive(false)}>继续探索 <Icon name="arrow" size={15} /></a>
          </>
        ) : (
          <>
            {(!active || view !== target) && (
              <a href={href} onClick={() => onActive(true)}>{action} <Icon name="arrow" size={15} /></a>
            )}
            {active && <button onClick={() => onActive(false)}>退出路线</button>}
          </>
        )}
      </div>
    </aside>
  )
}
