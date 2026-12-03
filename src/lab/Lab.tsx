import { useState } from 'react'
import { ComparisonTable, initialPoses } from './ComparisonTable'
import type { TablePose } from '../majiayao/table'
import type { EdgeMarks } from '../investigation'
import './comparison.css'
import { CASE_ROOT } from '../case'
import { samePair, type Comparison } from '../investigation'
import { Button, Modal, type GameProps } from '../ui'
import { Icon } from '../icons'

import { Replay } from '../archive/Replay'
import { StudyDialog } from './StudyDialog'

export function Lab({ data, result, act, go }: GameProps) {
  const bag = data.specimens.filter((s) => result.finds[s.id].taken)
  const [requested, setIds] = useState(['',''])
  const first = bag.find((s) => s.id === requested[0]) ?? bag[0]
  const second = bag.find((s) => s.id === requested[1] && s.id !== first?.id) ??
    bag.find((s) => s.id === data.mainPair[1] && s.id !== first?.id) ?? bag.find((s) => s.id !== first?.id)
  const ids = [first?.id ?? '', second?.id ?? '']
  const [active, setActive] = useState(0),
    [pose, setPose] = useState(initialPoses),
    [inspect, setInspect] = useState(false)
  const [showStudy, setShowStudy] = useState(false)
  const [replay, setReplay] = useState<Comparison | null>(null),
    [feedback, setFeedback] = useState(''),
    [busy, setBusy] = useState(false)
  const [marking, setMarking] = useState(false)
  const [marks, setMarks] = useState<EdgeMarks>({})
  const chosen = ids.map((id) => bag.find((s) => s.id === id))
  const selected = chosen[active]
  const inside = Math.cos(pose[active].yaw) * Math.cos(pose[active].pitch) < 0
  function changePose(i: number, v: Partial<TablePose>) {
    setPose((old) => old.map((p, j) => (j === i ? { ...p, ...v } : p)))
  }
  function place(id: string, slot: number, dropped = false) {
    if (!bag.some((s) => s.id === id)) return
    const existing = ids.indexOf(id)
    if (existing >= 0) {
      if (dropped && existing !== slot) {
        setIds([ids[1],ids[0]])
        setPose(initialPoses())
        setActive(slot)
        return
      }
      setActive(existing)
      return
    }
    setIds(ids.map((v, i) => (i === slot ? id : v)))
    setActive(slot)
    changePose(slot, initialPoses()[slot])
    setMarks({})
    setFeedback('')
  }
  const current = result.comparisons.find((p) => samePair(ids[0], ids[1], p.a, p.b))
  async function compare() {
    if (!ids[0] || !ids[1] || busy) return
    setBusy(true)
    try {
      const row = data.pairs.find((p) => p.ids.includes(ids[0]) && p.ids.includes(ids[1]))
      await act({ type: 'pair', a: ids[0], b: ids[1], marks })
      setFeedback(row ? '专家表确认了这组实物拼合。' : '这组标本尚无核验记录，可以继续比对其他标本。')
      if (row) setReplay({ a: ids[0], b: ids[1], verified: true, row: row.sourceRow, marks })
    } catch {
      /* Storage errors surface in the persistent application alert. */
    } finally {
      setBusy(false)
    }
  }
  const full = !!chosen[0] && !!chosen[1]
  return (
    <main className="work-page wrap">
      <div className="workspace-heading">
        <div>
          <div className="eyebrow">REFIT LAB</div>
          <h1>拼合实验台</h1>
          <p>并排观察陶面与断缘，用实物核验记录检验你的判断。</p>
        </div>
        <div className="bag">
          <Icon name="box" />
          已入袋 {bag.length} 件
        </div>
      </div>
      {bag.length < 2 ? (
        <section className="empty-state">
          <div className="empty-photo lab-image" />
          <div>
            <span className="eyebrow">标本袋</span>
            <h2>{bag.length ? '还需要一件标本' : '实验台等待标本'}</h2>
            <p>将两件陶片从探方中取出，即可在这里翻面、旋转并提交比对。</p>
            <Button icon="trowel" onClick={() => go('field')}>
              返回发掘现场
            </Button>
          </div>
        </section>
      ) : (
        <>
          <div className="lab-layout">
            <section className="board-section">
              <div className="panel-bar">
                <b>
                  <Icon name="compare" />
                  标本对照
                </b>
                <span>三维标本桌 · 滚轮缩放</span>
              </div>
              {chosen[0] && chosen[1] && (
                <ComparisonTable
                  key={ids.join('/')}
                  specimens={[chosen[0], chosen[1]]}
                  poses={pose}
                  active={active}
                  select={setActive}
                  setPose={changePose}
                  marking={marking && !current && !result.conclusion}
                  marks={current?.marks ?? marks}
                  onMark={(id, point) => setMarks((old) => ({ ...old, [id]: point }))}
                  onDropPiece={(id,slot) => place(id,slot,true)}
                />
              )}
              <div className="lab-toolbar">
                <button onClick={() => changePose(active, { roll: pose[active].roll - Math.PI / 12 })}>
                  <Icon name="rotate" size={16} />
                  左转
                </button>
                <button onClick={() => changePose(active, { roll: pose[active].roll + Math.PI / 12 })}>
                  <Icon name="rotate" size={16} />
                  右转
                </button>
                <button onClick={() => changePose(active, { yaw: pose[active].yaw + Math.PI })}>
                  <Icon name="flip" size={16} />
                  翻面
                </button>
                <button onClick={() => setInspect(true)}>
                  <Icon name="camera" size={16} />
                  看原图
                </button>
                <button onClick={() => setShowStudy(true)}>
                  <Icon name="box" size={16} />
                  立体观察
                </button>
              </div>
            </section>
            <aside className="field-tools">
              <span className="eyebrow">SPECIMENS</span>
              <h2>标本盘</h2>
              <div className="slot-switch" aria-label="选择要操作的位置">
                {ids.map((id, i) => (
                  <button key={i} aria-pressed={active === i} onClick={() => setActive(i)}>
                    {i ? 'B' : 'A'} · {id}
                  </button>
                ))}
              </div>
              <div className="sample-tray">
                {bag.map((s) => (
                  <button
                    key={s.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', s.id)}
                    onClick={() => place(s.id, active)}
                    aria-label={'选取标本 ' + s.id}
                    aria-pressed={ids.includes(s.id)}
                  >
                    <img src={CASE_ROOT + 'surface/' + s.id + '-exterior.webp'} alt="" />
                    <small>{s.id}</small>
                  </button>
                ))}
              </div>
              <p>将标本拖到桌面左、右侧，或点选 A、B 后从盘中取片。左键移动，右键翻转，拖空白处环绕。</p>
              {!current && !result.conclusion && (
                <button className="mark-mode" aria-pressed={marking} onClick={() => setMarking(!marking)}>
                  <Icon name="pin" size={16} /> {marking ? '结束标记' : '标记疑似断缘'} ·{' '}
                  {ids.filter((id) => marks[id]).length}/2
                </button>
              )}
              {marking && !current && (
                <p>点选每件陶片的断边。键盘可聚焦桌面按 Enter 标记当前最右端，Shift 加方向键可转动标本。</p>
              )}
              {current ? (
                <div className="callout">
                  <b>{current.verified ? '已核验拼合' : '尚无核验记录'}</b>
                  <p>
                    {current.verified
                      ? '专家配对表第 ' + current.row + ' 行。'
                      : '现有资料尚未确认这组标本。'}
                  </p>
                  {current.verified && (
                    <Button icon="layers" kind="secondary" onClick={() => setReplay(current)}>
                      回看出土位置
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  icon="compare"
                  disabled={!full || busy || !!result.conclusion}
                  onClick={() => void compare()}
                >
                  提交拼合判断
                </Button>
              )}
              <div role="status" className="feedback">
                {feedback}
              </div>
              <Button kind="quiet" icon="file" onClick={() => go('archive')}>
                查看调查案卷
              </Button>
            </aside>
          </div>
        </>
      )}
      {inspect && selected && (
        <Modal wide title={selected.id + ' 原始标本照片'} onClose={() => setInspect(false)}>
          <img
            className="original-photo"
            src={CASE_ROOT + (inside ? selected.interior : selected.exterior)}
            alt={selected.id + ' 含色卡、标尺的原始照片'}
          />
          <p>
            {inside ? '内' : '外'}表面 · 原始登记 H690 第 {selected.archiveLayer} 层 · Daxinzhuang-18K
          </p>
          <Button
            kind="secondary"
            icon="flip"
            onClick={() => changePose(active, { yaw: pose[active].yaw + Math.PI })}
          >
            翻看另一面
          </Button>
        </Modal>
      )}
      {showStudy && selected && <StudyDialog specimen={selected} onClose={() => setShowStudy(false)} />}
      {replay && <Replay pair={replay} result={result} data={data} onClose={() => setReplay(null)} />}
    </main>
  )
}
