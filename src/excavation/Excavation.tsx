import { useRef, useState } from 'react'
import { CASE_ROOT, layerNames, layers, partName, type Layer, type Specimen } from '../case'
import { useCaseLabel } from '../caseCatalog'
import { BRUSH_STEPS } from '../investigation'
import { Button, Modal, type GameProps } from '../ui'
import { Icon } from '../icons'
import { Trench, findStatus, trenchPoint } from './Trench'
import { Closeup } from './Closeup'
import { initialAngle } from './terrain'
import { FieldCameraFrame, useFieldCamera } from './FieldCamera'
import { SurveyPanel } from './SurveyPanel'
import { FieldLesson } from './FieldLesson'
import { exposurePercent } from './brush'
import { StudyDialog } from '../lab/StudyDialog'
import { SherdGuide, PitGuide } from './FieldGuide'
import { specimenNotes } from './specimenNotes'
import './closeup.css'

export function Excavation({ data, result, act, go }: GameProps) {
  const label = useCaseLabel('h690')
  const nextMain = () =>
    data.mainPair.map((id) => data.specimens.find((s) => s.id === id)!).find((s) => !result.finds[s.id].taken)
  const [selectedId, setSelected] = useState(() => nextMain()?.id ?? data.specimens[0].id)
  const [modal, setModal] = useState<'record' | 'take' | 'photo' | 'study' | 'guide' | 'pit' | null>(null),
    [note, setNote] = useState(''),
    [remember, setRemember] = useState<Layer>(1)
  const [feedback, setFeedback] = useState(''),
    [busy, setBusy] = useState(false)
  const [angle, turn] = useState(initialAngle)
  const camera = useFieldCamera()
  const capture = useRef<(() => string) | null>(null)
  const selected = data.specimens.find((s) => s.id === selectedId)!,
    find = result.finds[selectedId]
  const layer = selected.spot.layer,
    exposed = find.progress === BRUSH_STEPS
  const taken = Object.values(result.finds).filter((f) => f.taken).length
  const closed = !!result.conclusion
  const uncovered = find.depth ? exposurePercent(find.depth, data.surfaces[selectedId]) === 100 : exposed
  const canStudy = uncovered || find.taken
  const select = (s: Specimen) => {
    if (s.id !== selected.id) camera.travel(s.id, trenchPoint(selected), trenchPoint(s), angle)
    setSelected(s.id)
    setFeedback('')
  }
  const openRecord = () => {
    setRemember(find.taken ? 1 : layer)
    setNote('')
    setModal('record')
  }
  function photograph(image?: string) {
    if (image) void submit({ type: 'photo', id: selectedId, image }, '现场照片已存入案卷。')
  }
  async function submit(work: Parameters<GameProps['act']>[0], message: string) {
    if (busy) return
    setBusy(true)
    try {
      await act(work)
      setFeedback(message)
      setModal(null)
    } catch {
      /* App displays the storage error and keeps this form open. */
    } finally {
      setBusy(false)
    }
  }
  function chooseLayer(n: Layer) {
    const list = data.specimens.filter((s) => s.spot.layer === n)
    select(
      list.find((s) => s.spot.grid === selected.spot.grid) ??
        list.find((s) => data.mainPair.includes(s.id) && !result.finds[s.id].taken) ??
        list.find((s) => !result.finds[s.id].taken) ??
        list[0],
    )
  }
  const next = nextMain()
  return (
    <main className="work-page wrap h690-field">
      <div className="workspace-heading">
        <div>
          <div className="eyebrow">{label} / 发掘现场</div>
          <h1>大辛庄 H690 灰坑</h1>
        </div>
        <div className="field-resources">
          <button onClick={() => setModal('guide')}>
            <Icon name="book" size={17} />
            陶片图鉴
          </button>
          <button onClick={() => setModal('pit')}>
            <Icon name="layers" size={17} />
            灰坑介绍
          </button>
        </div>
      </div>
      <div className="field-layout">
        <div className="field-workbench">
          <section className="scene-panel">
            <FieldCameraFrame camera={camera}>
              <Closeup
                key={selected.id}
                s={selected}
                surface={data.surfaces[selected.id]}
                find={find}
                closed={closed}
                act={act}
                capture={capture}
                camera={camera}
                onReveal={() => setModal((open) => open ?? 'study')}
              />
            </FieldCameraFrame>
          </section>
          <div className="scene-hint">
            <Icon name="brush" size={16} />
            <span>按住左键清扫，离开土面即停笔。点右侧布方图可移到另一处。</span>
          </div>
          <FieldLesson
            key={selected.id}
            fraction={find.progress / BRUSH_STEPS}
            taken={find.taken}
            registered={!!find.record?.spot}
          />
        </div>
        <aside className="field-sidebar">
          <SurveyPanel
            title="H690 灰坑全景"
            count={taken}
            total={data.specimens.length}
            grid={selected.spot.grid}
            status={findStatus(find)}
            renderMap={(large, close) => (
              <Trench
                data={data}
                result={result}
                onLayer={chooseLayer}
                selected={selected}
                angle={angle}
                turn={turn}
                large={large}
                onPhoto={photograph}
                photoDisabled={closed || busy || camera.moving}
                select={(s) => {
                  select(s)
                  close()
                }}
              />
            )}
          />
          <section className="field-tools">
            <div className="eyebrow">
              {selected.id} · {selected.spot.grid}
            </div>
            <h2>
              {find.taken ? '已取出标本' : exposed ? '陶片已出露' : '当前探点'}{' '}
              <span className="mono">{selected.spot.grid}</span>
            </h2>
            <p className="tool-status">
              {find.taken
                ? partName(selected.part) + ' · ' + selected.id
                : layerNames[layer - 1] + ' · 模拟第 ' + layer + ' 层'}
            </p>
            <div className="meter-label">
              <span>提取准备</span>
              <b>{find.taken ? '已入袋' : exposed ? '可提取' : '清理中'}</b>
            </div>
            <progress aria-label="提取准备" max={BRUSH_STEPS} value={find.progress} />
            {canStudy && (
              <button className="field-study" disabled={camera.moving} onClick={() => setModal('study')}>
                <Icon name="layers" size={16} /> 查看陶片 3D 模型
              </button>
            )}
            {exposed && !find.taken && (
              <>
                <p>
                  {uncovered
                    ? '陶片已完整出露，可再次观察模型。'
                    : '继续扫净断缘，陶面完全露出时可观察三维模型。'}
                  取出前登记可保留模拟坐标。
                </p>
                <div className="tool-buttons">
                  <Button icon="pin" disabled={closed || !!find.record || busy} onClick={openRecord}>
                    {find.record ? '已登记位置' : '登记出土位置'}
                  </Button>
                  <Button
                    icon="camera"
                    kind="secondary"
                    disabled={closed || busy || !!find.photo || camera.moving}
                    onClick={() => photograph(capture.current?.())}
                  >
                    {find.photo ? '现场已拍照' : '拍摄现场'}
                  </Button>
                  <Button
                    icon="box"
                    kind="quiet"
                    disabled={closed || busy}
                    onClick={() =>
                      find.record
                        ? void submit({ type: 'take', id: selectedId }, '标本已装袋。')
                        : setModal('take')
                    }
                  >
                    提取标本
                  </Button>
                </div>
              </>
            )}
            {find.taken && (
              <>
                <div className="record-status">
                  <Icon name={find.record ? 'file' : 'info'} size={17} />
                  {find.record ? (find.record.late ? '已补记层位' : '已保存现场位置') : '出土位置缺失'}
                </div>
                <div className="tool-buttons">
                  {!find.record && (
                    <Button kind="secondary" disabled={closed} icon="file" onClick={openRecord}>
                      补记层位
                    </Button>
                  )}
                  {next && (
                    <Button icon="compass" onClick={() => select(next)}>
                      前往主线探点 {next.spot.grid}
                    </Button>
                  )}
                  <Button kind={next ? 'secondary' : 'primary'} icon="compare" onClick={() => go('lab')}>
                    前往拼合实验台
                  </Button>
                </div>
              </>
            )}
            {find.photo && (
              <button className="photo-link" onClick={() => setModal('photo')}>
                <Icon name="camera" size={16} />
                查看现场照片
              </button>
            )}
            <button
              className="note-preview"
              aria-label={'阅读当前陶片介绍 ' + selected.id}
              onClick={() => setModal('guide')}
            >
              <span className={canStudy ? 'note-thumb' : 'note-thumb detail'}>
                <img src={CASE_ROOT + 'surface/' + selected.id + '-exterior.webp'} alt="" />
              </span>
              <span>
                <small>陶片介绍 · {selected.id}</small>
                <strong>{specimenNotes[selected.id].title}</strong>
              </span>
              <Icon name="chevron" size={16} />
            </button>
            <div className="feedback" role="status">
              {feedback}
            </div>
          </section>
        </aside>
      </div>
      <div className="field-inventory">
        <h2>本层探点</h2>
        <div>
          {data.specimens
            .filter((s) => s.spot.layer === layer)
            .map((s) => (
              <button key={s.id} className={s.id === selectedId ? 'chosen' : ''} onClick={() => select(s)}>
                {s.spot.grid}
                <small>
                  {result.finds[s.id].taken
                    ? '已取出'
                    : result.finds[s.id].progress === BRUSH_STEPS
                      ? '已出露'
                      : '调查中'}
                </small>
              </button>
            ))}
        </div>
      </div>
      {modal === 'take' && (
        <Modal title="直接取出这片陶片？" onClose={() => setModal(null)}>
          <p>此探点尚未登记。取出后仍可比对陶片，案卷将保留位置缺项。</p>
          <div className="dialog-actions">
            <Button onClick={openRecord}>先登记位置</Button>
            <Button
              kind="secondary"
              disabled={busy}
              onClick={() => void submit({ type: 'take', id: selectedId }, '标本已取出，现场位置缺失。')}
            >
              直接提取
            </Button>
          </div>
        </Modal>
      )}
      {modal === 'record' && (
        <Modal title={find.taken ? '补记层位' : '登记出土位置'} onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit(
                { type: 'record', id: selectedId, layer: remember, note: note.trim() },
                find.taken ? '补记已保存。' : '现场位置已登记。',
              )
            }}
          >
            <p>
              {find.taken
                ? '请选择记忆中的模拟层位，补记将保留在调查历史里。'
                : '本次登记将保存模拟第 ' + layer + ' 层、网格 ' + selected.spot.grid + ' 以及此刻的发现点。'}
            </p>
            {find.taken && (
              <label>
                记忆中的层位
                <select value={remember} onChange={(e) => setRemember(Number(e.target.value) as Layer)}>
                  {layers.map((n) => (
                    <option key={n} value={n}>
                      模拟第 {n} 层
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              观察笔记 <small>选填</small>
              <textarea
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如，外表面可见连续的纹理。"
              />
            </label>
            <Button type="submit" icon="save" disabled={busy}>
              保存{find.taken ? '补记' : '现场登记'}
            </Button>
          </form>
        </Modal>
      )}
      {modal === 'photo' && find.photo && (
        <Modal title="现场照片" onClose={() => setModal(null)}>
          <img className="capture" src={find.photo} alt={'教学现场照片 ' + selectedId} />
        </Modal>
      )}
      {modal === 'guide' && <SherdGuide data={data} current={selected} onClose={() => setModal(null)} />}
      {modal === 'pit' && <PitGuide current={layer} onClose={() => setModal(null)} />}
      {modal === 'study' && canStudy && (
        <StudyDialog key={selectedId} specimen={selected} fromField onClose={() => setModal(null)} />
      )}
    </main>
  )
}
