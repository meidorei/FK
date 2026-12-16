import { useEffect, useRef } from 'react'
import { emptyDig } from './digRecord'
import { byId, evidenceFor, portableFind, titleOf } from './landscape'
import { catalog, type Survey } from './record'
import { labLink, siteLink } from './specimens'
import { studies } from './studies'
import { studyLink } from './siteRoutes'

export function EvidenceLog({ survey }: { survey: Survey }) {
  const book = survey.dig ?? emptyDig
  return (
    <section className="archive-evidence">
      <h2>我的原位发现</h2>
      {book.discoveries.length ? (
        <ul>
          {book.discoveries.map((id) => {
            const f = evidenceFor(id),
              l = byId.get(id.split('/')[0])
            if (!f || !l) return null
            return (
              <li key={id}>
                <div>
                  <strong>
                    {titleOf(l)} · {f.title}
                  </strong>
                  {book.observations?.[id] && <span>我的观察　{book.observations[id]}</span>}
                </div>
                <div>
                  <a href={siteLink(id)}>回到原位</a>
                  {portableFind(f.key) && <a href={labLink(id)}>观察文物</a>}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p>
          在遗址全景清理并登记一次发现，这里就会保留它的位置。<a href="#home">去现场 →</a>
        </p>
      )}
    </section>
  )
}
export function PreviousNotes({ survey, focusStudy }: { survey: Survey; focusStudy?: string }) {
  const selected = useRef<HTMLElement>(null)
  useEffect(() => {
    const record = selected.current
    if (!record) return
    const details = record.closest('details')
    if (details) details.open = true
    record.focus()
  }, [focusStudy])
  const prior = studies.filter((s) => survey.studies?.[s.id])
  if (
    !survey.jars.length &&
    !survey.samples.length &&
    !survey.margins.length &&
    !survey.note &&
    !survey.conclusion &&
    !prior.length &&
    !survey.synthesis
  )
    return null
  return (
    <details className="archive-legacy">
      <summary>查看图版练习和既有手记</summary>
      {Boolean(survey.jars.length || survey.margins.length || survey.samples.length) && (
        <>
          <h3>F3 图版记录</h3>
          <p>
            标记过 {survey.margins.length} 段边界，其中 {survey.planMargins?.length ?? 0} 段已对照发掘图。
          </p>
          <ul>
            {survey.jars.map((i) => (
              <li key={i}>
                {catalog.jars[i].label}
                {survey.jarMarks?.[i] ? '（图上 ' + survey.jarMarks[i] + ' 号教学点）' : '（旧版教学布置）'}
              </li>
            ))}
            {survey.samples.map((i) => (
              <li key={'s' + i}>
                {catalog.jars[i].label} · {survey.sampleNotes?.[i] || '谷粒形态练习'}
              </li>
            ))}
          </ul>
        </>
      )}
      {survey.conclusion && (
        <p>当时的判断　{survey.conclusion === 'storage' ? '房内存在储粮活动' : '暂缓判断'}</p>
      )}
      {survey.note && <p>{survey.note}</p>}
      {prior.map((s) => (
        <article key={s.id} ref={s.id === focusStudy ? selected : undefined} tabIndex={-1}>
          <h3>{s.label}</h3>
          <p>{survey.studies?.[s.id]?.note || s.finding}</p>
          <a href={studyLink(s.id)}>回看对照资料</a>
        </article>
      ))}
      {survey.synthesis && (
        <>
          <h3>聚落小结</h3>
          <p>{survey.synthesis.text}</p>
          <small>
            引用　
            {survey.synthesis.citations
              .map((id) => (id === 'f3' ? 'F3 谷物' : studies.find((s) => s.id === id)?.label))
              .join('、')}
          </small>
        </>
      )}
    </details>
  )
}
