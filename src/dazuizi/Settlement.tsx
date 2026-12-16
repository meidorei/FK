import { useRef, useState } from 'react'
import { Button } from '../ui'
import { Icon } from '../icons'
import { canCite, type CitationId, type Observation, type Survey } from './record'
import { studies, studyIssue, type Study, type StudyEntry } from './studies'
import { StudyPlate } from './StudyPlate'
import { studyLink, studyLocation } from './siteRoutes'
import './settlement.css'

type Save = (action: Observation) => Promise<Survey | undefined>

function StudyForm({ study, entry, save, openSummary, summaryLabel }: {
  study: Study
  entry?: StudyEntry
  save: Save
  openSummary: () => void
  summaryLabel?: string
}) {
  const [draft, setDraft] = useState<string[]>()
  const [draftNote, setDraftNote] = useState<string>()
  const [message, setMessage] = useState('')
  const answers = draft ?? entry?.answers ?? study.prompts.map(() => '')
  const note = draftNote ?? entry?.note ?? ''
  function fill(index: number, value: string) {
    setDraft(answers.map((old, i) => i === index ? value : old))
    setMessage('')
  }
  async function file() {
    const issue = studyIssue(study, answers)
    if (issue) { setMessage(issue); return }
    const saved = await save({ kind: 'file-study', id: study.id, answers, note })
    if (saved?.studies?.[study.id]) {
      setDraft(undefined)
      setDraftNote(undefined)
      setMessage('已收入聚落案卷。')
    }
  }
  return (
    <section className="dz-study-form" aria-labelledby="dz-study-form-title">
      <h2 id="dz-study-form-title">我的调查记录</h2>
      <form onSubmit={(e) => { e.preventDefault(); void file() }}>
        {study.prompts.map((p, i) => (
          <label key={p.label} className="dz-select">{p.label}
            {p.options ? (
              <select value={answers[i]} onChange={(e) => fill(i, e.target.value)}>
                <option value="">选择记录</option>
                {p.options.map((option) => <option key={option}>{option}</option>)}
              </select>
            ) : <input type="number" min="0" step="1" value={answers[i]} onChange={(e) => fill(i, e.target.value)} />}
          </label>
        ))}
        <label className="dz-select">调查手记（选填）
          <textarea maxLength={240} placeholder="记下哪条材料改变了你的判断，或者还有什么待查。"
            value={note} onChange={(e) => { setDraftNote(e.target.value); setMessage('') }} />
        </label>
        <div className="dz-file-actions">
          <Button type="submit" icon="save">{entry ? '更新记录' : '收入案卷'}</Button>
          <a href={entry ? '#archive/study/' + study.id : '#archive'}>查看案卷 <Icon name="chevron" size={14} /></a>
        </div>
        <p role="status" className="dz-feedback">{message || (entry ? '这项调查已有记录。' : '')}</p>
        {entry && (summaryLabel ? (
          <button type="button" className="dz-text" onClick={openSummary}>{summaryLabel} →</button>
        ) : <p>再完成一项专题，就能引用两项记录写聚落小结。</p>)}
      </form>
    </section>
  )
}

