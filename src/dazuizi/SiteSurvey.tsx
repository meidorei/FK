import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { exposurePercent, guidedTrail, type Sample } from '../excavation/brush'
import { Icon } from '../icons'
import { Button, Modal } from '../ui'
import { accessibleLocus, depthOf, emptyDig, revealed, type DigBook } from './digRecord'
import { FindSources, SourceLink } from './FindSources'
import {
  atlas,
  buildingReading,
  byId,
  evidenceFor,
  loci,
  portableFind,
  titleOf,
  type Area,
  type Locus,
} from './landscape'
import type { Observation, Survey } from './record'
import { SiteCanvas, type SiteView } from './SiteCanvas'
import { HouseBrowser, type HouseTopic } from './HouseBrowser'
import { hasHouseModel } from './siteMesh'
import { labLink } from './specimens'
import { studyLink } from './siteRoutes'
import { RoomViews } from './RoomViews'
import type { useNoteDrafts } from './useNoteDrafts'
import './siteSurvey.css'

type Save = (action: Observation) => Promise<Survey | undefined>
type NoteDrafts = ReturnType<typeof useNoteDrafts>
const visit = (l: Locus) => {
  location.hash = 'settlement/' + l.id
}
const overview = (area: Area, view: SiteView = 'plan') => {
  location.hash = (area === 2 ? 'settlement/II' : 'home') + (view === 'plan' ? '' : '/' + view)
}

