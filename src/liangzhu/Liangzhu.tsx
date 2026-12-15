import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { useCaseLabel } from '../caseCatalog'
import { Modal } from '../ui'
import { source, steps, vessel, zones } from './data'
import CraftGame from './CraftGame'
import ShapeGame from './ShapeGame'
import Knowledge from './Knowledge'
import BiViewer from './BiViewer'
import './liangzhu.css'

const KEY = 'tanfang-liangzhu-v1'
const BASE = import.meta.env.BASE_URL
type Entry = { zone: number | null; observation: string; inference: string; time: number }
const PAGES = ['home', 'lab', 'knowledge', 'archive']

const zoneDesc: Record<number, string> = {
  1: '正面·好肉：大面积平整的玉面，光泽温润，是玉璧的主体。',
  2: '外缘：圆周外沿，打磨圆润、无棱角。',
  3: '内孔·孔沿：中心穿孔的孔壁与孔沿，上下对钻而成。',
  4: '背面·好肉：与正面相对的另一面玉面。',
  5: '侧面·厚缘：玉璧的厚度侧面，可见器身厚薄是否均匀。',
  6: '正中穿孔：中央圆孔，可能用于系绳，也可能与玉琮、玉钺组合成礼器。',
  7: '光润包浆：长期摩挲、埋藏形成的温润光泽。',
  8: '沁色绺裂：玉料天然的沁色与细微绺裂，是鉴别真伪的线索。',
}

function parsePage(): CasePage {
  const k = location.hash.slice(1)
  return (PAGES.includes(k) ? k : 'home') as CasePage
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
function save(list: Entry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* 存储不可用时静默降级 */
  }
}

function Lab({ journal, onChange }: { journal: Entry[]; onChange: (e: Entry[]) => void }) {
  const label = useCaseLabel('liangzhu')
  const [zone, setZone] = useState<number | null>(1)
  const [step, setStep] = useState(0)
  const [obs, setObs] = useState('')
  const [inf, setInf] = useState('')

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
        <span className="lz-kicker">{label} / 磨制玉璧 · 成品观察</span>
        <h1>良渚玉璧 · 磨制玉璧</h1>
        <p className="lz-sub">先按良渚工匠的四道工序把玉璧“做”出来，再玩「形制观察」认部位，最后转动三维玉璧看好肉、中孔与厚缘。</p>
      </div>
      <CraftGame onViewProduct={() => document.getElementById('lz-product')?.scrollIntoView({ behavior: 'smooth' })} />
      <ShapeGame onZone={setZone} />
      <div className="lz-grid">
        <section className="lz-stage" id="lz-product" aria-label="成品玉璧三维观察">
          <BiViewer focus={zone} />
          <p className="lz-photo-desc">
            {zone ? zoneDesc[zone] : '拖动旋转玉璧、滚轮缩放，正面、背面与厚缘都能看到；中央为穿孔。'}
          </p>
          <p className="lz-note">
            {vessel.note} · {source.scale} · 贴图参照：克利夫兰艺术博物馆 1917.974（CC0）
          </p>
        </section>
        <aside className="lz-side">
          <section className="lz-block">
            <h2>观察分区</h2>
            {zone !== null && <p className="lz-zone-tip">{zoneDesc[zone]}</p>}
            <div className="lz-zones">
              {zones.map((z) => (
                <button
                  key={z.id}
                  className={'lz-zone' + (zone === z.id ? ' active' : '')}
                  onClick={() => setZone(z.id)}
                >
                  {z.name}
                </button>
              ))}
            </div>
          </section>
          <section className="lz-block">
            <h2>工艺要点（参考）</h2>
            <div className="lz-steps">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  className={'lz-step' + (i === step ? ' active' : '') + (i < step ? ' done' : '')}
                  onClick={() => setStep(i)}
                >
                  <b>{s.id}</b>
                  {s.name}
                </button>
              ))}
            </div>
            <ul className="lz-points">
              {steps[step].points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="lz-step-nav">
              <button disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>上一步</button>
              <button disabled={step === steps.length - 1} onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}>下一步</button>
            </div>
          </section>
          <section className="lz-block">
            <h2>记录（观察 / 推测分开）</h2>
            <label className="lz-field">
              <span>观察：你看到什么</span>
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder="如：中央有一圆孔，边缘光润" />
            </label>
            <label className="lz-field">
              <span>推测：你怎么解释</span>
              <textarea value={inf} onChange={(e) => setInf(e.target.value)} rows={2} placeholder="如：可能是用来礼天的玉礼器" />
            </label>
            <button className="lz-primary" onClick={addEntry}>保存记录（{journal.length}）</button>
          </section>
        </aside>
      </div>
    </main>
  )
}

