import { useEffect, useState } from 'react'
import { CaseLayout, type CasePage } from '../CaseLayout'
import { CaseOverview } from '../CaseOverview'
import { useCaseLabel } from '../caseCatalog'
import { Modal, scrollToSection } from '../ui'
import { source, vessel, zones, zoneDesc } from './data'
import { ArtifactHeading } from '../liangzhu/ArtifactHeading'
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
      <ArtifactHeading id="blue-white-vase" title="绘青花" records={journal.entries.length} />
      <PaintGame onFinish={fire} />
      <div className="lz-grid">
        <section className="lz-stage" id="bw-product" aria-label="成品青花瓷盘三维观察">
          <PlateViewer atlas={atlas} seq={seq} />
          <p className="lz-photo-desc">
            {atlas ? '这就是你绘制的青花盘。拖动旋转，滚轮缩放，观察纹样在各部位的变化。' : '点「入窑烧成」后，素盘会显示你画的纹样。'}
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
            <h3>画笔分区</h3>
            <p>选盘心、内壁或口沿，按住拖动画出纹样。用「分水浓淡」调节钴蓝的深浅。「分区线」可以随时开关，虚线不会出现在成品上。</p>
            <h3>传统样式</h3>
            <p>点缩略图或「随机样式」会重绘整盘。套用后可以继续手绘。「清空」会清掉所有分区的画稿。</p>
            <h3>三维成品</h3>
            <p>点「入窑烧成」查看三维瓷盘。拖动旋转，滚轮缩放。修改画稿后，可再次烧成。离开本页后画稿会重置。</p>
            <h3>文物知识与案卷</h3>
            <p>在「文物知识」页可以直接跳到小测。在成品旁选取部位，写下观察或推测，点「保存记录」收入案卷。</p>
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