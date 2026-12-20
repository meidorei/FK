import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { CaseOverview } from '../CaseOverview'
import { useCaseLabel } from '../caseCatalog'
import { Modal, scrollToSection } from '../ui'
import { source, steps, vessel, zones } from './data'
import CraftGame from './CraftGame'
import ShapeGame from './ShapeGame'
import { ArtifactArchive, ArtifactRecord, useArtifactJournal, type Journal } from './ArtifactJournal'
import Knowledge from './Knowledge'
import BiViewer from './BiViewer'
import './liangzhu.css'

const KEY = 'tanfang-liangzhu-v1'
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

function Lab({ journal }: { journal: Journal }) {
  const label = useCaseLabel('liangzhu')
  const [zone, setZone] = useState<number | null>(1)
  const [step, setStep] = useState(0)

  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 磨制玉璧 · 成品观察</span>
        <h1>良渚玉璧 · 磨制玉璧</h1>
        <p className="lz-sub">按顺序完成四道磨制工序，再点选八个部位，转动玉璧查看细节。</p>
      </div>
      <div className="lz-grid lz-jade">
        <CraftGame onViewProduct={() => {
          scrollToSection('lz-product')
          document.querySelector<HTMLCanvasElement>('#lz-product canvas')?.focus({ preventScroll: true })
        }} />
        <section className="lz-stage" id="lz-product" aria-label="成品玉璧三维观察">
          <BiViewer focus={zone} />
          <p className="lz-photo-desc">
            {zone ? zoneDesc[zone] : '拖动旋转玉璧、滚轮缩放，正面、背面与厚缘都能看到；中央为穿孔。'}
          </p>
          <p className="lz-note">
            {vessel.note} · {source.scale} · 贴图参照：克利夫兰艺术博物馆 1917.974（CC0）
          </p>
        </section>
        <ShapeGame onZone={setZone} description={zone ? zoneDesc[zone] : ''} />
        <aside className="lz-side">
          <section className="lz-block">
            <h2>工艺要点（参考）</h2>
            <div className="lz-steps">
              {steps.map((s, i) => (
                <button
                  key={s.id}
                  className={'lz-step' + (i === step ? ' active' : '') + (i < step ? ' done' : '')}
                  aria-pressed={i === step}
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
            <h2>观察分区</h2>
            {zone !== null && <p className="lz-zone-tip">{zoneDesc[zone]}</p>}
            <div className="lz-zones">
              {zones.map((z) => (
                <button
                  key={z.id}
                  className={'lz-zone' + (zone === z.id ? ' active' : '')} aria-pressed={zone === z.id}
                  onClick={() => setZone(z.id)}
                >
                  {z.name}
                </button>
              ))}
            </div>
          </section>
          <ArtifactRecord
            journal={journal}
            zone={zone}
            observationHint="如：中央有一圆孔，边缘光润"
            inferenceHint="如：可能是用来礼天的玉礼器"
          />
        </aside>
      </div>
    </main>
  )
}

export default function Liangzhu() {
  const label = useCaseLabel('liangzhu')
  const [page, setPage] = useState<CasePage>(parsePage)
  const journal = useArtifactJournal(KEY)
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
        <Lab journal={journal} />
      ) : page === 'knowledge' ? (
        <Knowledge />
      ) : page === 'archive' ? (
        <ArtifactArchive id="liangzhu" journal={journal} zones={zones}>
          {source.note} 来源：{source.museum}；贴图参照：1917.974（CC0）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
        </ArtifactArchive>
      ) : (
        <CaseOverview
          variant="artifact"
          id="liangzhu"
          context="新石器时代 · 良渚文化"
          actionText="开始磨璧"
          introduction={
            <>
              <h2>以苍璧礼天</h2>
              <p>
                玉璧外圆、中有一孔，是良渚先民祭祀苍天的重要礼器。亲手“磨”一件，玩形制观察认部位，再转动三维玉璧对照真实馆藏。
              </p>
            </>
          }
          facts={[
            ['器物年代', '新石器时代 · 良渚文化'],
            ['形制', '圆盘 · 中有穿孔'],
            ['礼制含义', '苍璧礼天'],
            ['体验时长', '约 10 分钟'],
          ]}
        >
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
        </CaseOverview>
      )}
      {modal === 'manual' && (
        <Modal title="良渚玉璧操作手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            <h3>磨制玉璧（玩法A）</h3>
            <p>按「选料→切割成圆→管钻中孔→打磨抛光」四步推进，每步选对做法；选错会提示“出了什么问题”，可重试。</p>
            <h3>形制观察（玩法B）</h3>
            <p>根据提示在分区里点出对应部位，认全好肉、外缘、孔沿、厚缘等即过关。</p>
            <h3>三维成品观察</h3>
            <p>拖动玉璧旋转，滚轮缩放。聚焦玉璧后也可用方向键转动。</p>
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