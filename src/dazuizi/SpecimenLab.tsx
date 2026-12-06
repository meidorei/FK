import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { Button } from '../ui'
import { depthOf, emptyDig, revealed } from './digRecord'
import { FindSources } from './FindSources'
import { GrainStudy } from './GrainStudy'
import { catalog, type Observation, type Survey } from './record'
import {
  comparisonQuestion,
  guideFor,
  labLink,
  referenceSpecimens,
  siteLink,
  specimenFor,
  type Specimen,
} from './specimens'
import { SpecimenThumbnail, SpecimenViewer } from './SpecimenViewer'
import type { V3 } from './siteMesh'
import './specimens.css'

type Save = (action: Observation) => Promise<Survey | undefined>
const referenceIds = referenceSpecimens.map((s) => s.id)
function Research({ item, jar, survey, save }: { item: Specimen; jar: number; survey: Survey; save: Save }) {
  const book = survey.dig ?? emptyDig,
    filed = book.discoveries.includes(item.id)
  const exposed = !!book.soil[item.locus.id] && revealed(depthOf(book.soil[item.locus.id]), item.feature)
  const [compare, setCompare] = useState(false),
    [draft, setDraft] = useState<string>(),
    [status, setStatus] = useState('')
  const [draftMark, setMark] = useState<V3 | null>(),
    mark = draftMark === undefined ? book.marks?.[item.id] : draftMark
  const other = item.record?.pair ? specimenFor(item.record.pair) : undefined
  const guide = guideFor(item.feature.key),
    text = draft ?? book.observations?.[item.id] ?? ''
  const isGrain = item.feature.key === 'grain'
  const noteInput = useRef<HTMLTextAreaElement>(null)
  async function saveNote() {
    const result = await save({ kind: 'observe-find', id: item.id, text, mark: draftMark })
    if (result?.dig?.observations?.[item.id] === text.trim()) {
      setDraft((current) => (current === draft ? undefined : current))
      setMark((current) => (current === draftMark ? undefined : current))
      setStatus('观察已记入调查案卷。')
    }
  }
  return (
    <section className="specimen-research" aria-label="当前文物">
      <div className="specimen-object-heading">
        <div>
          <span className="specimen-context">
            {item.locus.id} · {item.locus.id.startsWith('H') ? '坑内出土' : '房址出土'}
          </span>
          <h2>{item.feature.title}</h2>
        </div>
        <span className={'specimen-origin' + (filed ? ' filed' : '')}>
          {filed ? '已登记出土物' : exposed ? '现场已出露' : '图录参考标本'}
        </span>
      </div>
      <div className="specimen-study-grid">
        <div className="specimen-visual">
          {isGrain ? (
            <GrainStudy
              jar={jar} survey={survey} save={save}
              writeObservation={filed ? () => noteInput.current?.focus() : undefined}
            />
          ) : (
            <SpecimenViewer
              item={item}
              other={compare ? other : undefined}
              mark={mark}
              onMark={
                filed
                  ? (p) => {
                      setMark(p)
                      setStatus('')
                    }
                  : undefined
              }
            />
          )}
          {!isGrain && (
            <div className="specimen-figure-caption">
              <span>拖动旋转 · 滚轮或双指缩放</span>
              <span>教学复原</span>
            </div>
          )}
          {other && (
            <div className="specimen-compare">
              <button aria-pressed={compare} onClick={() => setCompare((c) => !c)}>
                <Icon name="compare" size={17} />
                {compare ? '结束同尺度对照' : '同尺度对照'} · {other.locus.id} {other.feature.title}
              </button>
              {compare && (
                <p>
                  {comparisonQuestion(item.feature.key)} 两件各按档案尺寸展示，转动与缩放同步。
                  <a href={labLink(other.id)}>查看对照件档案 →</a>
                </p>
              )}
            </div>
          )}
        </div>
        <aside className="specimen-label">
          <h3>从哪里看</h3>
          <p>{guide.question}</p>
          <dl>
            <dt>出土地点</dt>
            <dd>
              {item.locus.area === 1 ? 'Ⅰ' : 'Ⅱ'} 区 · {item.locus.id}
            </dd>
            {item.record && (
              <>
                <dt>材质</dt>
                <dd>{item.record.material}</dd>
                <dt>记录尺寸</dt>
                <dd>{item.record.size}</dd>
              </>
            )}
          </dl>
          <details>
            <summary>核对发掘记载与解释</summary>
            <p>{item.feature.detail}</p>
            <p>{guide.limit}</p>
            <p className="specimen-attribution">器形依据出土记录，表面纹理、缺损轮廓和局部颜色为教学示意。</p>
          </details>
          <FindSources locus={item.locus} feature={item.feature} />
          <a href={siteLink(item.id)} className="specimen-back">
            <Icon name="pin" size={15} />
            {filed ? '回到出土位置' : '前往出土位置'} · {item.locus.id}
          </a>
          {exposed && !filed && (
            <Button
              icon="pin"
              onClick={() =>
                void save({ kind: 'register-find', locus: item.locus.id, feature: item.feature.key })
              }
            >
              登记原位发现
            </Button>
          )}
        </aside>
      </div>
      {filed ? (
        <div className="specimen-note">
          <label>
            我的器物观察
            <textarea
              rows={2}
              ref={noteInput}
              maxLength={360}
              placeholder="写下亲眼看见的部位、形状或颜色。用途推测可以在案卷中另写。"
              value={text}
              onChange={(e) => {
                setDraft(e.target.value)
                setStatus('')
              }}
            />
          </label>
          <div>
            <Button
              icon="save"
              disabled={
                !text.trim() || (text.trim() === book.observations?.[item.id] && draftMark === undefined)
              }
              onClick={() => void saveNote()}
            >
              保存器物观察
            </Button>
            <a href="#archive">打开调查案卷 →</a>
            {status && <small role="status">{status}</small>}
          </div>
        </div>
      ) : (
        <p className="specimen-reference-note">
          {exposed
            ? '标本已经出露。点「登记原位发现」记下出处，就能把自己的观察收入案卷。'
            : '这件参考标本可供练习。去现场清土并登记后，就能把自己的观察作为证据。'}
        </p>
      )}
    </section>
  )
}
export function SpecimenLab({
  guide,
  id,
  container,
  collection,
  survey,
  save,
}: {
  guide: ReactNode
  id?: string
  container?: string
  collection?: 'finds' | 'reference'
  survey: Survey
  save: Save
}) {
  const book = survey.dig ?? emptyDig
  const found = book.discoveries.filter((key) => !!specimenFor(key))
  const requested = id ? specimenFor(id) : undefined
  const mode =
    collection ??
    (requested
      ? found.includes(requested.id)
        ? 'finds'
        : 'reference'
      : found.length
        ? 'finds'
        : 'reference')
  const rows = mode === 'finds' ? found : referenceIds
  const selected =
    requested && (mode === 'reference' || found.includes(requested.id))
      ? requested
      : specimenFor(rows[0] ?? '')
  // A revealed object can be opened in situ before it enters the player's collection.
  const ids = selected && !rows.includes(selected.id) && mode === 'reference' ? [selected.id, ...rows] : rows
  function tab(next: 'finds' | 'reference') {
    const sequence = next === 'finds' ? found : referenceIds
    location.hash = 'lab/' + next + (selected && sequence.includes(selected.id) ? '/' + selected.id : '')
  }
  const jar = Math.max(0, Math.min(catalog.jars.length - 1, (Number(container) || 1) - 1))
  return (
    <section className="specimen-lab">
      <header className="site-title">
        <div>
          <div className="eyebrow">大嘴子遗址　/　器物研究</div>
          <h1>文物观察</h1>
        </div>
      </header>
      {guide}
      <div className="specimen-layout">
        <aside className="specimen-collection">
          <h2>标本目录</h2>
          <div className="specimen-list-modes" role="group" aria-label="标本来源">
            <button aria-pressed={mode === 'finds'} onClick={() => tab('finds')}>
              我的出土物 <b>{found.length}</b>
            </button>
            <button aria-pressed={mode === 'reference'} onClick={() => tab('reference')}>
              参考标本
            </button>
          </div>
          <div className="specimen-list" aria-label="选择文物">
            {ids.map((key) => {
              const it = specimenFor(key)!
              return (
                <a
                  key={key}
                  aria-current={it.id === selected?.id ? 'true' : undefined}
                  href={'#lab/' + mode + '/' + key}
                >
                  <SpecimenThumbnail kind={it.feature.key} />
                  <span>
                    <small>{it.locus.id}</small>
                    <b>{it.feature.title}</b>
                  </span>
                </a>
              )
            })}
          </div>
        </aside>
        {selected && !(mode === 'finds' && !found.length) ? (
          <Research
            key={selected.id}
            item={selected}
            jar={Number.isInteger(jar) ? jar : 0}
            survey={survey}
            save={save}
          />
        ) : (
          <div className="specimen-empty">
            <Icon name="trowel" size={32} />
            <h2>从出土位置开始</h2>
            <p>在遗址全景清出一件文物，登记它的位置，它就会出现在这里。</p>
            <a href="#home">去遗址全景 →</a>
            <button onClick={() => tab('reference')}>先看看参考标本</button>
          </div>
        )}
      </div>
    </section>
  )
}
