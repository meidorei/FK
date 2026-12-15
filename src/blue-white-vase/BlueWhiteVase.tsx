import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { useCaseLabel } from '../caseCatalog'
import { Modal } from '../ui'
import { source, vessel, zones, zoneDesc } from './data'
import PaintGame from './PaintGame'
import PlateViewer from './PlateViewer'
import Knowledge from '../liangzhu/Knowledge'
import '../liangzhu/liangzhu.css'
import './bw.css'

const KEY = 'tanfang-blue-white-plate-journal'
const BASE = import.meta.env.BASE_URL
type Entry = { zone: number | null; observation: string; inference: string; time: number }
const PAGES = ['home', 'lab', 'knowledge', 'archive']

function parsePage(): CasePage {
  const k = location.hash.slice(1)
  return (PAGES.includes(k) ? k : 'home') as CasePage
}
function load(): Entry[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const d: unknown = JSON.parse(raw)
    return Array.isArray(d) ? (d as Entry[]) : []
  } catch {
    return []
  }
}
function save(list: Entry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* 忽略 */
  }
}

function Lab({ journal, onChange }: { journal: Entry[]; onChange: (e: Entry[]) => void }) {
  const label = useCaseLabel('blue-white-vase')
  const [atlas, setAtlas] = useState<HTMLCanvasElement | null>(null)
  const [seq, setSeq] = useState(0)
  const [zone, setZone] = useState<number | null>(1)
  const [obs, setObs] = useState('')
  const [inf, setInf] = useState('')

  function fire(c: HTMLCanvasElement) {
    setAtlas(c)
    setSeq((s) => s + 1)
    document.getElementById('bw-product')?.scrollIntoView({ behavior: 'smooth' })
  }
  function addEntry() {
    if (!obs.trim() && !inf.trim()) return
    const next = [...journal, { zone, observation: obs.trim(), inference: inf.trim(), time: Date.now() }]
    save(next)
    onChange(next)
    setObs('')
    setInf('')
  }

  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 绘青花 · 成品观察</span>
        <h1>青花瓷盘 · 绘青花</h1>
        <p className="lz-sub">在盘面上按住拖拽落笔、用分水调浓淡绘制青花；点“入窑烧成”后，下方三维瓷盘用你画的纹样显示，可拖动旋转。</p>
      </div>
      <PaintGame onFinish={fire} />
      <div className="lz-grid">
        <section className="lz-stage" id="bw-product" aria-label="成品青花瓷盘三维观察">
          <PlateViewer atlas={atlas} seq={seq} />
          <p className="lz-photo-desc">
            {atlas ? '这就是你绘制的青花盘：拖动旋转、滚轮缩放，看盘心/内壁/口沿的纹样。' : '点上方“入窑烧成”后，这里会显示你绘制的三维瓷盘。'}
          </p>
          <p className="lz-note">{vessel.note} · {source.scale} · 实物参照：克利夫兰艺术博物馆 1954.579（CC0）</p>
        </section>
        <aside className="lz-side">
          <section className="lz-block">
            <h2>盘面部位</h2>
            {zone !== null && <p className="lz-zone-tip">{zoneDesc[zone]}</p>}
            <div className="lz-zones">
              {zones.map((z) => (
                <button key={z.id} className={'lz-zone' + (zone === z.id ? ' active' : '')} onClick={() => setZone(z.id)}>
                  {z.name}
                </button>
              ))}
            </div>
          </section>
          <section className="lz-block">
            <h2>记录（观察 / 推测分开）</h2>
            <label className="lz-field">
              <span>观察：你看到什么</span>
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder="如：盘心画主题花卉，口沿一圈回纹" />
            </label>
            <label className="lz-field">
              <span>推测：你怎么解释</span>
              <textarea value={inf} onChange={(e) => setInf(e.target.value)} rows={2} placeholder="如：主次分明的分层装饰" />
            </label>
            <button className="lz-primary" onClick={addEntry}>保存记录（{journal.length}）</button>
          </section>
        </aside>
      </div>
    </main>
  )
}

