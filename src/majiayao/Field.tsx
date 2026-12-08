import { useEffect, useRef, useState } from 'react'
import { Button, Modal } from '../ui'
import { Icon } from '../icons'
import { useCaseLabel } from '../caseCatalog'
import { exposurePercent, guidedTrail, initialDepth, strokeField, type Sample } from '../excavation/brush'
import { guideMark, makeTeachingBed, WORLD_H, WORLD_W } from '../excavation/closeupPaint'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { FieldCameraFrame, useFieldCamera, type GroundCamera } from '../excavation/FieldCamera'
import { fieldOrder, museum, pieces } from './catalog'
import { type Action, type State } from './journal'
import { fieldView } from './vessel'
import { paintedAtlas, makeRenderer } from './render'
import { Inspection } from './ModelView'
import { SurveyMap, surveyPositions } from './SurveyMap'

export type Game = { state: State; act: (action: Action) => Promise<void> }
let plateRenderer: { canvas: HTMLCanvasElement; scene: ReturnType<typeof makeRenderer> } | undefined
async function bedFor(id: number) {
  const atlas = await paintedAtlas()
  if (!plateRenderer) {
    const canvas = document.createElement('canvas')
    canvas.width = WORLD_W
    canvas.height = WORLD_H
    plateRenderer = { canvas, scene: makeRenderer(canvas, atlas) }
  }
  plateRenderer.scene.draw({ camera: fieldView(id), parts: [{ ids: [id] }] })
  const ceramic = document.createElement('canvas')
  ceramic.width = WORLD_W
  ceramic.height = WORLD_H
  ceramic.getContext('2d')!.drawImage(plateRenderer.canvas, 0, 0)
  return makeTeachingBed(pieces[id].id, ceramic, { x: 0, y: 0, w: 1, h: 1 })
}
function Dig({ id, state, act, inspect, camera }: { id: number; inspect: () => void; camera: GroundCamera } & Game) {
  const surface = fieldView(id).surface,
    f = state.finds[id]
  const { painted, unavailable, moving } = camera
  const spotId = pieces[id].id
  const [live, setLive] = useState(() => f.depth ?? initialDepth(surface))
  const current = useRef(live),
    stroke = useRef<{ base: Uint8Array; path: Sample[] } | null>(null)
  const [bed, setBed] = useState<Awaited<ReturnType<typeof bedFor>>>(),
    [error, setError] = useState('')
  const [zoom, setZoom] = useState(1),
    canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 900, h: 600 })
  useEffect(() => {
    const el = canvas.current!
    const observer = new ResizeObserver(() => {
      const density = Math.min(devicePixelRatio, 1.4)
      const w = Math.max(1, Math.round(el.clientWidth * density)),
        h = Math.max(1, Math.round(el.clientHeight * density))
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const [refresh, setRefresh] = useState(0)
  const exposed = exposurePercent(live, surface)
  const lastRevealed = useRef(f.exposed === 100)
  useEffect(() => {
    let active = true
    bedFor(id)
      .then((v) => {
        if (active) setBed(v)
      })
      .catch(() => {
        if (active) {
          setError('土面材质未能读取。')
          unavailable(spotId)
        }
      })
    return () => {
      active = false
    }
  }, [id, refresh, spotId, unavailable])
  useEffect(() => {
    if (!f.depth) return
    const merged = current.current.map((n, i) => Math.max(n, f.depth![i]))
    current.current = merged
    setLive(merged)
  }, [f.depth])
  useEffect(() => {
    if (f.exposed === 100 && !lastRevealed.current && !f.lifted) {
      lastRevealed.current = true
      inspect()
    }
  }, [f.exposed, f.lifted, inspect])
  useEffect(() => {
    const el = canvas.current,
      ctx = el?.getContext('2d')
    if (!bed || !el || !ctx) return
    ctx.save()
    const scale = Math.max(el.width / WORLD_W, el.height / WORLD_H) * zoom
    ctx.setTransform(scale, 0, 0, scale, (el.width - WORLD_W * scale) / 2, (el.height - WORLD_H * scale) / 2)
    bed.paint(ctx, live, f.lifted)
    if (exposed < 3 && !f.lifted) guideMark(ctx, surface)
    ctx.restore()
    painted(spotId, el)
  }, [live, bed, zoom, f.lifted, size, exposed, surface, spotId, painted])
  function sample(x: number, y: number): Sample {
    const el = canvas.current!,
      r = el.getBoundingClientRect()
    const scale = Math.max(el.width / WORLD_W, el.height / WORLD_H) * zoom
    const bound = (v: number) => Math.max(0, Math.min(1, v))
    return [
      bound(0.5 + (((x - r.left) / r.width - 0.5) * el.width) / scale / WORLD_W),
      bound(0.5 + (((y - r.top) / r.height - 0.5) * el.height) / scale / WORLD_H),
    ]
  }
  function preview(value: Uint8Array) {
    current.current = value
    setLive(value)
  }
  function flush() {
    const g = stroke.current
    stroke.current = null
    if (g) void act({ type: 'sweep', id, paths: [g.path] })
  }
  const pointer = useSurfaceDrag<HTMLCanvasElement>(
    (e) => {
      if (!bed || f.lifted || exposed === 100) return false
      e.currentTarget.focus({ preventScroll: true })
      const path = [sample(e.clientX, e.clientY)],
        base = current.current
      stroke.current = { base, path }
      preview(strokeField(base, path, 'broad'))
      return true
    },
    (e) => {
      let g = stroke.current
      if (!g) return
      const point = sample(e.clientX, e.clientY),
        last = g.path[g.path.length - 1]
      if (Math.hypot(last[0] - point[0], last[1] - point[1]) < 0.002) return
      if (g.path.length >= 220) {
        flush()
        g = { base: current.current, path: [last] }
        stroke.current = g
      }
      g.path.push(point)
      preview(strokeField(g.base, g.path, 'broad'))
    },
    flush,
  )
  function assist() {
    if (!bed || f.lifted || exposed === 100) return
    const paths: Sample[][] = []
    let depth = current.current
    for (let i = 0; i < 4 && exposurePercent(depth, surface) < 100; i++) {
      const path = guidedTrail(depth, surface)
      paths.push(path)
      depth = strokeField(depth, path, 'broad')
    }
    preview(depth)
    void act({ type: 'sweep', id, paths })
  }
  return (
    <section className="mj-field-stage">
      <div className="mj-viewport">
        <canvas
          ref={canvas}
          width={size.w}
          height={size.h}
          tabIndex={0}
          aria-label="半山探方清扫土面"
          data-ready={!!bed && !moving}
          {...pointer}
          onKeyDown={(e) => {
            if (e.code === 'Space') {
              e.preventDefault()
              if (!e.repeat) assist()
            }
          }}
        />
        <span className="mj-coordinate">
          {pieces[id].grid} <i /> {pieces[id].id}
        </span>
        <div className="mj-zoom">
          <button
            aria-label="缩小土面"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
          >
            −
          </button>
          <span>{zoom}×</span>
          <button
            aria-label="放大土面"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => Math.min(2, z + 0.5))}
          >
            ＋
          </button>
        </div>
        {!bed && (
          <span className="mj-load">
            {error ? (
              <button
                onClick={() => {
                  setError('')
                  setRefresh((n) => n + 1)
                }}
              >
                {error} 重新读取
              </button>
            ) : (
              '正在载入土面…'
            )}
          </span>
        )}
      </div>
      <div className="mj-digbar">
        <span>
          <Icon name="brush" />
          {f.lifted ? '标本已取出' : '陶面出露'} <b>{exposed}%</b>
        </span>
        <progress aria-label="陶面出露" value={exposed} max={100} />
        <button disabled={!bed || exposed === 100} onClick={assist}>
          辅助清扫
        </button>
      </div>
    </section>
  )
}
export function Field({ state, act }: Game) {
  const label = useCaseLabel('majiayao')
  const nextPoint =
    fieldOrder.find((i) => state.finds[i].exposed > 0 && !state.finds[i].lifted) ??
    fieldOrder.find((i) => !state.finds[i].lifted) ??
    fieldOrder[0]
  const [id, setId] = useState(() => {
    const param = new URLSearchParams(location.search).get('spot'),
      index = pieces.findIndex((p) => p.id === param)
    return index >= 0 ? index : nextPoint
  })
  const [modal, setModal] = useState<'inspect' | 'pit' | null>(null)
  const [angle, turn] = useState(1.21)
  const camera = useFieldCamera()
  const piece = pieces[id],
    find = state.finds[id],
    taken = state.finds.filter((f) => f.lifted).length
  function select(i: number) {
    if (i !== id) camera.travel(pieces[i].id, surveyPositions[id], surveyPositions[i], angle)
    const url = new URL(location.href)
    url.searchParams.set('spot', pieces[i].id)
    history.replaceState(null, '', url)
    setId(i)
    setModal(null)
  }
  return (
    <main className="wrap mj-main">
      <div className="mj-heading">
        <div>
          <span className="mj-kicker">{label} / 发掘现场</span>
          <h1>半山彩陶教学探方</h1>
        </div>
        <button className="mj-outline" onClick={() => setModal('pit')}>
          <Icon name="book" />
          探方说明
        </button>
      </div>
      <div className="mj-columns">
        <div>
          <FieldCameraFrame camera={camera}>
            <Dig key={id} id={id} state={state} act={act} camera={camera} inspect={() => setModal('inspect')} />
          </FieldCameraFrame>
          <p className="mj-instruction">按住左键，沿露出的陶面向外轻扫。松开或离开土面即可停笔。</p>
        </div>
        <aside className="mj-aside">
          <SurveyMap finds={state.finds} selected={id} select={select} angle={angle} turn={turn} />
          <div className="mj-panel mj-find">
            <small className="mj-kicker">
              {piece.id} · {piece.grid}
            </small>
            <h2>{find.exposed === 100 ? piece.name : '陶片露头'}</h2>
            <p>
              {find.exposed === 100 ? piece.lesson : '先保留边缘周围的土，顺着已经显露的一小段陶面判断轮廓。'}
            </p>
            {find.exposed === 100 && (
              <button className="mj-text-btn" onClick={() => setModal('inspect')}>
                查看陶片 3D 模型 <Icon name="chevron" size={15} />
              </button>
            )}
            {find.record ? (
              <p className="mj-record">
                <Icon name="pin" size={15} /> 已登记 {find.record.grid} · 模拟埋深 {find.record.depth} cm
              </p>
            ) : (
              <Button
                icon="pin"
                disabled={find.exposed !== 100}
                onClick={() => void act({ type: 'record', id })}
              >
                登记出土位置
              </Button>
            )}
            {find.record && !find.lifted && (
              <Button icon="box" onClick={() => void act({ type: 'lift', id, toTray: true })}>
                提取陶片
              </Button>
            )}
            {find.lifted && taken < 8 && (
              <Button icon="compass" onClick={() => select(nextPoint)}>
                前往下一探点
              </Button>
            )}
            {taken > 0 && (
              <a className="mj-text-btn" href="#lab">
                前往拼合台 <Icon name="chevron" size={15} />
              </a>
            )}
          </div>
        </aside>
      </div>
      <section className="mj-method">
        <h2>为什么要在取出陶片前记下位置？</h2>
        <p>
          {piece.grid} 是当前探点的格号，标出陶片在平面上的位置。埋深是从基准面量到陶片的垂直距离，用同一个基准才能比较两片的高低。
          把格号、埋深和标本号记在一起，即使两块陶片后来在桌上拼到了一起，你仍能在案卷里分清它们各自来自哪里。本探方的格位与埋深均为模拟。
        </p>
      </section>
      {modal === 'inspect' && (
        <Modal title={piece.id + ' · ' + piece.name} onClose={() => setModal(null)}>
          <Inspection key={id} id={id}>
            <p>{piece.lesson}</p>
            {!find.record && <p>看完回到探方，先登记这片陶片的出土位置，再提取。</p>}
          </Inspection>
          <Button onClick={() => setModal(null)}>返回探方</Button>
        </Modal>
      )}
      {modal === 'pit' && (
        <Modal title="怎样读这个探方" onClose={() => setModal(null)}>
          <p>网格把位置分成小单元。点选格位、逐笔清土，在提取前登记，案卷就能保留每片陶片与原处的联系。</p>
          <p>
            本探方设置了八个模拟出土点，练习记录位置与观察断口。网格和埋深由课程设计；器物原型见大都会艺术博物馆藏品
            1992.165.9。
          </p>
            <p>绕看馆藏照片，两只环耳分别贴在器腹两侧。沿黑彩弧线追到下一片，再检查器壁弧度与断面形状，可用三条线索核对一次拼合。</p>
            <a className="mj-text-btn" href={museum.url} target="_blank" rel="noreferrer">查看馆方记录与原照 ↗</a>
        </Modal>
      )}
    </main>
  )
}
