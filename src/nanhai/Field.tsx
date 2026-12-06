import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { useSurfaceDrag } from '../useSurfaceDrag'
import { assetRoot, finds, stations, stationFor, type Find } from './catalog'
import { type Act, type Survey } from './journal'
import { buildSurface, drawFind, drawSurface } from './scene'
import { brushSegment, coverage, height, targetCells, width, type Point } from './sediment'

export function FindArt({ find }: { find: Find }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 192, 132)
    drawFind(ctx, find.shape, 96, 68, find.shape === 'bottle' ? 0.69 : 0.78)
  }, [find])
  return <canvas ref={ref} width={192} height={132} className="nh-find-art" aria-hidden="true" />
}

function DigSurface({
  find,
  cells,
  recorded,
  act,
}: {
  find: Find
  cells: number[]
  recorded: boolean
  act: Act
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    tiles = useRef<ReturnType<typeof buildSurface> | null>(null)
  const last = useRef<Point | null>(null),
    stroke = useRef(new Set<number>())
  const uncommitted = useRef(new Set<number>())
  const [percent, setPercent] = useState(() => Math.round(100 * coverage(find.shape, cells)))
  function paint() {
    const ctx = ref.current?.getContext('2d')
    if (!ctx || !tiles.current) return
    const visible = [...new Set([...cells, ...uncommitted.current, ...stroke.current])]
    drawSurface(ctx, tiles.current, find, visible)
    setPercent(Math.round(100 * coverage(find.shape, visible)))
  }
  useLayoutEffect(() => {
    tiles.current = buildSurface(find)
    return () => {
      tiles.current = null
    }
  }, [find])
  useLayoutEffect(() => {
    for (const cell of cells) uncommitted.current.delete(cell)
    paint()
  }, [cells, find])
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * width) / rect.width,
      y: ((e.clientY - rect.top) * height) / rect.height,
    }
  }
  function sweep(p: Point) {
    const previous = last.current ?? p
    last.current = p
    const size = stroke.current.size
    for (const cell of brushSegment(previous, p)) stroke.current.add(cell)
    if (stroke.current.size !== size) paint()
  }
  function finish() {
    last.current = null
    const fresh = [...stroke.current].filter((c) => !cells.includes(c) && !uncommitted.current.has(c))
    stroke.current.clear()
    if (!fresh.length) return
    for (const c of fresh) uncommitted.current.add(c)
    void act({ type: 'brush', find: find.id, cells: fresh }).then((saved) => {
      if (saved) return
      for (const c of fresh) uncommitted.current.delete(c)
      paint()
    })
  }
  function assisted() {
    if (recorded || percent === 100) return
    const next = targetCells(find.shape).filter((c) => !cells.includes(c) && !uncommitted.current.has(c))
    for (const c of next.slice(0, Math.ceil(targetCells(find.shape).length / 5))) stroke.current.add(c)
    paint()
    finish()
  }
  const drag = useSurfaceDrag<HTMLCanvasElement>(
    (e) => {
      if (recorded) return false
      e.currentTarget.focus({ preventScroll: true })
      e.preventDefault()
      sweep(point(e))
      return true
    },
    (e) => sweep(point(e)),
    finish,
  )
  return (
    <div className="nh-workface">
      <div className="nh-instrument">
        <span>
          <i />
          {stationFor(find).title} · {find.code}
        </span>
        <span>教学清理面</span>
      </div>
      <canvas
        ref={ref}
        width={width}
        height={height}
        className="nh-sediment"
        tabIndex={0}
        aria-label={find.code + ' 海泥清理面'}
        aria-describedby="nh-brush-help"
        {...drag}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            assisted()
          }
        }}
      />
      <div className="nh-work-tools">
        <span id="nh-brush-help">
          <Icon name="brush" size={16} /> 按住拖动清泥，沿露头往外扫
        </span>
        <div>
          <small>{percent}%</small>
          <button className="nh-small" onClick={assisted} disabled={recorded || percent === 100}>
            辅助清理一笔
          </button>
        </div>
      </div>
      <div
        className="nh-progress"
        role="progressbar"
        aria-label="露头清理进度"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: percent + '%' }} />
      </div>
    </div>
  )
}

