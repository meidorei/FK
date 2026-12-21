import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { useCaseLabel } from '../caseCatalog'
import { CaseOverview } from '../CaseOverview'
import { ArtifactHeading } from '../liangzhu/ArtifactHeading'
import { Icon } from '../icons'
import { Modal } from '../ui'
import Knowledge from '../liangzhu/Knowledge'
import ObservationGame from './ObservationGame'
import { evidenceOf, initialObservation, isComplete, type ObservationState } from './observation'
import { distinctions, facts, source, steps } from './data'
import '../liangzhu/liangzhu.css'
import './bronze-jue.css'

const KEY = 'tanfang-bronze-jue-v2'
const PAGES = ['home', 'lab', 'knowledge', 'archive']
type Entry = { savedAt: number; evidence: string; observation: string; inference: string }

function parsePage(): CasePage {
  const key = location.hash.slice(1)
  return (PAGES.includes(key) ? key : 'home') as CasePage
}

function load(): Entry[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data: unknown = JSON.parse(raw)
    return Array.isArray(data) ? (data as Entry[]) : []
  } catch {
    return []
  }
}

function save(list: Entry[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

function Lab({ journal, onChange }: { journal: Entry[]; onChange: (list: Entry[]) => void }) {
  const [state, setState] = useState<ObservationState>(initialObservation)
  const [observation, setObservation] = useState('')
  const [inference, setInference] = useState('')
  const [notice, setNotice] = useState('')
  const complete = isComplete(state)

  function addEntry() {
    if (!complete || !observation.trim() || !inference.trim()) return
    const next = [
      ...journal,
      {
        savedAt: Date.now(),
        evidence: evidenceOf(state),
        observation: observation.trim(),
        inference: inference.trim(),
      },
    ]
    if (!save(next)) {
      setNotice('浏览器未能保存案卷，文字已保留，请复制后重试。')
      return
    }
    onChange(next)
    setObservation('')
    setInference('')
    location.hash = '#archive'
  }

  return (
    <main className="wrap lz-main jue-lab">
      <ArtifactHeading id="bronze-jue" title="认识青铜爵" records={journal.length}>
        <button onClick={() => setState(initialObservation())}><Icon name="rotate" size={17} />重新观察</button>
      </ArtifactHeading>
      <ObservationGame value={state} onChange={setState} />
      <section id="jue-record" className="lz-block jue-record" aria-label="记录">
        <h2>观察记录</h2>
        <p className="lz-sub">{complete ? evidenceOf(state) : '先标注全部六个部位，再填好观察与推测两栏。'}</p>
        <div className="jue-record-fields">
          <label className="lz-field">
            <span>观察：你看到什么</span>
            <textarea
              value={observation}
              onChange={(event) => setObservation(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="如：流在前部、尾在后部，三足外撇支撑器身"
            />
          </label>
          <label className="lz-field">
            <span>推测：你怎么解释</span>
            <textarea
              value={inference}
              onChange={(event) => setInference(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="如：三足外撇可能有助于器物站稳"
            />
          </label>
        </div>
        <button
          className="lz-primary"
          onClick={addEntry}
          disabled={!complete || !observation.trim() || !inference.trim()}
        >
          <Icon name="file" size={18} />写入案卷
        </button>
        {notice && <p className="lz-warning" role="alert">{notice}</p>}
      </section>
    </main>
  )
}

function Archive({ journal }: { journal: Entry[] }) {
  return (
    <main className="wrap lz-main">
      <ArtifactHeading id="bronze-jue" title="观察案卷">
        <button onClick={() => window.print()}><Icon name="print" size={17} />打印案卷</button>
      </ArtifactHeading>
      <div className="lz-paper jue-paper">
        <header>
          <div>
            <small>田野记录 · 教学模拟</small>
            <h2>部位观察与记录</h2>
          </div>
          <span>{journal.length} 条</span>
        </header>
        {journal.length === 0 ? (
          <p className="lz-empty">还没有记录。<a href="#lab">回到部位观察</a>，标注六个部位后写下观察与推测。</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">时间</th>
                <th scope="col">操作证据</th>
                <th scope="col">观察</th>
                <th scope="col">推测</th>
              </tr>
            </thead>
            <tbody>
              {journal.map((entry, index) => (
                <tr key={index}>
                  <td>{new Date(entry.savedAt).toLocaleString('zh-CN')}</td>
                  <td data-label="操作证据">{entry.evidence}</td>
                  <td data-label="观察">{entry.observation || '—'}</td>
                  <td data-label="推测">{entry.inference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lz-source">
          {source.note}{' '}
          <a href={source.photoUrl} target="_blank" rel="noreferrer">馆藏照片（CC0）↗</a>{' '}
          <a href={source.url} target="_blank" rel="noreferrer">三维模型（{source.license}）↗</a>
        </div>
      </div>
    </main>
  )
}

export default function BronzeJue() {
  const label = useCaseLabel('bronze-jue')
  const [page, setPage] = useState<CasePage>(parsePage)
  const [journal, setJournal] = useState<Entry[]>(() => load())
  const [modal, setModal] = useState<'manual' | 'credit' | null>(null)

  useEffect(() => {
    const route = () => {
      setPage(parsePage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])

  return (
    <CaseLayout id="bronze-jue" page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
      {page === 'lab' ? (
        <Lab journal={journal} onChange={setJournal} />
      ) : page === 'knowledge' ? (
        <Knowledge caseId="bronze-jue" />
      ) : page === 'archive' ? (
        <Archive journal={journal} />
      ) : (
        <CaseOverview
          variant="artifact"
          id="bronze-jue"
          context="青铜酒器 · 部位观察"
          icon="target"
          actionText="开始观察"
          introduction={
            <>
              <h2>认识器形，理解铸造</h2>
              <p>转动青铜爵，找出流、尾、鋬、柱、三足和纹饰带。想一想，工匠怎样用几块陶范铸出这样复杂的形状？</p>
            </>
          }
          facts={facts}
        >
          <section className="case-reading" aria-label="青铜爵与范铸">
            <div>
              <h2>沿着爵口看器形</h2>
              <p>爵口一端伸出槽形的流，另一端收为尖尾。找一找口沿上的两根柱，再看侧面的鋬和向外张开的三足。</p>
            </div>
            <div>
              <h2>对照两件青铜爵</h2>
              <p>{source.note} 观察时请分开记录两件器物的细节。热点位置与铸造步骤用于教学演示。</p>
            </div>
          </section>
        </CaseOverview>
      )}
      {modal === 'manual' && (
        <Modal title="青铜爵部位观察手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            {steps.map((step) => (
              <div key={step.id}>
                <h3>{step.id}. {step.name}</h3>
                <p>{step.points.join('。')}。</p>
              </div>
            ))}
            <h3>观察依据</h3>
            <ul>{distinctions.map((line) => <li key={line}>{line}</li>)}</ul>
            <h3>重新观察</h3>
            <p>「重新观察」只清空本轮标注，保留正在填写的文字和已入卷的记录。离开观察页前请先将记录写入案卷。</p>
          </div>
        </Modal>
      )}
      {modal === 'credit' && (
        <Modal title={label + ' · 数据来源与署名'} onClose={() => setModal(null)}>
          <div className="lz-credit">
            <b>{source.title}</b>
            <p>{source.note}</p>
            <p><a href={source.photoUrl} target="_blank" rel="noreferrer">馆藏照片 1960.78</a>（CC0），约公元前 1200 年，20.3 × 19.7 厘米。</p>
            <p>三维模型由 {source.museum} 提供，采用 {source.license} 授权。</p>
            <p>学术推测：爵用于祭祀祖先的斟酒礼仪，具体礼制组合仍有讨论。</p>
            <p>教学模拟：部位位置与铸造工艺说明为教学复原，基于公开资料整理。</p>
            <a href={source.url} target="_blank" rel="noreferrer">模型来源 ↗</a>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}
