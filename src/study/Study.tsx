import { useEffect, useRef, useState } from 'react'
import { CaseLayout } from '../CaseLayout'
import { caseCards, useCaseLabel } from '../caseCatalog'
import { createNotebook } from '../notebook'
import { Modal } from '../ui'
import { Icon } from '../icons'
import { addRecord, blank, complete, evidence, type Change, type StudyId } from './rules'
import { Bells } from './Bells'
import { Lotus } from './Lotus'
import { Slips } from './Slips'
import { StudyOverview } from './StudyOverview'
import './study.css'

const activities = { bianzhong: Bells, dunhuang: Lotus, juyan: Slips }
export type Details = {
  id: StudyId; subject: string; guide: string[]; question: string; example: string
  background: string; source: string; url: string; note: string
}

async function loadDetails(id: StudyId, signal: AbortSignal): Promise<Details> {
  const response = await fetch('./cases/' + id + '/case.json', { signal })
  if (!response.ok) throw Error('案例资料未载入')
  const data = await response.json()
  const fields = ['subject', 'question', 'example', 'background', 'source', 'url', 'note']
  if (data?.id !== id || !fields.every(key => typeof data[key] === 'string' && data[key].trim()) ||
      !Array.isArray(data.guide) || !data.guide.length || !data.guide.every((line: unknown) => typeof line === 'string')) {
    throw Error('案例资料格式有误')
  }
  return data
}

function studyPage(): 'intro' | 'home' | 'archive' {
  return location.hash === '#intro' ? 'intro' : location.hash === '#archive' ? 'archive' : 'home'
}

