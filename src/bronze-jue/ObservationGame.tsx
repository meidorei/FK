import { Icon } from '../icons'
import { scrollToSection } from '../ui'
import JueViewer from './JueViewer'
import { ALL_PARTS, identifyPart, isComplete, type ObservationState, type PartId } from './observation'
import { PART_DETAILS } from './data'

export default function ObservationGame({
  value,
  onChange,
}: {
  value: ObservationState
  onChange: (next: ObservationState) => void
}) {
  const part = PART_DETAILS.find(p => p.id === value.selected)

  function handleIdentify(id: PartId) {
    onChange(identifyPart(value, id))
  }

  function startRecord() {
    scrollToSection('jue-record')
    document.querySelector<HTMLTextAreaElement>('#jue-record textarea')?.focus({ preventScroll: true })
  }

  return (
    <section className="lz-grid jue-game" data-testid="jue-observation" aria-label="青铜爵部位观察">
      <JueViewer state={value} onIdentify={handleIdentify} />
      <div className="lz-side jue-controls">
        <div className="jue-game-head">
          <h2>器物部位</h2>
          <span className="lz-score jue-count" aria-live="polite">已识别 {value.identified.length}/{ALL_PARTS.length}</span>
          {isComplete(value) && (
            <button type="button" className="jue-complete" data-testid="jue-complete" onClick={startRecord}>
              写记录<Icon name="down" size={17} />
            </button>
          )}
        </div>
        <div className="lz-zones jue-part-list" role="group" aria-label="部位列表">
          {PART_DETAILS.map(({ id, name, shortHint }) => (
            <button
              key={id}
              type="button"
              className="lz-zone jue-part-btn"
              aria-pressed={value.selected === id}
              onClick={() => handleIdentify(id)}
            >
              <strong>{name}</strong>
              {value.identified.includes(id) && <span aria-label="已识别"><Icon name="check" size={17} /></span>}
              <small>{shortHint}</small>
            </button>
          ))}
        </div>
        <div className="jue-part-detail" aria-live="polite">
          {part ? (
            <>
              <h3>{part.name}</h3>
              <p>{part.description}</p>
              <small>铸造工艺 · 教学示意</small>
              <p>{part.castNote}</p>
            </>
          ) : (
            <>
              <h3>从流到尾</h3>
              <p>先找出向前伸出的流，再看看另一端的尾。点选图中标注或部位名称，查看器形和铸造方法。</p>
              <small>观察提示</small>
              <p>关掉标注，仔细看器身中部。纹饰从哪里开始，又在哪里被鋬遮住？</p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