export function Settlement({ study, survey, save }: { study: Study; survey: Survey; save: Save }) {
  const history = useRef<HTMLDetailsElement>(null)
  const ready = studies.filter((s) => canCite(survey, s.id)).length + Number(canCite(survey, 'f3')) >= 2
  const summaryLabel = survey.synthesis ? '修订聚落小结' : '写聚落小结'
  function openSummary() {
    const details = history.current
    if (!details) return
    details.open = true
    details.querySelector<HTMLElement>('.dz-synthesis h3')?.focus()
  }
  return (
    <>
      <div className="dz-heading">
        <div><div className="eyebrow">遗址全景　/　{study.context}　/　发掘资料</div><h1>{study.question}</h1></div>
        <a className="dz-text" href={study.id==='region'?'#home':'#settlement/'+studyLocation[study.id]}>返回现场 <Icon name="arrow" size={16} /></a>
      </div>
      <nav className="dz-study-nav" aria-label="聚落调查主题">
        {studies.map((item) => (
          <a key={item.id} href={studyLink(item.id)} aria-current={study.id === item.id ? 'page' : undefined}>
            {item.label}{survey.studies?.[item.id] && <span aria-label="已归档">✓</span>}
          </a>
        ))}
      </nav>
      <div className="dz-study-work" key={study.id}>
        <StudyPlate study={study} />
        <StudyForm
          study={study} entry={survey.studies?.[study.id]} save={save}
          openSummary={openSummary} summaryLabel={ready ? summaryLabel : undefined}
        />
      </div>
      {(survey.studies || survey.synthesis) && (
        <details className="site-study-history" ref={history}>
          <summary>{ready ? '专题手记与聚落小结' : '查看专题手记'}</summary>
          <SettlementArchive survey={survey} save={save} />
        </details>
      )}
    </>
  )
}

export function SettlementArchive({ survey, save }: { survey: Survey; save: Save }) {
  const filed = studies.filter((s) => survey.studies?.[s.id])
  const choices = canCite(survey, 'f3') ? [{ id: 'f3' as const, label: 'F3 房址与谷物' }, ...filed] : filed
  const [draftRefs, setDraftRefs] = useState<CitationId[]>()
  const [draftText, setDraftText] = useState<string>()
  const [message, setMessage] = useState('')
  const refs = draftRefs ?? survey.synthesis?.citations ?? []
  const text = draftText ?? survey.synthesis?.text ?? ''
  async function sign() {
    const saved = await save({ kind: 'synthesize', citations: refs, text })
    if (saved?.synthesis) {
      setDraftRefs(undefined)
      setDraftText(undefined)
      setMessage('聚落小结与引用的记录已保存。')
    }
  }
  return (
    <section className="dz-settlement-report" aria-labelledby="dz-report-title">
      <div className="dz-report-header">
        <h2 id="dz-report-title">聚落调查手记</h2><span>{filed.length} / {studies.length} 项已归档</span>
      </div>
      {!filed.length ? <p>到 F34 与 F35 核对房址先后，或者先查渔获、石墙和邻址。每项都可以单独归档。</p> :
        <div className="dz-filed-studies">
          {filed.map((study) => (
            <article key={study.id}>
              <h3><a href={studyLink(study.id)}>{study.label} <Icon name="chevron" size={14} /></a></h3>
              <p>{study.finding}</p>
              {survey.studies?.[study.id]?.note && <blockquote>{survey.studies[study.id]!.note}</blockquote>}
            </article>
          ))}
        </div>
      }
      <a className="dz-text" href="#home">返回遗址全景 <Icon name="arrow" size={15} /></a>
      {choices.length >= 2 && (
        <form className="dz-synthesis" onSubmit={(e) => { e.preventDefault(); void sign() }}>
          <h3 tabIndex={-1}>聚落小结</h3>
          <p>选择至少两项记录。把它们放在一起，你能讲出这座聚落怎样的生活？</p>
          <fieldset>
            <legend>引用调查记录</legend>
            {choices.map((study) => <label key={study.id}>
              <input type="checkbox" checked={refs.includes(study.id)} onChange={(e) => {
                setDraftRefs(e.target.checked ? [...refs, study.id] : refs.filter((id) => id !== study.id))
                setMessage('')
              }} />{study.label}
            </label>)}
          </fieldset>
          <label className="dz-select">我的聚落小结
            <textarea maxLength={600} value={text} onChange={(e) => { setDraftText(e.target.value); setMessage('') }} />
          </label>
          <Button type="submit" icon="save" disabled={refs.length < 2 || !text.trim()}>保存聚落小结</Button>
          {message && <p role="status" className="dz-feedback">{message}</p>}
        </form>
      )}
    </section>
  )
}