function Study({ id }: { id: StudyId }) {
  const [details, setDetails] = useState<Details>()
  const [error, setError] = useState(false)
  const [book, setBook] = useState(blank)
  const [stored, setStored] = useState(true)
  const [pending, setPending] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<'manual' | 'credit' | 'reset' | 'note' | null>(null)
  const [observation, setObservation] = useState('')
  const [inference, setInference] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [page, setPage] = useState(studyPage)
  const archive = page === 'archive'
  const [edit] = useState(() => createNotebook('tanfang-' + id + '-v1', blank))
  const queue = useRef(Promise.resolve())
  const label = useCaseLabel(id), card = caseCards[id], Activity = activities[id]
  useEffect(() => {
    const nav = () => {
      setPage(studyPage())
      setModal(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', nav)
    const controller = new AbortController()
    loadDetails(id, controller.signal).then(setDetails).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    edit(b => b).then(setBook).catch(() => setStored(false)).finally(() => setLoading(false))
    return () => { controller.abort(); window.removeEventListener('hashchange', nav) }
  }, [edit, id])

  // Keep drag previews and audio local. Only report progress once the browser
  // has committed it, so refreshing as soon as a step turns green is safe.
  function change(action: Change) {
    setPending(n => n + 1)
    queue.current = queue.current.then(async () => {
      try { setBook(await edit(action)) }
      catch {
        setStored(false)
        setBook(action)
      }
      finally { setPending(n => n - 1) }
    })
  }
  if (error) return <main className="wrap loading" role="alert">案例资料未载入。<button className="btn secondary" onClick={() => location.reload()}>重试</button></main>
  if (loading || !details) return <main className="wrap loading">正在打开案卷…</main>
  const done = complete(id, book)
  async function record() {
    if (saving || !done || !observation.trim() || !inference.trim()) return
    setSaving(true)
    setSaveError('')
    const now = Date.now()
    // Only show a saved entry after the storage transaction commits. A reload of
    // the archive must never race the last write, even after rapid keystrokes.
    await queue.current
    try {
      const result = await edit(b => addRecord(id, b, observation, inference, now))
      setBook(result)
      if (result.entries[0]?.time !== now) {
        setSaveError('进度已变化。请返回操作台核对完成状态，再次打开记录框。')
        return
      }
      setStored(true)
    } catch {
      setStored(false)
      setSaveError('浏览器未能保存案卷。请先复制文字，检查站点存储权限或剩余空间后重试。')
      return
    } finally {
      setSaving(false)
    }
    setObservation('')
    setInference('')
    setModal(null)
    location.hash = 'archive'
  }
  return <CaseLayout id={id} page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
    {page === 'intro' ? <StudyOverview details={details} /> : <main className={'wrap study ' + id}>
      <header className="work-heading study-head">
        <div>
          <span className="work-context">{label}　/　{card.context}</span>
          <h1>{card.title}</h1>
        </div>
        <div className="work-links study-links">
          {!archive && <button onClick={() => setModal('reset')}><Icon name="rotate" size={17}/>重新练习</button>}
          {archive ? <a href="#home">返回操作台 <Icon name="arrow" size={17}/></a> :
            <a href="#archive"><Icon name="book" size={17}/>我的案卷 · {book.entries.length}</a>}
        </div>
      </header>
      {!stored && <p role="alert">本机存档不可用。请在离开页面前复制文字，最新进度可能无法恢复。</p>}
      {archive ? <section className="study-paper">
        <div className="step-line">调查案卷　/　{card.headline}<button onClick={() => window.print()}><Icon name="print"/>打印案卷</button></div>
        <h2>{details.question}</h2>
        {book.entries.length === 0 && <p>还没有入卷记录。<a href="#home">回到操作台</a>完成练习，分别写下观察与推测。</p>}
        {book.entries.map(entry => <article key={entry.time}>
          <time>{new Date(entry.time).toLocaleString('zh-CN')}</time>
          <h3>操作记录</h3><p>{entry.evidence}</p>
          <h3>我的观察</h3><p>{entry.observation}</p>
          <h3>我的推测</h3><p>{entry.inference}</p>
        </article>)}
        <small>{details.note}</small>
      </section> : <>
        <div className="study-grid" aria-busy={pending > 0}><Activity key={attempt} book={book} change={change} pending={pending > 0}/></div>
        <div className={'study-result' + (done ? ' finished' : '')}>
          <Icon name={done ? 'check' : 'target'} size={23}/>
          <div><strong>{done ? '练习已完成' : details.subject}</strong>
            <p>{done ? details.question : card.question}</p>
          </div>
          <button className="study-action" disabled={!done || pending > 0} onClick={() => { setSaveError(''); setModal('note') }}><Icon name="file"/>写入案卷</button>
        </div>
        <section className="study-basis"><h2>考古背景</h2><p>{details.background}</p><p>教学说明　{details.note}</p></section>
      </>}
    </main>}
    {modal && <Modal title={{ manual: '操作手册', credit: '数据来源与署名', reset: '重新练习', note: '写入案卷' }[modal]}
      onClose={() => { if (!saving) setModal(null) }}>
      <div className="study-dialog">
        {modal === 'manual' && <><h3>{details.subject}</h3><ol>{details.guide.map(line => <li key={line}>{line}</li>)}</ol>
          <p>完成练习后，写下观察与推测并保存。进度仅保存在当前浏览器。</p></>}
        {modal === 'credit' && <><p>{details.background}</p><a target="_blank" rel="noreferrer" href={details.url}>{details.source} ↗</a><p>{details.note}</p></>}
        {modal === 'reset' && <><p>将重置本次操作，已写入的案卷会保留。</p>
          <button className="study-action" onClick={() => {
            change(b => ({ ...blank(), entries: b.entries }))
            setAttempt(a => a + 1)
            setModal(null)
            setInference('')
            setObservation('')
          }}>确认重新练习</button></>}
        {modal === 'note' && <><h3>{details.question}</h3><p>{evidence(id, book)}</p>
          <label>观察到的现象<textarea readOnly={saving} maxLength={500} value={observation} onChange={e => setObservation(e.target.value)} placeholder={details.example}/></label>
          <label>我的推测<textarea readOnly={saving} maxLength={500} value={inference} onChange={e => setInference(e.target.value)} placeholder="这些现象支持什么判断？还有什么无法确定？"/></label>
          {saveError && <p role="alert">{saveError}</p>}
          <button className="study-action" onClick={record} disabled={saving || !observation.trim() || !inference.trim()}>{saving ? '正在保存…' : '保存并查看案卷'}</button></>}
      </div>
    </Modal>}
  </CaseLayout>
}

export const Bianzhong = () => <Study id="bianzhong"/>
export const Dunhuang = () => <Study id="dunhuang"/>
export const Juyan = () => <Study id="juyan"/>
