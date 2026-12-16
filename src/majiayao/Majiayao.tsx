import { useEffect, useMemo, useRef, useState } from 'react'
import { CaseLayout, locationPage } from '../CaseLayout'
import { CaseOverview } from '../CaseOverview'
import { NotebookStatus, withNotebook, type Session } from '../NotebookStatus'
import { useCaseLabel } from '../caseCatalog'
import { Icon } from '../icons'
import { Modal, type Page } from '../ui'
import { museum, pieces, provenance } from './catalog'
import {
  complete,
  changeJournal,
  interpretJournal,
  key,
  readJournal,
  writeAction,
  type Action,
  type Journal,
  type State,
} from './journal'
import { Field } from './Field'
import { Bench } from './Bench'
import { Credit, MuseumPhotos, Restored } from './Gallery'
import './majiayao.css'

function Home({ state }: { state: State }) {
  const restored = complete(state)
  const started = state.finds.some((f) => f.lifted || f.exposed)
  return (
    <CaseOverview
      id="majiayao"
      context="新石器时代"
      title="半山彩陶壶"
      icon={restored ? 'box' : 'trowel'}
      href={restored ? '#lab' : '#field'}
      actionText={restored ? '观看复原整壶' : started ? '继续发掘' : undefined}
      introduction={
        <>
          <h2>馆藏文物</h2>
          <p>
            这件彩陶壶现藏于{museum.name}，年代为{museum.date}。壶高 {museum.heightCm} 厘米，颈短腹圆，两侧各有一只环耳。
            壶颈绘着一圈三角纹，红黑两色的弧线在肩腹间盘成旋涡，下腹露出陶土本色。
          </p>
          <h2>半山遗址</h2>
          <p>
            半山遗址位于甘肃广河县洮河西岸的台地上，新石器时代这里曾是一处聚落。考古人员在这里采集到橙黄色的陶片，片上还留着红黑两色绘成的锯齿纹和旋涡纹。
            马家窑文化的“半山类型”就以这处遗址命名。
          </p>
        </>
      }
      gallery={<MuseumPhotos />}
      facts={[
        ['器物年代', museum.date],
        ['文化类型', museum.culture],
        ['教学标本', '8 块互补陶片'],
        ['体验时长', '约 10 分钟'],
      ]}
    >
      <section className="case-reading" aria-label="彩陶分期与陶片辨识">
        <div>
          <h2>甘青地区的彩陶分期</h2>
          <p>
            马家窑文化因甘肃临洮的马家窑遗址得名，在甘肃、青海等地都留下了遗存。考古学家通常把它分为马家窑、半山和马厂三个时期。
            他们比较各处出土的壶、瓮和盆，看哪些器形与纹饰经常同时出现，再结合出土层位判断这些组合的先后。
          </p>
        </div>
        <div>
          <h2>从完整的壶认出一块陶片</h2>
          <p>
            沿照片里的壶口往下看，收窄处是颈，向外展开的是肩，最鼓的一段是腹。两侧各有一只带孔的环耳。
            一片陶片即使没有彩绘，也可能靠口沿的圆弧、器壁的弯度，或一小截环耳认出部位。
          </p>
          <p>
            本课依四面原照建模，再把模型分成八片。陶片的断口、出土格位和埋深均为教学设定。
          </p>
        </div>
      </section>
    </CaseOverview>
  )
}
function Archive({ state }: { state: State }) {
  const label = useCaseLabel('majiayao')
  const register = useRef<HTMLHeadingElement>(null)
  const joined = complete(state),
    count = state.finds.filter((f) => f.record).length
  return (
    <main className="wrap mj-main">
      <div className="mj-heading">
        <div>
          <span className="mj-kicker">{label} / 调查案卷</span>
          <h1>半山彩陶壶复原档案</h1>
        </div>
        <button className="mj-outline" onClick={() => window.print()}>
          <Icon name="print" />
          打印案卷
        </button>
      </div>
      {joined && (
        <Restored state={state}>
          <button className="mj-text-btn" onClick={() => {
            register.current?.focus({ preventScroll: true })
            register.current?.scrollIntoView({ block: 'start' })
          }}>
            看登记与拼合经过 <Icon name="down" size={15} />
          </button>
        </Restored>
      )}
      <div className="mj-paper">
        <header>
          <div>
            <small>田野记录 · 教学模拟</small>
            <h2 ref={register} tabIndex={-1}>陶片登记册</h2>
          </div>
          <span>{count} / 8 已登记</span>
        </header>
        <div className="mj-table-wrap">
          <table>
            <thead>
              <tr>
                <th>标本号</th>
                <th>器物部位</th>
                <th>登记位置</th>
                <th>模拟埋深</th>
                <th>标本状态</th>
              </tr>
            </thead>
            <tbody>
              {pieces.map((p, i) => {
                const f = state.finds[i]
                return (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{f.exposed === 100 ? p.name : '待观察'}</td>
                    <td>{f.record?.grid ?? '尚未登记'}</td>
                    <td>{f.record ? f.record.depth + ' cm' : '—'}</td>
                    <td>
                      {f.lifted
                        ? '已提取'
                        : f.record
                          ? '原位已登记'
                          : f.exposed === 100
                            ? '已出露'
                            : f.exposed
                              ? '清理中'
                              : '待清理'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <h3>拼合经过</h3>
        {state.joins.length ? (
          <>
            <p>按拼合顺序回看断缘。即使两片能够合拢，它们在模拟探方中也各有自己的出土位置。</p>
            <ol className="mj-events">
              {state.joins.map((j, i) => (
                <li key={i}>
                  <b>
                    {pieces[j.a].id} × {pieces[j.b].id}
                  </b>
                  {[j.a, j.b].map((id) => {
                    const spot = state.finds[id].record
                    return <span key={id}>{pieces[id].name}　{spot?.grid} · {spot?.depth} cm</span>
                  })}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p>完成第一条接缝后，这里会按顺序保留每次拼合的依据。</p>
        )}
        <div className="mj-source-note">
          {provenance}{' '}
          <a href={museum.url} target="_blank" rel="noreferrer">
            馆藏记录 ↗
          </a>
        </div>
      </div>
    </main>
  )
}
export default withNotebook(changeJournal, Majiayao)
function Majiayao(session: Session) {
  const label = useCaseLabel('majiayao')
  const [journal, setJournal] = useState<Journal>(),
    [page, setPage] = useState<Page>(locationPage)
  const [modal, setModal] = useState<'manual' | 'credit' | null>(null),
    [error, setError] = useState('')
  const broadcast = useRef<BroadcastChannel | null>(null)
  function show(next: Journal) {
    setJournal((old) => (!old || next.entries.length >= old.entries.length ? next : old))
  }
  useEffect(() => {
    let live = true
    const sync = () => {
      readJournal()
        .then((j) => {
          if (live) show(j)
        })
        .catch(() => {
          if (live) setError('本机案卷读取失败，请刷新重试。')
        })
    }
    const route = () => {
      setPage(locationPage())
      setModal(null)
      window.scrollTo(0, 0)
    }
    const storage = (e: StorageEvent) => {
      if (e.key === key) sync()
    }
    window.addEventListener('hashchange', route)
    if (!session.temporary) window.addEventListener('storage', storage)
    if (!session.temporary && 'BroadcastChannel' in window) {
      broadcast.current = new BroadcastChannel(key)
      broadcast.current.onmessage = sync
    }
    sync()
    return () => {
      live = false
      window.removeEventListener('hashchange', route)
      window.removeEventListener('storage', storage)
      broadcast.current?.close()
    }
  }, [])
  const state = useMemo(() => (journal ? interpretJournal(journal) : null), [journal])
  async function act(action: Action) {
    try {
      const j = await writeAction(action)
      show(j)
      setError('')
      broadcast.current?.postMessage('saved')
    } catch {
      setError('本次操作未能写入本机案卷，请检查浏览器存储空间后重试。')
    }
  }
  return (
    <CaseLayout
      id="majiayao"
      page={page}
      onManual={() => setModal('manual')}
      onCredit={() => setModal('credit')}
    >
      <NotebookStatus session={session} error={error} ready={!!state} />
      {!state ? (
        !error && <main className="wrap loading">正在打开{label}…</main>
      ) : page === 'field' ? (
        <Field state={state} act={act} />
      ) : page === 'lab' ? (
        <Bench state={state} act={act} />
      ) : page === 'archive' ? (
        <Archive state={state} />
      ) : (
        <Home state={state} />
      )}
      {modal === 'credit' && (
        <Modal title={label + ' · 数据来源与署名'} onClose={() => setModal(null)}>
          <Credit />
        </Modal>
      )}
      {modal === 'manual' && (
        <Modal title="半山彩陶壶操作手册" onClose={() => setModal(null)}>
          <div className="mj-manual">
            <h3>从露头往外扫</h3>
            <p>
              用鼠标或手指按住土面来回清扫。移出土面即停笔，重新按下再继续。接近完成时，跟着虚线圈补刷，一笔能清理多个点。也可点「辅助清扫」，或聚焦土面后按空格。
            </p>
            <h3>登记，再提取</h3>
            <p>
              陶片完整显露后会打开标本观察窗。拖动查看断口、内壁和彩绘。回到探方登记位置后，提取陶片送入标本盘。
            </p>
            <h3>从标本盘取片</h3>
            <p>
              点击盘中标本，或把它拖到工作垫上。第一片点取后放在中央，再点一片会放在空位。
              从盘中拖入时只放置陶片，即使断口已经挨着，也要在台上再拖动一次试拼。
              选中陶片后点「放回标本盘」即可收好，已拼合的片组会一起取放。离开后再回来，台面仍保留上次的摆放。
            </p>
            <h3>转动陶片</h3>
            <p>
              选中陶片，点编号旁的「旋转」。拖红色 X 环前后翻，拖绿色 Y 环左右转，拖蓝色 Z 环在画面内旋转。点轴标后，用台面下方的 −15° 或 +15° 微调，也可翻面或摆正。点空白处或按 Esc 收起。
            </p>
            <h3>接上纹带与断口</h3>
            <p>
              把相配的断缘拖近，两条金线标出断口，半透明轮廓显示松手后的落位。右拖陶片可随视角转动，拖空白处环绕，滚轮缩放。
              已拼好的几块会一起移动。用键盘时先选标本，方向键移动，A / D、W / S、Q / E 转动，回车试拼。
            </p>
            <h3>回看器形</h3>
            <p>八片合拢后，拖动整壶绕看，切换接缝并对照馆藏原照。点「复查接缝」可把自己拼过的两片单独拿出来对照，不会拆散记录中的整壶。</p>
          </div>
        </Modal>
      )}
    </CaseLayout>
  )
}
