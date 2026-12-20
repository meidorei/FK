import JueViewer from './JueViewer'
import {
  ALL_PARTS,
  identifyPart,
  initialObservation,
  isComplete,
  selectPart,
  type ObservationState,
  type PartId,
  PART_NAMES,
} from './observation'
import { PART_DETAILS } from './data'

export default function ObservationGame({
  value,
  onChange,
}: {
  value: ObservationState
  onChange: (next: ObservationState) => void
}) {
  const complete = isComplete(value)
  const selectedDetail = value.selected ? PART_DETAILS.find((p) => p.id === value.selected) : null

  function handleIdentify(part: PartId) {
    onChange(identifyPart(value, part))
  }

  function handleSelect(part: PartId) {
    onChange(selectPart(value, part))
  }

  function reset() {
    onChange(initialObservation())
  }

  return (
    <section className="jue-game" data-testid="jue-observation" aria-label="青铜爵部位观察">
      <div className="jue-game-head">
        <div>
          <span className="jue-kicker">第十探方 / 部位观察</span>
          <h2>认识青铜爵</h2>
        </div>
        <span className="jue-count">已识别 {value.identified.length}/{ALL_PARTS.length}</span>
      </div>
      <div className="jue-game-grid">
        <div className="jue-stage-panel">
          <JueViewer state={value} onIdentify={handleIdentify} />
        </div>
        <div className="jue-controls">
          <div className="jue-part-list" aria-label="部位列表">
            {PART_DETAILS.map((part) => {
              const identified = value.identified.includes(part.id)
              const selected = value.selected === part.id
              return (
                <button
                  key={part.id}
                  type="button"
                  className={`jue-part-btn ${identified ? 'identified' : ''} ${selected ? 'selected' : ''}`}
                  onClick={() => handleIdentify(part.id)}
                  onMouseEnter={() => handleSelect(part.id)}
                >
                  <span className="jue-part-name">{part.name}</span>
                  <span className="jue-part-hint">{part.shortHint}</span>
                  {identified && <span className="jue-part-check">✓</span>}
                </button>
              )
            })}
          </div>
          {selectedDetail && (
            <div className="jue-part-detail">
              <h3>{selectedDetail.name}</h3>
              <p>{selectedDetail.description}</p>
              <div className="jue-cast-note">
                <small>铸造工艺</small>
                <p>{selectedDetail.castNote}</p>
              </div>
            </div>
          )}
          {complete && (
            <p className="jue-complete" data-testid="jue-complete">
              全部部位已识别，可以写入案卷
            </p>
          )}
          <div className="jue-actions">
            <button type="button" className="lz-outline" onClick={reset}>重新观察</button>
          </div>
        </div>
      </div>
    </section>
  )
}