function Directory({
  area,
  book,
  pick,
  close,
}: {
  area: Area
  book: DigBook
  pick: (l: Locus) => void
  close: () => void
}) {
  const [tab, setTab] = useState(area)
  return (
    <Modal wide title="发掘地点索引" onClose={close}>
      <div className="site-switch">
        <button aria-pressed={tab === 1} onClick={() => setTab(1)}>
          Ⅰ 区
        </button>
        <button aria-pressed={tab === 2} onClick={() => setTab(2)}>
          Ⅱ 区
        </button>
      </div>
      {['F', 'H', 'W'].map((prefix, i) => {
        const group = loci.filter((l) => l.area === tab && l.id.startsWith(prefix))
        return (
          group.length > 0 && (
            <section key={prefix} className="site-index-section">
              <h3>
                {['房址', '坑迹', '石块带'][i]} <small>{group.length}</small>
              </h3>
              <div className="site-index-grid">
                {group.map((l) => (
                  <button
                    key={l.id}
                    className={book.soil[l.id] ? 'touched' : ''}
                    onClick={() => pick(l)}
                    aria-label={'前往 ' + titleOf(l)}
                  >
                    {titleOf(l)}
                    {book.discoveries.some((id) => id.startsWith(l.id + '/')) ? ' ✓' : l.under ? ' ↓' : ''}
                  </button>
                ))}
              </div>
            </section>
          )
        )
      })}
      <p className="site-muted">↓ 表示有上层遗迹。两区的位置分别依据总图的主图和局部图。</p>
    </Modal>
  )
}
export function DigNotes({
  book,
  save,
  noteDrafts,
  initialScope,
  focusTarget,
}: {
  book: DigBook
  save: Save
  noteDrafts: NoteDrafts
  initialScope?: string
  focusTarget?: 'entry' | 'write'
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const entry = useRef<HTMLElement>(null)
  useEffect(() => {
    if (focusTarget) (focusTarget === 'entry' ? entry.current : heading.current)?.focus()
  }, [focusTarget])
  const recorded = [...new Set(book.discoveries.map((key) => key.split('/')[0]))]
  const { drafts, edit, saved, pageOnly } = noteDrafts
  const [scope, setScope] = useState(() => initialScope ??
    (recorded.length === 1 && !drafts.site && !book.hypotheses.site ? recorded[0] : 'site'))
  const [outcome, setOutcome] = useState<{ scope: string; success: boolean }>()
  const [copyFrom, setCopyFrom] = useState<string>()
  const draft = drafts[scope]
  const current = draft ?? book.hypotheses[scope]
  const citations = current?.citations.filter((id) => book.discoveries.includes(id)) ?? []
  const text = current?.text ?? ''
  const missing = !citations.length ? '先勾选至少一条原位发现。' : !text.trim() ? '请写下你的判断。' : ''
  const failed = outcome?.scope === scope && !outcome.success
  const draftHint = pageOnly ? '草稿仅保留在本页，刷新后会丢失。' : '草稿按范围保留，保存后才会入卷。'
  const source = copyFrom && drafts[copyFrom]
  const scopeName = (id: string) => id === 'site' ? '整片大嘴子遗址' : titleOf(byId.get(id)!)
  function update(value: string, refs: string[]) {
    edit(scope, { text: value, citations: refs })
    setOutcome(undefined)
  }
  function changeScope(value: string) {
    setCopyFrom(draft && (text.trim() || citations.length) ? scope : undefined)
    setScope(value)
    setOutcome(undefined)
  }
  async function submit() {
    const result = await save({ kind: 'site-interpretation', locus: scope, text, citations })
    const filed = result?.dig?.hypotheses[scope]
    const success = filed?.text === text.trim() && filed.citations.length === citations.length
      && filed.citations.every((citation, i) => citation === citations[i])
    if (success) saved(scope, draft)
    setOutcome({ scope, success })
  }
  return (
    <section className="site-notes">
      <h2 ref={heading} tabIndex={-1}>我的用途推测</h2>
      {!book.discoveries.length ? (
        <p>在现场清理一处痕迹，登记发现后，就可以引用它写下第一条判断。</p>
      ) : (
        <>
          <label>
            解释的范围
            <select value={scope} onChange={(e) => changeScope(e.target.value)}>
              {[...new Set(['site', ...recorded, ...(initialScope ? [initialScope] : [])])].map((id) => (
                <option key={id} value={id}>
                  {scopeName(id)}{drafts[id] ? ' · 有草稿' : ''}
                </option>
              ))}
            </select>
          </label>
          {copyFrom && source && !current && (
            <p className="site-copy">
              已保留「{scopeName(copyFrom)}」的草稿。
              <button type="button" onClick={() => update(source.text, source.citations)}>
                复制文字和引用到这里
              </button>
            </p>
          )}
          <fieldset>
            <legend>引用亲手登记的发现</legend>
            {book.discoveries.map((id) => {
              const f = evidenceFor(id)
              if (!f) return null
              return (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={citations.includes(id)}
                    onChange={(e) => update(text, e.target.checked ? [...citations, id] : citations.filter((x) => x !== id))}
                  />
                  <b>{titleOf(byId.get(id.split('/')[0])!)}</b> {f.title}
                  {book.observations?.[id] && (
                    <small className="site-cited-observation">{book.observations[id]}</small>
                  )}
                </label>
              )
            })}
          </fieldset>
          <label>
            这些发现让你怎样解释这里？
            <textarea
              value={text}
              maxLength={600}
              rows={3}
              placeholder="写下你的判断、依据，或还想去哪里验证。"
              onChange={(e) => update(e.target.value, citations)}
            />
          </label>
          <div className="site-note-actions">
            <Button icon="save" disabled={!!missing} onClick={submit}>保存用途推测</Button>
            {failed ? (
              <p role="alert">未能入卷，文字和勾选还在本页。请检查存储权限和剩余空间，再点保存。</p>
            ) : (
              <p role="status">
                {missing || (draft ? draftHint : outcome?.scope === scope ? '已保存，可随新发现修订。' : '')}
              </p>
            )}
          </div>
        </>
      )}
      {Object.entries(book.hypotheses).length > 0 && (
        <div className="site-previous">
          {Object.entries(book.hypotheses).map(([id, n]) => (
            <article key={id} ref={id === 'F3' ? entry : undefined} tabIndex={-1}>
              <button onClick={() => changeScope(id)}>
                {id === 'site' ? '整片遗址' : titleOf(byId.get(id)!)} · 修订
              </button>
              <p>{n.text}</p>
              <small>
                {n.citations.map((k) => k.split('/')[0] + ' ' + evidenceFor(k)?.title).join('、')}
              </small>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
export function SiteSurvey({
  guide,
  noteDrafts,
  requested,
  initialClue,
  buildingClue,
  areaView,
  area,
  survey,
  save,
  sources,
}: {
  guide: ReactNode
  noteDrafts: NoteDrafts
  requested?: Locus
  initialClue?: string
  buildingClue?: string
  areaView?: string
  area: Area
  survey: Survey
  save: Save
  sources: () => void
}) {
  const book = survey.dig ?? emptyDig,
    focus = requested ? accessibleLocus(book, requested) : undefined
  const activeArea = focus?.area ?? area
  const wideView: SiteView = areaView === 'buildings' || areaView === 'surface' ? areaView : 'plan'
  const building = !!focus && requested === focus && initialClue === 'building' && hasHouseModel(focus)
  const reading = building && focus ? buildingReading(focus) : undefined
  const view: SiteView = focus ? (building ? 'buildings' : 'surface') : wideView
  const lastWide = useRef<SiteView>(wideView)
  useEffect(() => {
    if (!focus) lastWide.current = wideView
  }, [focus, wideView])
  const [topic, setTopic] = useState<HouseTopic>('全部房址'),
    [highlight, onHighlight] = useState<string>()
  useEffect(() => {
    setTopic('全部房址')
    onHighlight(undefined)
  }, [activeArea])
  const [dir, setDir] = useState(false),
    [notes, setNotes] = useState(false)
  const entryClue = building ? buildingClue : initialClue
  const [clue, setClue] = useState(entryClue ?? ''),
    [changed, setChanged] = useState('')
  const lastClues = useRef(new Map<string, string>())
  const feature = focus?.features.find((f) => f.key === clue) ?? focus?.features[0]
  const depth = useMemo(() => depthOf(focus ? book.soil[focus.id] : undefined), [focus, book.soil])
  const recorded = !!focus && !!feature && book.discoveries.includes(focus.id + '/' + feature.key),
    known = recorded || (!!feature && revealed(depth, feature))
  const children = focus ? loci.filter((l) => l.under === focus.id) : []
  const currentSite = useRef(focus?.id)
  useLayoutEffect(() => {
    currentSite.current = focus?.id
  }, [focus])
  function selectClue(key: string) {
    setClue(key)
    if (!focus) return
    lastClues.current.set(focus.id, key)
    if (focus === requested && !building && !location.hash.includes('/building'))
      history.replaceState(history.state, '', '#settlement/' + focus.id + '/' + key)
  }
  function returnToSoil(l: Locus) {
    const key = feature && feature.key !== l.features[0].key ? '/' + feature.key : ''
    location.hash = 'settlement/' + l.id + key
  }
  async function sweep(l: Locus, path: Sample[]) {
    const old = depthOf(book.soil[l.id])
    const saved = await save({ kind: 'brush-site', locus: l.id, path })
    if (!saved?.dig || currentSite.current !== l.id) return
    const next = depthOf(saved.dig.soil[l.id])
    const exposed = l.features.filter((f) => !revealed(old, f) && revealed(next, f))
    const found = exposed.find((f) => f.key === feature?.key) ?? exposed[0]
    if (found) {
      selectClue(found.key)
      setChanged('刷出了' + found.title + '，现在可以登记位置。')
    }
  }
  useEffect(() => {
    const key =
      focus && focus === requested && focus.features.some((f) => f.key === entryClue) ? entryClue : undefined
    if (focus && key) lastClues.current.set(focus.id, key)
    setClue(key ?? (focus ? lastClues.current.get(focus.id) : undefined) ?? '')
    setNotes(false)
    setChanged('')
  }, [focus, requested, entryClue, activeArea])
  function pick(l: Locus) {
    setDir(false)
    onHighlight(undefined)
    visit(l)
  }
  async function register() {
    if (!focus || !feature) return
    const s = await save({ kind: 'register-find', locus: focus.id, feature: feature.key })
    if (s?.dig?.discoveries.includes(focus.id + '/' + feature.key)) setChanged(feature.title + '已记入案卷。')
  }
  return (
    <section className="site-survey" aria-label="大嘴子遗址全景调查">
      <header className="site-title">
        <div>
          <div className="eyebrow">辽东半岛　/　青铜时代</div>
          <h1>
            {focus ? (
              <>
                <span>{titleOf(focus)}</span> {building ? '房屋结构' : '原位清理'}
              </>
            ) : (
              '大嘴子遗址'
            )}
          </h1>
        </div>
        <div className="site-entries">
          {!focus && <a href={studyLink('houses')}><Icon name="book" size={16} />聚落专题 · 4 项</a>}
          <button className="site-directory" onClick={() => setDir(true)}>
            <Icon name="layers" size={17} />
            地点索引 <strong>39 座房址</strong>
          </button>
        </div>
      </header>
      {guide}
      {focus?.id === 'F3' && <RoomViews active="field" />}
      <div className="site-work">
        <div className="site-viewport">
          <div className="site-map-nav">
            {focus ? (
              <button onClick={() => overview(activeArea, lastWide.current)}>← 返回遗址全景</button>
            ) : (
              <div className="site-switch" aria-label="发掘区域">
                <button
                  aria-label="Ⅰ 区 · 主发掘区"
                  aria-pressed={activeArea === 1}
                  onClick={() => overview(1, wideView)}
                >
                  Ⅰ 区 · 主发掘区 <small>36 座</small>
                </button>
                <button
                  aria-label="Ⅱ 区 · 局部图"
                  aria-pressed={activeArea === 2}
                  onClick={() => overview(2, wideView)}
                >
                  Ⅱ 区 · 局部图 <small>3 座</small>
                </button>
              </div>
            )}
            {!focus ? (
              <div className="site-switch house-views" role="group" aria-label="全景显示方式">
                {(
                  [
                    ['plan', '房址分布'],
                    ['buildings', '建筑示意'],
                    ['surface', '地表痕迹'],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} aria-pressed={view === key} onClick={() => overview(activeArea, key)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : focus.id !== 'F3' && hasHouseModel(focus) ? (
              <div className="site-switch" role="group" aria-label="房址视图">
                <button aria-pressed={!building} onClick={() => returnToSoil(focus)}>
                  原位清理
                </button>
                <button
                  aria-pressed={building}
                  onClick={() => {
                    location.hash =
                      'settlement/' +
                      focus.id +
                      '/building' +
                      (feature && feature.key !== focus.features[0].key ? '/' + feature.key : '')
                  }}
                >
                  房屋结构
                </button>
              </div>
            ) : (
              <span>原位观察</span>
            )}
          </div>
          <SiteCanvas
            area={activeArea}
            focus={focus}
            book={book}
            feature={feature}
            view={view}
            topic={topic}
            highlight={highlight}
            onHighlight={onHighlight}
            onPick={pick}
            onBrush={(l, path) => void sweep(l, path)}
            onInspect={(f, point) => {
              selectClue(f.key)
              setChanged('')
              if (focus && portableFind(f.key))
                location.hash = labLink(focus.id + '/' + f.key) + (f.key === 'grain' ? '/' + (point + 1) : '')
            }}
            onOverview={() => overview(activeArea, lastWide.current)}
          />
          <div className="site-caption">
            <span>
              <i />
              {view === 'buildings'
                ? '建筑示意 · 各房址有先后，柱高与局部屋面为推测'
                : focus
                  ? '按住拖动清土 · 目标圈指向当前线索'
                  : view === 'plan'
                    ? '发掘图叠加 · 虚线为下层房址 · 点轮廓开挖'
                    : '点地表痕迹靠近 · 拖动旋转 · 滚轮缩放'}
            </span>
            <small>
              {building ? '门道与柱位依记录示意' : focus ? '教学摆位 · 小件放大显示' : '海岸与地形为教学示意'}
            </small>
          </div>
        </div>
        <aside className="site-side" aria-label={focus ? '现场观察' : '全景调查手记'}>
          {!focus ? (
            <HouseBrowser
              area={activeArea}
              book={book}
              topic={topic}
              setTopic={setTopic}
              highlight={highlight}
              onHighlight={onHighlight}
              pick={pick}
            />
          ) : reading ? (
            <div className="house-reading">
              <div className="site-side-kicker">
                <Icon name="layers" size={17} />
                {focus.id} · 建筑示意
              </div>
              <h2>从遗迹读房屋</h2>
              <p>{reading.question}</p>
              <h3>发掘记录</h3>
              <p>{reading.record}</p>
              <small>房基和留存的结构参照分房记录。柱高、梁架和局部屋面为教学推演。</small>
              <div className="dz-find-sources">
                <SourceLink id="report-1987">大连市文物考古研究所 · 原报告书目</SourceLink>
                <a href={focus.source} target="_blank" rel="noreferrer">
                  {focus.source === atlas.map ? '发掘总图 · 遗迹位置' : '分房图录 · ' + focus.id + ' 建筑记录'} ↗
                </a>
              </div>
              <Button icon="brush" onClick={() => returnToSoil(focus)}>
                回到原位清理
              </Button>
            </div>
          ) : (
            feature && (
              <>
                <div className="site-side-kicker">
                  <Icon name="brush" size={17} />
                  <span>第 {activeArea === 1 ? 'Ⅰ' : 'Ⅱ'} 发掘区</span>
                </div>
                <h2>{known ? feature.title : '辨认地表痕迹'}</h2>
                {requested !== focus && requested && (
                  <p className="site-layer-message">
                    {titleOf(requested)} 位于下方，先登记 {focus.id} 的边界。
                  </p>
                )}
                <div className="site-clues" role="group" aria-label="现场线索">
                  {focus.features.map((f) => {
                    const filed = book.discoveries.includes(focus.id + '/' + f.key)
                    return (
                      <button
                        aria-pressed={feature === f}
                        key={f.key}
                        onClick={() => {
                          selectClue(f.key)
                          setChanged('')
                        }}
                      >
                        {filed ? f.title + ' ✓' : f.clue}
                      </button>
                    )
                  })}
                </div>
                <p>
                  {known
                    ? feature.detail
                    : feature.key === 'wall'
                      ? '沿石头排列的方向向两端清土，留意石块带在哪里中断。'
                      : '从圈出的地方下刷。顺着痕迹移动，边缘与周围填土的差别会逐渐清楚。'}
                </p>
                <div className="site-meter">
                  <span>这处痕迹的揭露程度</span>
                  <b>{exposurePercent(depth, feature.surface)}%</b>
                  <progress max={100} value={exposurePercent(depth, feature.surface)} />
                </div>
                <div className="site-dig-actions">
                  {!recorded && (
                    <Button
                      icon={known ? 'pin' : 'brush'}
                      onClick={
                        known
                          ? register
                          : () =>
                              void save({
                                kind: 'brush-site',
                                locus: focus.id,
                                path: guidedTrail(depth, feature.surface),
                              })
                      }
                    >
                      {known ? '登记原位发现' : '沿线索清理一笔'}
                    </Button>
                  )}
                  {recorded && (
                    <span className="site-filed">
                      <Icon name="check" size={15} />
                      已登记原位发现
                    </span>
                  )}
                  {known && exposurePercent(depth, feature.surface) < 100 && (
                    <button
                      className="site-text-action"
                      onClick={() =>
                        void save({
                          kind: 'brush-site',
                          locus: focus.id,
                          path: guidedTrail(depth, feature.surface),
                        })
                      }
                    >
                      沿痕迹继续清土
                    </button>
                  )}
                  {known && portableFind(feature.key) && (
                    <a className="site-text-action" href={labLink(focus.id + '/' + feature.key)}>
                      拿到文物台观察 <Icon name="chevron" size={14} />
                    </a>
                  )}
                  {recorded && ['F34', 'F35', 'F11', 'WA', 'WB'].includes(focus.id) && (
                    <a
                      className="site-text-action site-study-link"
                      href={studyLink(focus.id === 'F11' ? 'fishing' : focus.id.startsWith('W') ? 'walls' : 'houses')}
                    >
                      对照相关发掘资料 →
                    </a>
                  )}
                  {known && <FindSources locus={focus} feature={feature} />}
                </div>
                {children.length > 0 &&
                  book.discoveries.includes(focus.id + '/outline') &&
                  children.map((child) => (
                    <button key={child.id} className="site-lower" onClick={() => pick(child)}>
                      <Icon name="layers" size={16} />
                      向下清理 {child.id} →
                    </button>
                  ))}
                {focus.under && (
                  <button className="site-text-action" onClick={() => pick(byId.get(focus.under!)!)}>
                    回看上层 {focus.under}
                  </button>
                )}
                {recorded && focus.neighbor && (
                  <button className="site-text-action" onClick={() => pick(byId.get(focus.neighbor!)!)}>
                    到 {titleOf(byId.get(focus.neighbor)!)} 对照边界 <Icon name="arrow" size={15} />
                  </button>
                )}
                {changed && (
                  <small className="site-muted" role="status">
                    {changed}
                  </small>
                )}
              </>
            )
          )}
        </aside>
      </div>
      <div className="site-ledger">
        <div>
          <Icon name="book" size={17} />
          <b>调查手记</b>
          <span>
            已清理 {Object.keys(book.soil).length} 处　·　登记 {book.discoveries.length} 条发现
          </span>
        </div>
        <button onClick={() => setNotes(true)}>
          写下用途推测 <Icon name="arrow" size={15} />
        </button>
      </div>
      {!focus && (
        <section className="site-context">
          <div>
            <h3>这片台地挖出了多少房址？</h3>
            <p>
              1987 年的图中记录了 39 座房址，分布在两个发掘区。F3 是其中的第 3 号房址。两次发掘累计发现 51
              座房址，其中有些房屋叠在早先的房屋之上。
            </p>
            <SourceLink id="site-photos">1987 年发掘者手记</SourceLink>{'　'}
            <SourceLink id="exhibition">两次发掘的展览统计</SourceLink>
          </div>
          <div>
            <h3>台地、海岸与发掘现场</h3>
            <p>房址、坑迹和残墙依总图近似定位，两区分别读图。房址轮廓与现场器物作教学简化。</p>
            <SourceLink id="museum-photos">考古所供图 · 遗址远景</SourceLink>{'　'}
            <SourceLink id="regional-study">辽宁师大 · 聚落选址研究</SourceLink>{'　'}
            <SourceLink id="site-plan">发掘总平面图</SourceLink>{'　'}
            <button onClick={sources}>全部出处</button>
          </div>
        </section>
      )}
      {dir && <Directory area={activeArea} book={book} pick={pick} close={() => setDir(false)} />}
      {notes && (
        <Modal wide title="现场手记" onClose={() => setNotes(false)}>
          <DigNotes book={book} save={save} noteDrafts={noteDrafts} initialScope={focus?.id} />
        </Modal>
      )}
    </section>
  )
}