function Archive({ journal }: { journal: Entry[] }) {
  const label = useCaseLabel('blue-white-vase')
  const zoneName = (id: number | null) => (id ? zones.find((z) => z.id === id)?.name ?? '—' : '整体')
  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 观察案卷</span>
        <h1>青花瓷盘 · 观察案卷</h1>
        <button className="lz-outline" onClick={() => window.print()}>打印案卷</button>
      </div>
      <div className="lz-paper">
        <header>
          <div>
            <small>田野记录 · 教学模拟</small>
            <h2>观察与推测记录</h2>
          </div>
          <span>{journal.length} 条</span>
        </header>
        {journal.length === 0 ? (
          <p className="lz-empty">还没有记录。回到「绘青花」，看纹饰后写下你的判断。</p>
        ) : (
          <table>
            <thead><tr><th>部位</th><th>观察</th><th>推测</th></tr></thead>
            <tbody>
              {journal.map((e, i) => (
                <tr key={i}><td>{zoneName(e.zone)}</td><td>{e.observation || '—'}</td><td>{e.inference || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lz-source">
          {source.note} 来源：{source.museum}；实物参照：1954.579（CC0）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
        </div>
      </div>
    </main>
  )
}

export default function BlueWhiteVase() {
  const label = useCaseLabel('blue-white-vase')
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
    <CaseLayout id="blue-white-vase" page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
      {page === 'lab' ? (
        <Lab journal={journal} onChange={setJournal} />
      ) : page === 'knowledge' ? (
        <Knowledge caseId="blue-white-vase" />
      ) : page === 'archive' ? (
        <Archive journal={journal} />
      ) : (
        <main className="wrap lz-main lz-home">
          <section className="lz-hero">
            <div className="lz-hero-copy">
              <span className="lz-kicker">{label} / 明晚期 · 景德镇窑</span>
              <h1>青花瓷盘</h1>
              <h2>白地青花</h2>
              <p>青花以钴料在素坯上绘画、罩釉高温烧成，蓝白分明。先在盘面上亲手画青花、调分水，入窑后查看三维瓷盘。</p>
              <div className="lz-hero-actions">
                <a className="lz-primary" href="#lab">开始绘青花</a>
                <a className="lz-text" href="#knowledge">文物知识</a>
                <a className="lz-text" href="#archive">查看案卷</a>
              </div>
            </div>
            <div className="lz-hero-art">
              <img src={`${BASE}cases/blue-white-vase/cover.jpg`} alt="青花凤凰牡丹盘实物" />
            </div>
          </section>
          <div className="lz-facts">
            {[
              ['器物年代', vessel.period],
              ['工艺', '釉下钴蓝 · 一次烧成'],
              ['装饰层次', '盘心→内壁→口沿'],
              ['体验时长', '约 8 分钟'],
            ].map(([k, v]) => (
              <div key={k}><small>{k}</small><b>{v}</b></div>
            ))}
          </div>
          <section className="case-reading" aria-label="青花与瓷器">
            <div>
              <h2>为什么叫“青花”？</h2>
              <p>青花的“青”是钴蓝。钴料画在素坯上、罩透明釉后高温烧成，颜色落在釉下，所以称“釉下彩”。</p>
            </div>
            <div>
              <h2>分层装饰</h2>
              <p>青花盘讲究主次：盘心主题纹、内壁缠枝辅助纹、口沿细边饰收口。{source.note}</p>
            </div>
          </section>
        </main>
      )}
      {modal === 'manual' && (
        <Modal title="青花瓷盘操作手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            <h3>绘青花（玩法）</h3>
            <p>选盘心/内壁/口沿，在盘面上按住拖拽落笔；用“分水”调钴料浓淡；点“入窑烧成”后，3D 瓷盘用你画的纹样显示。</p>
            <h3>三维成品</h3>
            <p>下方瓷盘可拖动旋转、滚轮缩放。</p>
            <h3>文物知识</h3>
            <p>顶部「文物知识」页有知识卡与小测（选项随机、可重做）。</p>
          </div>
        </Modal>
      )}
      {modal === 'credit' && (
        <Modal title={label + ' · 数据来源与署名'} onClose={() => setModal(null)}>
          <div className="lz-credit">
            <b>{source.title}</b>
            <p>{source.note}</p>
            <p>{source.scale}。{vessel.relic}，{vessel.museum}藏品资料。</p>
            <p>三维为程序化圆盘；盘面纹样由学习者在画布上绘制；实物参照 Cleveland Museum of Art · 1954.579 · CC0。</p>
            <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}