const stationPositions: Record<string, { left: string; top: string }> = {
  port: { left: '26%', top: '22%' },
  silt: { left: '76%', top: '83%' },
  c8: { left: '50%', top: '49%' },
  c11: { left: '70%', top: '42%' },
}
function SiteMap({ find, state }: { find: Find; state: Survey }) {
  const [photograph, setPhotograph] = useState(false)
  return (
    <section className="nh-chart">
      <header>
        <h2>{photograph ? '发掘原照' : '调查位置'}</h2>
        <button
          className="nh-small"
          aria-pressed={photograph}
          onClick={() => setPhotograph(!photograph)}
        >
          {photograph ? '返回位置图' : '对照原照'}
        </button>
      </header>
      {photograph ? (
        <figure className="nh-map-photo">
          <img src={assetRoot + 'hull.webp'} alt="船体俯视原图，木隔板间露出船货" />
          <figcaption>红点为研究者的取样处。Wang 等，图 2。</figcaption>
        </figure>
      ) : (
        <div className="nh-chart-surface" aria-label="沉船调查位置图">
          <div className="nh-hull-outline">
            <div />
          </div>
          {stations.map((st) => {
            const options = finds.filter((f) => f.station === st.id)
            const selected = st.id === find.station
            const next = selected
              ? find
              : (options.find((f) => !state.records.includes(f.id)) ?? options[0])
            return (
              <a
                key={st.id}
                href={'#field/' + next.id}
                className={'nh-map-pin' + (selected ? ' selected' : '')}
                aria-current={selected ? 'location' : undefined}
                style={stationPositions[st.id]}
                aria-label={'前往' + st.title}
              >
                <i />
                {st.title}
              </a>
            )
          })}
          <small className="nh-map-key">舱位示意</small>
        </div>
      )}
    </section>
  )
}
const empty: number[] = []
export function Field({ find, state, act }: { find: Find; state: Survey; act: Act }) {
  const station = stationFor(find),
    cells = state.cleared[find.id] ?? empty
  const recorded = state.records.includes(find.id),
    exposed = coverage(find.shape, cells) === 1
  const next = finds.find((f) => f.id !== find.id && !state.records.includes(f.id))
  return (
    <main className="wrap nh-main nh-field">
      <header className="nh-heading">
        <div>
          <p className="nh-overline">南海Ⅰ号 / 馆内发掘</p>
          <h1>馆内沉船发掘</h1>
        </div>
        <div className="nh-actions">
          <a className="nh-text-link" href="#dive">
            <Icon name="compass" size={16} /> 返回第一人称海底调查
          </a>
          <span className="nh-count">
            原位登记{' '}
            <b>
              {state.records.length} / {finds.length}
            </b>
          </span>
        </div>
      </header>
      <div className="nh-two">
        <DigSurface key={find.id} find={find} cells={cells} recorded={recorded} act={act} />
        <div className="nh-column">
          <SiteMap find={find} state={state} />
          <aside className="nh-panel nh-field-notes">
            <span className="nh-overline">当前调查位置</span>
            <h2>{station.title}</h2>
            <p>{station.clue}</p>
            <div className="nh-find-list" aria-label="本区观察位">
              {finds
                .filter((f) => f.station === station.id)
                .map((f) => (
                  <a key={f.id} href={'#field/' + f.id} aria-current={f === find ? 'true' : undefined}>
                    <b>{f.code}</b>
                    <span>{state.records.includes(f.id) ? f.title : f.lead}</span>
                    {state.records.includes(f.id) && <Icon name="check" size={14} />}
                  </a>
                ))}
            </div>
            <div className="nh-field-entry" aria-live="polite">
              <h3>{exposed ? find.title : '露头观察'}</h3>
              <p>
                {exposed
                  ? find.observation
                  : '沿露出的部分移动刷子。看清遗物与周围泥层或船板的关系后，就能登记这个位置。'}
              </p>
              <button
                className="nh-primary"
                disabled={!exposed || recorded}
                onClick={() => void act({ type: 'record', find: find.id })}
              >
                <Icon name={recorded ? 'check' : 'pin'} size={17} />
                {recorded ? '已登记原位' : '登记原位'}
              </button>
            </div>
            {recorded && (
              <div className="nh-next">
                {next && (
                  <a href={'#field/' + next.id}>
                    调查下一处露头 <Icon name="arrow" size={15} />
                  </a>
                )}
                <a href={'#lab/' + (find.station.startsWith('c') ? 'cargo' : 'time')}>
                  带记录去研究台 <Icon name="arrow" size={15} />
                </a>
              </div>
            )}
            <p className="nh-fine">观察编号与清理面的器形、件数、摆位均为教学设定。</p>
          </aside>
        </div>
      </div>
    </main>
  )
}
