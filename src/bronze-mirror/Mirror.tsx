import { useEffect, useRef, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { CaseOverview } from '../CaseOverview'
import { useCaseLabel } from '../caseCatalog'
import { Modal, scrollToSection } from '../ui'
import { source, vessel, zones, zoneDesc } from './data'
import PolishGame from './PolishGame'
import MirrorViewer from './MirrorViewer'
import { ArtifactArchive, ArtifactRecord, useArtifactJournal, type Journal } from '../liangzhu/ArtifactJournal'
import Knowledge from '../liangzhu/Knowledge'
import '../liangzhu/liangzhu.css'
import '../blue-white-vase/bw.css'

const KEY = 'tanfang-bronze-mirror-journal'
const PAGES = ['home', 'lab', 'knowledge', 'archive']

function parsePage(): CasePage {
  const k = location.hash.slice(1)
  return (PAGES.includes(k) ? k : 'home') as CasePage
}

function Lab({ journal }: { journal: Journal }) {
  const label = useCaseLabel('bronze-mirror')
  const [mirror, setMirror] = useState<HTMLCanvasElement | null>(null)
  const liveRef = useRef<HTMLCanvasElement | null>(null)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const [liveVer, setLiveVer] = useState(0)
  const [seq, setSeq] = useState(0)
  const [side, setSide] = useState<'front' | 'back'>('back')
  const [zone, setZone] = useState<number | null>(1)

  function fire(c: HTMLCanvasElement) {
    setMirror(c)
    setSeq((s) => s + 1)
    setSide('back')
    scrollToSection('bm-product')
  }
  // 磨镜过程中实时把画布交给 3D 正面（没擦处暗、擦过处亮），版本号强制刷新；
  // mask=锈层画布（磨亮处透明），开摄像头时用它遮罩：只有磨亮处照得出人
  function onPolish(c: HTMLCanvasElement, mask: HTMLCanvasElement) {
    liveRef.current = c
    maskRef.current = mask
    setLiveVer((v) => v + 1)
  }
  function pick(z: number) {
    setZone(z)
    const s = zones.find((x) => x.id === z)?.side ?? 'front'
    setSide(s)
  }
  return (
    <main className="wrap lz-main">
      <div className="lz-heading">
        <span className="lz-kicker">{label} / 磨镜 · 翻面观察</span>
        <h1>中国铜镜 · 磨镜成鉴</h1>
        <p className="lz-sub">先拖拽打磨镜面把铜镜擦亮，再到下方三维观察：可翻到正面看镜面、翻到背面看钮与纹饰铭文。</p>
      </div>
      <PolishGame onFinish={fire} onChange={onPolish} />
      <div className="lz-grid">
        <section className="lz-stage" id="bm-product" aria-label="铜镜三维观察">
          <MirrorViewer mirror={mirror ?? liveRef.current} mask={maskRef.current} mirrorVer={liveVer} side={side} seq={seq} unlocked={!!mirror} onLive={() => setSide('front')} />
          <div className="bw-paint-tools">
            <button className="lz-zone" aria-pressed={side === 'front'} onClick={() => setSide('front')}>正面 · 镜面</button>
            <button className="lz-zone" aria-pressed={side === 'back'} onClick={() => setSide('back')}>背面 · 纹饰</button>
          </div>
          <p className="lz-photo-desc">{zone ? zoneDesc[zone] : '拖拽旋转、滚轮缩放，正/背面可切换。'}</p>
          <p className="lz-note">{vessel.note} · {source.scale} · 实物参照：克利夫兰艺术博物馆 1995.298（CC0）</p>
        </section>
        <aside className="lz-side">
          <section className="lz-block">
            <h2>部位（点选翻到对应面）</h2>
            {zone !== null && <p className="lz-zone-tip">{zoneDesc[zone]}</p>}
            <div className="lz-zones">
              {zones.map((z) => (
                <button key={z.id} className={'lz-zone' + (zone === z.id ? ' active' : '')} aria-pressed={zone === z.id} onClick={() => pick(z.id)}>
                  {z.name}
                </button>
              ))}
            </div>
          </section>
          <ArtifactRecord
            journal={journal}
            zone={zone}
            observationHint="如：背面有 TLV 框线与乳丁"
            inferenceHint="如：象征天地秩序或辟邪"
          />
        </aside>
      </div>
    </main>
  )
}

export default function Mirror() {
  const label = useCaseLabel('bronze-mirror')
  const [page, setPage] = useState<CasePage>(parsePage)
  const journal = useArtifactJournal(KEY)
  const [modal, setModal] = useState<'manual' | 'credit' | null>(null)

  useEffect(() => {
    const route = () => { setPage(parsePage()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])

  return (
    <CaseLayout id="bronze-mirror" page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
      {page === 'lab' ? (
        <Lab journal={journal} />
      ) : page === 'knowledge' ? (
        <Knowledge caseId="bronze-mirror" />
      ) : page === 'archive' ? (
        <ArtifactArchive id="bronze-mirror" journal={journal} zones={zones}>
          {source.note} 来源：{source.museum}；实物参照：1995.298（CC0）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
        </ArtifactArchive>
      ) : (
        <CaseOverview
          variant="artifact"
          id="bronze-mirror"
          context="汉代 · 铜镜"
          actionText="开始磨镜"
          introduction={
            <>
              <h2>以铜为镜，可以正衣冠</h2>
              <p>铜镜正面磨光可照容，背面铸纹饰与铭文。亲手“磨”一面镜，再翻看它的钮、TLV 纹与吉语铭文。</p>
            </>
          }
          facts={[
            ['器物年代', vessel.period],
            ['形制', '圆盘 · 正面照容 / 背面纹饰'],
            ['纹饰', '多乳丁 TLV 纹'],
            ['体验时长', '约 8 分钟'],
          ]}
        >
          <section className="case-reading" aria-label="铜镜">
            <div>
              <h2>两面各有用处</h2>
              <p>正面磨光用来照容，背面铸钮、纹饰与铭文；钮可系绳持握或悬挂。</p>
            </div>
            <div>
              <h2>为什么要“磨镜”</h2>
              <p>铜镜久放会生锈发暗，需要常打磨才亮。{source.note}</p>
            </div>
          </section>
        </CaseOverview>
      )}
      {modal === 'manual' && (
        <Modal title="中国铜镜操作手册" onClose={() => setModal(null)}>
          <div className="lz-manual">
            <h3>磨镜（玩法A）</h3>
            <p>在镜面上按住拖拽，擦掉暗锈把镜面擦亮；擦够后点“镜成”，3D 镜面用擦亮效果显示。</p>
            <h3>翻面观察（玩法B）</h3>
            <p>点“正面/背面”或部位按钮，三维铜镜会翻到对应一面；钮、内区纹饰、外区铭文都在背面。</p>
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
            <p>三维为程序化圆盘，背面贴图取自 Cleveland Museum of Art · 1995.298 · CC0；正面镜面为程序化生成。</p>
            <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}