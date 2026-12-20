import { useState, type ReactNode } from 'react'
import { caseCards, useCaseLabel, type ArtifactId } from '../caseCatalog'
import { Icon } from '../icons'

type Entry = { zone: number | null; observation: string; inference: string; time: number }
export type Journal = ReturnType<typeof useArtifactJournal>

// 键由案例提供。换页时保留尚未写入的记录，重试只写入现有列表。
export function useArtifactJournal(key: string) {
  const [entries, setEntries] = useState<Entry[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })
  const [failed, setFailed] = useState(false)

  function save(list: Entry[]) {
    try {
      localStorage.setItem(key, JSON.stringify(list))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  function add(entry: Entry) {
    const next = [...entries, entry]
    setEntries(next)
    save(next)
  }
  return { entries, add, failed, retry: () => save(entries) }
}

function SaveWarning({ journal }: { journal: Journal }) {
  if (!journal.failed) return null
  return (
    <div role="alert" className="lz-warning no-print">
      <span>新记录未能保存到本机。刷新或离开本案前，请重试或打印案卷。</span>
      <button className="lz-outline" onClick={journal.retry}>重试保存</button>
    </div>
  )
}

type RecordProps = {
  journal: Journal
  zone: number | null
  observationHint: string
  inferenceHint: string
}

export function ArtifactRecord({ journal, zone, observationHint, inferenceHint }: RecordProps) {
  const [observation, setObservation] = useState('')
  const [inference, setInference] = useState('')
  function record() {
    if (!observation.trim() && !inference.trim()) return
    journal.add({ zone, observation: observation.trim(), inference: inference.trim(), time: Date.now() })
    setObservation('')
    setInference('')
  }
  return (
    <section className="lz-block">
      <h2>记录（观察 / 推测分开）</h2>
      <label className="lz-field">
        <span>观察：你看到什么</span>
        <textarea value={observation} onChange={(e) => setObservation(e.target.value)} rows={2} placeholder={observationHint} />
      </label>
      <label className="lz-field">
        <span>推测：你怎么解释</span>
        <textarea value={inference} onChange={(e) => setInference(e.target.value)} rows={2} placeholder={inferenceHint} />
      </label>
      <div className="lz-record-actions">
        <button className="lz-primary" onClick={record}>保存记录（{journal.entries.length}）</button>
        <a href="#archive">查看案卷 <Icon name="chevron" size={15} /></a>
      </div>
      <SaveWarning journal={journal} />
    </section>
  )
}

type Props = {
  id: ArtifactId
  journal: Journal
  zones: readonly { id: number; name: string }[]
  children: ReactNode
}

export function ArtifactArchive({ id, journal, zones, children }: Props) {
  const label = useCaseLabel(id)
  const zoneName = (zone: number | null) => (zone ? zones.find((z) => z.id === zone)?.name ?? '—' : '整体')
  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <div>
          <span className="lz-kicker">{label} / 观察案卷</span>
          <h1>{caseCards[id].headline} · 观察案卷</h1>
        </div>
        <button className="lz-outline no-print" onClick={() => window.print()}>
          <Icon name="print" size={17} />打印案卷
        </button>
      </div>
      <SaveWarning journal={journal} />
      <section className="lz-paper">
        <header>
          <div>
            <small>田野记录 · 教学模拟</small>
            <h2>观察与推测记录</h2>
          </div>
          <span>{journal.entries.length} 条</span>
        </header>
        {journal.entries.length === 0 ? (
          <p className="lz-empty">
            还没有记录。<a href="#lab">回到观察页</a>，选择部位后写下你的观察或推测。
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">{id === 'liangzhu' ? '分区' : '部位'}</th>
                <th scope="col">观察</th>
                <th scope="col">推测</th>
              </tr>
            </thead>
            <tbody>
              {journal.entries.map((e, i) => (
                <tr key={i}>
                  <td>{zoneName(e.zone)}</td>
                  <td>{e.observation || '—'}</td>
                  <td>{e.inference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lz-source">{children}</div>
      </section>
    </main>
  )
}
