import { useEffect, useMemo, useRef, useState } from 'react'
import { CaseLayout } from '../CaseLayout'
import { Modal } from '../ui'
import { Archive } from './Archive'
import { images, sources } from './catalog'
import { DiveSurvey } from './DiveSurvey'
import { water } from './dive'
import { key, readJournal, replay, writeAction, type Act, type Journal } from './journal'
import './nanhai.css'

function route() {
  return { page: location.hash === '#archive' ? ('archive' as const) : ('dive' as const) }
}
function Credits() {
  return (
    <div className="credit nh-credits">
      <p>
        {water.setting} {water.provenance}
      </p>
      {sources
        .filter((s) =>
          [
            'water',
            'depth',
            'offset',
            'formation',
            'survey',
            'sampling',
            'recovery',
            'museum',
            'imaging',
          ].includes(s.id),
        )
        .map((s) => (
          <section key={s.id}>
            <h3>{s.title}</h3>
            <p>{s.detail}</p>
            <a className="nh-text-link" href={s.url} target="_blank" rel="noreferrer">
              查阅原文 ↗
            </a>
          </section>
        ))}
      <h3>图像署名</h3>
      <p>
        {images.author}，2026。{images.changes}
      </p>
      <a className="nh-text-link" href={images.licenseUrl} target="_blank" rel="noreferrer">
        {images.license} ↗
      </a>
    </div>
  )
}
export default function Nanhai() {
  const [where, setWhere] = useState(route),
    [journal, setJournal] = useState<Journal>(),
    [error, setError] = useState('')
  const [modal, setModal] = useState<'manual' | 'credit' | null>(null),
    channel = useRef<BroadcastChannel | null>(null)
  function show(j: Journal) {
    setJournal((old) => (!old || j.entries.length >= old.entries.length ? j : old))
  }
  useEffect(() => {
    let live = true
    const sync = () => {
      void readJournal()
        .then((j) => {
          if (live) show(j)
        })
        .catch(() => {
          if (live) setError('本机案卷读取失败，请检查浏览器的存储设置。')
        })
    }
    function navigate() {
      const next = route()
      if (next.page === 'dive' && location.hash !== '#dive')
        history.replaceState(history.state, '', location.pathname + location.search + '#dive')
      setWhere(next)
      setModal(null)
    }
    const storage = (e: StorageEvent) => {
      if (e.key === key) sync()
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('storage', storage)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel(key)
      channel.current.onmessage = sync
    }
    navigate()
    sync()
    return () => {
      live = false
      channel.current?.close()
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('storage', storage)
    }
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [where.page])
  const state = useMemo(() => (journal ? replay(journal) : null), [journal])
  const act: Act = async (action) => {
    try {
      show(await writeAction(action))
      channel.current?.postMessage('saved')
      setError('')
      return true
    } catch {
      setError('本次记录未能写入，请检查浏览器存储后重试。')
      return false
    }
  }
  return (
    <CaseLayout
      id="nanhai"
      page={where.page}
      onCredit={() => setModal('credit')}
      onManual={() => setModal('manual')}
    >
      {error && (
        <div className="error-bar" role="alert">
          {error} <button onClick={() => location.reload()}>重新读取</button>
        </div>
      )}
      {!state ? (
        <main className="wrap loading">正在打开沉船案卷…</main>
      ) : where.page === 'dive' ? (
        <DiveSurvey state={state} act={act} checkpoint={journal?.view} />
      ) : (
        <Archive state={state} />
      )}
      {modal && (
        <Modal
          title={modal === 'credit' ? '南海Ⅰ号 · 资料与署名' : '沉船调查操作手册'}
          onClose={() => setModal(null)}
        >
          {modal === 'credit' ? (
            <Credits />
          ) : (
            <div className="credit nh-credits">
              <h3>游动与转头</h3>
              <p>
                WASD 平移，Q 上浮、E 下潜。拖动空白视野或使用方向键环顾，L
                切换潜水灯。触屏可按住画面两侧的游动键。
              </p>
              <h3>在海床上操作</h3>
              <p>
                桌面看视野右侧的潜水手板，手机看视野下方。点手板右上角的「任务清单」可查看各项做法和进度。选好后清单收起，手板会显示这项作业的位置、做法、原因和记录。靠近钢钎后，点杆身、入木点或标签即可侧照并记录。
              </p>
              <p>
                在绳脚旁点选泥面，再固定零端。带着尺盘向北游，到四米附近选点固定末端。方格框和黑白比例尺也先在泥面选点，看清预览后放下。用键盘时可转动视角，按「用准星选点」取准星下的落点。
              </p>
              <p>
                游近后点实物，沿黄尺拖动尺端，在方格内轻拨松泥。泥壁上的取样点决定层位与相对深度。需要精细操作时也可用
                Tab 聚焦工作面，方向键移动标点，回车落点。描线用回车选定两端。
              </p>
              <h3>保存调查</h3>
              <p>
                照明和扬泥会改变视野。曝光前可用方格速写记录可见部分，虚线表示待查。位置、样管、托盘和水下交接自动保存在本机，可在潜水案卷回看或打印。
              </p>
            </div>
          )}
        </Modal>
      )}
    </CaseLayout>
  )
}
