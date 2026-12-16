import { useEffect, useMemo, useRef, useState } from 'react'
import { CaseLayout } from '../CaseLayout'
import { caseCards } from '../caseCatalog'
import { CaseOverview, OverviewPlate } from '../CaseOverview'
import { Modal } from '../ui'
import { Archive } from './Archive'
import { images, sourceFor, sources } from './catalog'
import { DiveSurvey } from './DiveSurvey'
import { water } from './dive'
import { key, notebook, readJournal, replay, writeAction, type Act, type Journal } from './journal'
import { NotebookStatus, withNotebook, type Session } from '../NotebookStatus'
import './nanhai.css'

function route() {
  const page = location.hash === '#intro' ? 'intro' : location.hash === '#archive' ? 'archive' : 'dive'
  return { page } as const
}

function Overview() {
  const card = caseCards.nanhai
  return (
    <CaseOverview
      id="nanhai"
      title={card.headline}
      context="南宋商船 · 广东阳江"
      icon="compass"
      href={card.introTarget}
      introduction={
        <>
          <h2>海泥下的商船</h2>
          <p>
            1987 年，人们在广东阳江海域发现了南海Ⅰ号。船体上覆盖着约 1 至 1.5 米厚的泥沙，水下很难看清周围。
            2007 年，考古人员将沉船连同周围的泥沙一起打捞出水，转入馆内发掘。
          </p>
          <h2>{card.question}</h2>
          <p>
            回到整体打捞前的海床，沿导向绳下潜，铺一条黄尺作基线。找到露出泥面的瓷沿，量出断口的位置。
            在托起散片之前，用照片或草图留下它和周围遗物的位置关系。
          </p>
        </>
      }
      gallery={
        <OverviewPlate
          heading="馆内发掘现场"
          src={card.cover}
          alt={card.alt}
          note="沿着舱与舱之间的木隔板看，几处舱内仍能看见成组的船货。图中红点标出研究者的取样处，潜水练习里的取样孔由教学模型设定。"
          credit={card.caption}
          source={{ url: sourceFor(images.source).url, title: '查看图像出处' }}
        />
      }
      facts={[
        ['船舶年代', '南宋'],
        ['发现地点', '广东阳江海域'],
        ['教学基线', water.baselineLength + ' 米'],
        ['体验时长', '约 15–20 分钟'],
      ]}
    >
      <section className="case-reading" aria-label="水下测绘与教学复原">
        <div>
          <h2>从黄尺的两端各量一次</h2>
          <p>
            先看瓷沿断口到黄尺的垂线落在哪一格，再读出这条垂线的长度。换到黄尺另一端，找到同一个断口复测。
            两次读数都留在潜水案卷里，可以对照检查位置是否吻合。
          </p>
        </div>
        <div>
          <h2>原址调查与教学复原</h2>
          <p>馆方记载，2002 至 2004 年间，调查队曾多次探摸和局部试掘，还取得了沉船海域的淤泥样本。{water.provenance}</p>
        </div>
      </section>
    </CaseOverview>
  )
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
export default withNotebook(notebook, Nanhai)
function Nanhai(session: Session) {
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
    if (!session.temporary) window.addEventListener('storage', storage)
    if (!session.temporary && 'BroadcastChannel' in window) {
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
      <NotebookStatus session={session} error={error} ready={!!state} />
      {!state ? (
        !error && <main className="wrap loading">正在打开沉船案卷…</main>
      ) : where.page === 'intro' ? (
        <Overview />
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
              <h3>第一次潜水</h3>
              <p>
                跟着潜水手板依次完成下潜布线、瓷片调查、清理取样和托取返航。四米端的工作做完后，回程测断木，再到绳边交接。钢钎观察和第二管泥样都可跳过。
              </p>
              <p>
                手板在电脑视野右侧、手机视野下方。想换顺序时点「任务清单」。如果缺记录，点「先做」去补齐，再点「继续」回来。
                海床上的小箭头可换到另一项工具。误点后，用手板上的「返回」回到刚才的任务。
              </p>
              <h3>游动与转头</h3>
              <p>
                WASD 游动，Q 上浮、E 下潜，L 切换潜水灯。触屏按住左下角的方向键游动，右下角的 ＋ / － 升沉。拖动空白视野或用方向键转头。
              </p>
              <p>
                测绘图上的箭头是你，金圈是当前目标。看不到目标时，可以点手板上的「转向目标」看向它，再自己游近。
              </p>
              <h3>在海床上操作</h3>
              <p>
                在绳脚旁点选泥面，固定零端。向北游到四米附近，选点固定末端。方格框和比例尺也先选点再放下。用键盘时按「用准星选点」取准星下的落点。
              </p>
              <p>
                搭尺后沿黄尺拖动尺端，也可以点手板上的按钮逐格微调。看到直角标记再登记。靠近钢钎后，点杆身、入木点或标签即可侧照并记录。
                复测要找到同一个断口。手板把初测与复测都换算到零端，沿尺位置和垂距的差异都会影响平面偏差。
              </p>
              <p>
                用 Tab 聚焦作业面后，方向键移动标点，回车落点，描线时用回车选定两端。按 Esc 回到视野。
              </p>
              <h3>在泥壁上描出层界</h3>
              <p>
                沿瓷沿和北侧壁脚轻扫，点「检查接触线」找还要清的地方。停手等浮泥沉降，打开侧光，从比例尺这边看泥壁。沿下层砂粒开始连续出现的边缘，用实线横着连接两枚金点。
              </p>
              <p>
                实线可以分几笔画，手板会显示横向跨度。虚线标记看不清的部分。实线达标后点「收录层界观察」，把描线和观察依据存入案卷，再复拍或补画。
              </p>
              <h3>取样与托取</h3>
              <p>
                选一层，点泥壁的高亮处取样。选好管签，再点圈出的取样孔。每管都要核签。核对散片原位后，点浅色散片，或沿箭头拖动承托盘，再连盘托起。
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
