import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { useCaseLabel } from '../caseCatalog'
import { Modal } from '../ui'
import Knowledge from '../liangzhu/Knowledge'
import ObservationGame from './ObservationGame'
import { evidenceOf, initialObservation, isComplete, type ObservationState } from './observation'
import { distinctions, facts, source, steps, vessel } from './data'
import '../liangzhu/liangzhu.css'
import './bronze-jue.css'

const KEY = 'tanfang-bronze-jue-v2'
const BASE = import.meta.env.BASE_URL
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
  const label = useCaseLabel('bronze-jue')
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
    setNotice('已写入案卷')
    location.hash = '#archive'
  }

  return (
    <main className="wrap lz-main jue-lab">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 青铜爵 · 部位观察</span>
        <h1>认识青铜爵</h1>
        <p className="lz-sub">
          旋转真实青铜爵三维模型，点击橙色热点标注流、尾、鋬、柱、三足和纹饰带。每识别一个部位，了解它在铸造中的工艺含义。全部标注完成后，写下你的观察与推测。
        </p>
      </div>
      <ObservationGame value={state} onChange={setState} />
      <section className="lz-block jue-record" aria-label="记录">
        <h2>记录（观察 / 推测分开）</h2>
        <p className="jue-record-hint">
          {complete ? '全部部位已识别，可以入卷。' : '先标注全部六个部位，才能写入案卷。'}
        </p>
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
              placeholder="如：三足外撇是为了稳定，足端朝上浇铸是因为足最粗壮"
            />
          </label>
        </div>
        <button
          className="lz-primary"
          onClick={addEntry}
          disabled={!complete || !observation.trim() || !inference.trim()}
        >
          写入案卷
        </button>
        {notice && <p className="jue-record-notice" aria-live="polite">{notice}</p>}
      </section>
    </main>
  )
}

function Archive({ journal }: { journal: Entry[] }) {
  const label = useCaseLabel('bronze-jue')
  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 观察案卷</span>
        <h1>青铜爵 · 观察案卷</h1>
        <button className="lz-outline" onClick={() => window.print()}>打印案卷</button>
      </div>
      <div className="lz-paper">
        <header>
          <div>
            <small>田野记录 · 教学模拟</small>
            <h2>部位观察与记录</h2>
          </div>
          <span>{journal.length} 条</span>
        </header>
        {journal.length === 0 ? (
          <p className="lz-empty">还没有记录。回到「部位观察」标注全部部位后，写下你的观察与推测。</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>时间</th>
                <th>操作证据</th>
                <th>观察</th>
                <th>推测</th>
              </tr>
            </thead>
            <tbody>
              {journal.map((entry, index) => (
                <tr key={index}>
                  <td>{new Date(entry.savedAt).toLocaleString('zh-CN')}</td>
                  <td>{entry.evidence}</td>
                  <td>{entry.observation || '—'}</td>
                  <td>{entry.inference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lz-source">
          {source.note} 来源：{source.museum}；三维扫描模型：2020:31.1（CC BY）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">模型来源 ↗</a>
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
        <main className="wrap lz-main lz-home jue-home">
          <section className="lz-hero">
            <div className="lz-hero-copy">
              <span className="lz-kicker">{label} / {vessel.period}</span>
              <h1>青铜爵</h1>
              <h2>认识器形，理解铸造</h2>
              <p>
                青铜爵是商代祭祀与宴饮中的礼器。三足、前流、后尾、带鋬的器形不能靠打磨成型，而要先用陶范做出外范与内范，再合范浇铸。旋转真实扫描模型，标注每个部位，看看它们在铸造中的工艺含义。
              </p>
              <div className="lz-hero-actions">
                <a className="lz-primary" href="#lab">开始观察</a>
                <a className="lz-text" href="#knowledge">文物知识</a>
                <a className="lz-text" href="#archive">查看案卷</a>
              </div>
            </div>
            <div className="lz-hero-art">
              <img src={`${BASE}cases/bronze-jue/cover.jpg`} alt="商代青铜爵：三足、前有流、后有鋬，器身有纹饰" />
            </div>
          </section>
          <div className="lz-facts">
            {facts.map(([key, value]) => (
              <div key={key}><small>{key}</small><b>{value}</b></div>
            ))}
          </div>
          <section className="case-reading" aria-label="青铜爵与范铸">
            <div>
              <h2>三足与流：一件酒器的形</h2>
              <p>
                爵有三条外撇的尖足，前有槽形流，后有尖尾，旁有半环鋬，口沿上还立着两枚伞状柱。器身与足、流、鋬一次铸成，体现出商代青铜铸造对器形与范块分合的精确安排。
              </p>
            </div>

          </section>
        </main>
      )}
      {modal === 'manual' && (
        <Modal title="青铜爵部位观察手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            <h3>观察标注</h3>
            {steps.map((step) => (
              <p key={step.id}><b>{step.id}. {step.name}</b>：{step.points.join('；')}。</p>
            ))}
            <h3>完成判定</h3>
            <p>六个部位（流、尾、鋬、柱、三足、纹饰带）全部标注完成后，页面会显示「全部部位已识别，可以写入案卷」，「写入案卷」随之开放。</p>
            <h3>与既有案例的区分</h3>
            <ul>{distinctions.map((line) => <li key={line}>{line}</li>)}</ul>
            <h3>重新观察</h3>
            <p>点击「重新观察」只重置本轮标注，已入卷的观察记录保留。</p>
          </div>
        </Modal>
      )}
      {modal === 'credit' && (
        <Modal title={label + ' · 数据来源与署名'} onClose={() => setModal(null)}>
          <div className="lz-credit">
            <b>{source.title}</b>
            <p>{source.note}</p>
            <p>{source.scale}。{vessel.relic}，{vessel.museum}藏品资料。</p>
            <p>三维扫描模型：Jordan Schnitzer Museum of Art 藏品 2020:31.1，CC BY 授权。</p>
            <p>学术推测：爵用于祭祀祖先的斟酒礼仪，具体礼制组合仍有讨论。</p>
            <p>教学模拟：部位位置与铸造工艺说明为教学复原，基于公开资料整理。</p>
            <a href={source.url} target="_blank" rel="noreferrer">模型来源 ↗</a>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}