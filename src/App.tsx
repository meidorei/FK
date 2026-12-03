import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { loadCase, type CaseData } from './case'
import { interpret, type Action } from './investigation'
import { chooseRun, commit, readSaved, startRun, type Saved } from './storage'
import { Button, Credit, Manual, Modal, type Page } from './ui'
import { CaseLayout, locationPage } from './CaseLayout'
import { Home } from './Home'
import { Excavation } from './excavation/Excavation'
import { Lab } from './lab/Lab'
import { Archive } from './archive/Archive'

const Majiayao=lazy(()=>import('./majiayao/Majiayao'))
const Dazuizi=lazy(()=>import('./dazuizi/Dazuizi'))
export default function App() {
  if(new URLSearchParams(location.search).get('case')==='dazuizi')
    return <Suspense fallback={<main className="wrap loading">正在打开第三探方…</main>}><Dazuizi/></Suspense>
  if(new URLSearchParams(location.search).get('case')==='majiayao')
    return <Suspense fallback={<main className="wrap loading">正在打开第二探方…</main>}><Majiayao/></Suspense>
  return <H690/>
}
function H690() {
  const [data, setData] = useState<CaseData>(),
    [saved, setSaved] = useState<Saved>()
  const [page, setPage] = useState<Page>(locationPage),
    [modal, setModal] = useState<'guide' | 'brief' | 'credit' | null>(null)
  const [error, setError] = useState('')
  const channel = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    let live = true
    Promise.all([loadCase(), readSaved()])
      .then(([d, s]) => {
        if (live) {
          setData(d)
          setSaved(s)
        }
      })
      .catch((e) => {
        if (live) setError(String(e))
      })
    const onHash = () => {
      setPage(locationPage())
      window.scrollTo(0, 0)
    }
    const sync = () => {
      readSaved()
        .then((s) => {
          if (live) setSaved(s)
        })
        .catch((e) => {
          if (live) setError(String(e))
        })
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', sync)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('tanfang-h690')
      channel.current.onmessage = sync
    }
    return () => {
      live = false
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('storage', sync)
      channel.current?.close()
    }
  }, [])
  const run = saved?.runs.find((r) => r.id === saved.active)
  const result = useMemo(() => (data && run ? interpret(data, run) : undefined), [data, run])
  function go(p: Page) {
    if (page !== p) window.location.hash = p
    else window.scrollTo(0, 0)
  }
  async function update(work: Promise<Saved>) {
    try {
      const s = await work
      setSaved(s)
      channel.current?.postMessage('saved')
    } catch (e) {
      setError('保存失败，请检查浏览器存储空间。' + String(e))
      throw e
    }
  }
  async function act(a: Action) {
    if (data && run) await update(commit(data, run.id, a))
  }
  let content: ReactNode
  if (!data || !saved || !run || !result)
    content = (
      <main className="wrap loading">
        <h1>正在打开田野案卷</h1>
        {error && <Button onClick={() => location.reload()}>重新读取</Button>}
      </main>
    )
  else {
    const props = { data, run, result, act, go }
    if (page === 'field') content = <Excavation key={run.id} {...props} />
    else if (page === 'lab') content = <Lab key={run.id} {...props} />
    else if (page === 'archive')
      content = (
        <Archive
          key={run.id}
          {...props}
          runs={saved.runs}
          selectRun={(id) => update(chooseRun(id))}
          newRun={async () => {
            await update(startRun())
            go('field')
          }}
        />
      )
    else content = <Home run={run} go={go} details={() => setModal('brief')} closed={!!result.conclusion} />
  }
  return (
    <CaseLayout id="h690" page={page} onManual={()=>setModal('guide')} onCredit={()=>setModal('credit')}>
      {error && (
        <div className="error-bar" role="alert">
          {error} <button onClick={() => setError('')}>关闭</button>
        </div>
      )}
      {content}
      {modal === 'guide' && <Manual onClose={() => setModal(null)} />}
      {data && modal === 'credit' && (
        <Modal title="数据来源与署名" onClose={() => setModal(null)}>
          <Credit data={data} />
        </Modal>
      )}
      {data && modal === 'brief' && (
        <Modal title="两层土，一件陶器？" onClose={() => setModal(null)}>
          <p className="lead">
            济南大辛庄的 H690
            灰坑里，考古队为出土陶片逐一编号，保留了内外表面的照片。研究者实物核验了 251 对拼合，其中 93 对跨层。你的任务是从本案十五份标本中，寻找能把两个探点联系起来的证据。
          </p>
          <div className="callout">
            <b>首条线索</b>
            <p>从上层 B2 探点开始。取出前的记录，决定最后能在剖面上看到什么。</p>
          </div>
          <p>真实标本档案保留原层位。游戏中的三层探方和网格坐标为教学模拟。</p>
          <Button
            icon="trowel"
            onClick={() => {
              setModal(null)
              go('field')
            }}
          >
            进入发掘现场
          </Button>
        </Modal>
      )}
    </CaseLayout>
  )
}
