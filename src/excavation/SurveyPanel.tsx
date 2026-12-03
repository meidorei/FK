import { useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { Modal } from '../ui'
import './surveyPanel.css'

export const surveyMarks = [
  ['○', '未清扫'],
  ['◐', '清扫中'],
  ['◆', '已出露'],
  ['▣', '已登记'],
  ['✓', '已提取'],
] as const

export function SurveyPanel({
  title,
  count,
  total,
  grid,
  status,
  renderMap,
}: {
  title: string
  count: number
  total: number
  grid: string
  status: number
  renderMap: (large: boolean, close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <section className="survey-panel" aria-label="布方记录">
      <div className="survey-heading">
        <h2>布方记录</h2>
        <span>
          {count} / {total} 已提取
        </span>
      </div>
      {renderMap(false, () => {})}
      <div className="survey-footer">
        <span>
          当前 <b>{grid}</b> · {surveyMarks[status][1]}
        </span>
        <button onClick={() => setOpen(true)}>
          <Icon name="target" size={15} />
          放大全景
        </button>
      </div>
      {open && (
        <Modal wide title={title} onClose={() => setOpen(false)}>
          {renderMap(true, () => setOpen(false))}
          <div className="survey-legend">
            {surveyMarks.map(([mark, label]) => (
              <span key={label}>
                <i>{mark}</i>
                {label}
              </span>
            ))}
          </div>
          <p className="survey-instruction">拖动空地环绕观察，点探点返回对应土面。</p>
        </Modal>
      )}
    </section>
  )
}
