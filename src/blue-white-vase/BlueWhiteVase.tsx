import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { CaseOverview } from '../CaseOverview'
import { useCaseLabel } from '../caseCatalog'
import { Modal, scrollToSection } from '../ui'
import { source, vessel, zones, zoneDesc } from './data'
import PaintGame from './PaintGame'
import PlateViewer from './PlateViewer'
import { ArtifactArchive, ArtifactRecord, useArtifactJournal, type Journal } from '../liangzhu/ArtifactJournal'
import Knowledge from '../liangzhu/Knowledge'
import '../liangzhu/liangzhu.css'
import './bw.css'

const KEY = 'tanfang-blue-white-plate-journal'
const PAGES = ['home', 'lab', 'knowledge', 'archive']

function parsePage(): CasePage {
  const k = location.hash.slice(1)
  return (PAGES.includes(k) ? k : 'home') as CasePage
}

function Lab({ journal }: { journal: Journal }) {
  const label = useCaseLabel('blue-white-vase')
  const [atlas, setAtlas] = useState<HTMLCanvasElement | null>(null)
  const [seq, setSeq] = useState(0)
  const [zone, setZone] = useState<number | null>(1)

  function fire(c: HTMLCanvasElement) {
    setAtlas(c)
    setSeq((s) => s + 1)
    scrollToSection('bw-product')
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
                <button key={z.id} className={'lz-zone' + (zone === z.id ? ' active' : '')} aria-pressed={zone === z.id} onClick={() => setZone(z.id)}>
                  {z.name}
                </button>
              ))}
            </div>
          </section>
          <ArtifactRecord
            journal={journal}
            zone={zone}
            observationHint="如：盘心画主题花卉，口沿一圈回纹"
            inferenceHint="如：主次分明的分层装饰"
          />
        </aside>
      </div>
    </main>
  )
}

export default function BlueWhiteVase() {
  const label = useCaseLabel('blue-white-vase')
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
    <CaseLayout id="blue-white-vase" page={page} onManual={() => setModal('manual')} onCredit={() => setModal('credit')}>
      {page === 'lab' ? (
        <Lab journal={journal} />
      ) : page === 'knowledge' ? (
        <Knowledge caseId="blue-white-vase" />
      ) : page === 'archive' ? (
        <ArtifactArchive id="blue-white-vase" journal={journal} zones={zones}>
          {source.note} 来源：{source.museum}；实物参照：1954.579（CC0）。{' '}
          <a href={source.url} target="_blank" rel="noreferrer">馆藏记录 ↗</a>
        </ArtifactArchive>
      ) : (
        <CaseOverview
          variant="artifact"
          id="blue-white-vase"
          context="明清 · 景德镇窑"
          actionText="开始绘青花"
          introduction={
            <>
              <h2>白地青花</h2>
              <p>青花以钴料在素坯上绘画、罩釉高温烧成，蓝白分明。先在盘面上亲手画青花、调分水，入窑后查看三维瓷盘。</p>
            </>
          }
          facts={[
            ['器物年代', vessel.period],
            ['工艺', '釉下钴蓝 · 一次烧成'],
            ['装饰层次', '盘心→内壁→口沿'],
            ['体验时长', '约 8 分钟'],
          ]}
        >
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
        </CaseOverview>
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