function Archive({ journal }: { journal: Entry[] }) {
  const label = useCaseLabel('liangzhu')
  const zoneName = (id: number | null) => (id ? zones.find((z) => z.id === id)?.name ?? '—' : '整体')
  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 观察案卷</span>
        <h1>良渚玉璧 · 观察案卷</h1>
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
          <p className="lz-empty">还没有记录。回到「磨璧观察」，看玉璧后写下你的判断。</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>分区</th>
                <th>观察</th>
                <th>推测</th>
              </tr>
            </thead>
            <tbody>
              {journal.map((e, i) => (
                <tr key={i}>
                  <td>{zoneName(e.zone)}</td>
                  <td>{e.observation || '—'}</td>
                  <td>{e.inference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="lz-source">
          {source.note} 来源：{source.museum}；贴图参照：1917.974（CC0）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
        </div>
      </div>
    </main>
  )
}

export default function Liangzhu() {
  const label = useCaseLabel('liangzhu')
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
    <CaseLayout id="liangzhu" page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
      {page === 'lab' ? (
        <Lab journal={journal} onChange={setJournal} />
      ) : page === 'knowledge' ? (
        <Knowledge />
      ) : page === 'archive' ? (
        <Archive journal={journal} />
      ) : (
        <main className="wrap lz-main lz-home">
          <section className="lz-hero">
            <div className="lz-hero-copy">
              <span className="lz-kicker">{label} / 新石器时代 · 良渚文化</span>
              <h1>良渚玉璧</h1>
              <h2>以苍璧礼天</h2>
              <p>
                玉璧外圆、中有一孔，是良渚先民祭祀苍天的重要礼器。亲手“磨”一件，玩形制观察认部位，再转动三维玉璧对照真实馆藏。
              </p>
              <div className="lz-hero-actions">
                <a className="lz-primary" href="#lab">开始磨璧</a>
                <a className="lz-text" href="#knowledge">文物知识</a>
                <a className="lz-text" href="#archive">查看案卷</a>
              </div>
            </div>
            <div className="lz-hero-art">
              <img src={`${BASE}cases/liangzhu/cover.jpg`} alt="良渚文化玉璧实物" />
            </div>
          </section>
          <div className="lz-facts">
            {[
              ['器物年代', '新石器时代 · 良渚文化'],
              ['形制', '圆盘 · 中有穿孔'],
              ['礼制含义', '苍璧礼天'],
              ['体验时长', '约 10 分钟'],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <section className="case-reading" aria-label="玉璧与良渚">
            <div>
              <h2>圆与孔：玉璧是什么？</h2>
              <p>
                玉璧是外圆、中心有孔的扁平玉器。《周礼》有「以苍璧礼天」之说，良渚文化中玉璧常与玉琮、玉钺同出，
                是墓主身份与祭祀权力的标志。
              </p>
            </div>
            <div>
              <h2>好肉与打磨</h2>
              <p>
                玉璧平整的玉面称为“好肉”。五千年前没有金属砣具，工匠用解玉砂配合绳、竹与管钻，一点点切割、钻孔、磨光，
                让器表温润有光。{source.note}
              </p>
            </div>
          </section>
        </main>
      )}
      {modal === 'manual' && (
        <Modal title="良渚玉璧操作手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            <h3>磨制玉璧（玩法A）</h3>
            <p>按「选料→切割成圆→管钻中孔→打磨抛光」四步推进，每步选对做法；选错会提示“出了什么问题”，可重试。</p>
            <h3>形制观察（玩法B）</h3>
            <p>根据提示在分区里点出对应部位，认全好肉、外缘、孔沿、厚缘等即过关。</p>
            <h3>三维成品观察</h3>
            <p>下方玉璧可拖动旋转、滚轮缩放，正面/背面/厚缘/中孔都能看。</p>
            <h3>文物知识</h3>
            <p>顶部「文物知识」页有知识卡和小测，答题有解析、可重做。</p>
          </div>
        </Modal>
      )}
      {modal === 'credit' && (
        <Modal title={label + ' · 数据来源与署名'} onClose={() => setModal(null)}>
          <div className="lz-credit">
            <b>{source.title}</b>
            <p>{source.note}</p>
            <p>{source.scale}。{vessel.relic}，{vessel.museum}相关藏品资料。</p>
            <p>三维为程序化旋转体；表面贴图取自 Cleveland Museum of Art · 1917.974 · CC0。</p>
            <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}