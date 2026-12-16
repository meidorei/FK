import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../icons'
import { sourceFor } from './catalog'
import { degrees, sight, visibility, wrap, type Pose, type Reading, type Station } from './dive'
import { bedDistance, fromLine, lineLength, reelPoint, type BedPoint } from './baseline'
import { DiveCamera, lastView, type DiveControls } from './DiveCamera'
import { DivePlan } from './DivePlan'
import { DiveChecklist, readChoice, saveChoice, taskEvidence } from './DiveChecklist'
import { PlacementGuide, placeLabels } from './PlacementGuide'
import { Handle, Sketch, Surface, ViewRecord } from './FieldTools'
import {
  applyWork,
  availableTask,
  behindSection,
  checkPlacement,
  contactGap,
  faceSection,
  gapInstruction,
  farBreak,
  hitsPin,
  intersect,
  isPlacement,
  placementHeight,
  loose,
  minTraceCm,
  pin,
  prerequisite,
  project,
  readingFor,
  reachable,
  reachLimit,
  rim,
  sampleLabel,
  sectionEvidence,
  xyz,
  shotIssue,
  stepFor,
  tapeAlignment,
  tapeSite,
  tapeSpan,
  targetFor,
  taskOf,
  tasks,
  taskStep,
  tenth,
  traceIssue,
  traceProgress,
  wall,
  wallPoint,
  type Layer,
  type Moment,
  type Operation,
  type Placement,
  type Repeat,
  type UV,
  type Step,
  type TaskId,
  type Touch,
} from './fieldwork'
import { notebook, type Act, type Survey } from './journal'
import './dive.css'

const guide: Record<Step, [title: string, explanation: string]> = {
  zero: [
    '在绳脚旁固定零端',
    '沿导向绳下潜。在绳脚旁的虚线圈里点选空泥面，再点「固定基线零端」。',
  ],
  orient: [
    '向北放出四米黄尺',
    '向北游到虚线区，在里面点选落点。尺带拉直后点「固定四米端」。',
  ],
  woodHook: [
    '给断木搭尺',
    '在黄尺东侧找到断木。靠近它朝向黄尺的一头，点「搭尺在断木上」。',
  ],
  woodTape: [
    '量出断木到黄尺的垂距',
    '沿黄尺拖动尺端。垂直时尺带最短，看到直角标记就能登记断木位置。',
  ],
  pin: [
    '看看钢钎插在哪里',
    '断木外侧有一根钢钎斜插在船板里。游近后点杆身、入木处或标签，侧光会照出钢钎和木板相接的位置。也可以从任务清单选别的作业。',
  ],
  rimHook: [
    '找出瓷沿的断口',
    '四米端旁有一段弧形瓷沿。靠近后点「搭尺在瓷沿断口」。记住这一端，复测时还要找它。',
  ],
  rimTape: [
    '量出瓷沿断口的位置',
    '点按或拖动黄尺上的尺端。两尺垂直时尺带最短，看到直角标记再点「登记读数」。',
  ],
  loose: [
    '单独标记散落瓷片',
    '瓷沿西边还有一块松脱的小片。点「标记散落瓷片」记下它的原位。稍后要托起的是这块散片，半埋的瓷沿还要留在原处复测。',
  ],
  frame: [
    '圈出清理范围',
    '先在瓷沿旁的虚线区点选方格框的中心。看预览轮廓，把瓷沿和北侧泥壁都留在框内，再点「放下方格框」。',
  ],
  scale: [
    '摆好黑白比例尺',
    '在方格南侧的虚线区里点一下，选定黑白尺的中点。看预览，确认尺子没有压住瓷片，再点「放入比例尺」。清泥前后都要拍全这把尺，方便比较露出的范围。',
  ],
  before: [
    '拍下清泥前的原貌',
    '清泥会改变瓷片露出的范围。让瓷沿、散片、泥壁和比例尺两端都入镜，再点「按快门」。水浑时也可以用方格草图记录。',
  ],
  clean: [
    '清出瓷沿和泥壁的交界',
    '沿浅色瓷沿拖动，再扫到北侧泥壁底部。点「检查接触线」找缺口，连成一段后停手。',
  ],
  trace: [
    '描出两层泥的分界',
    '看瓷沿后方的泥壁。侧光下，上层是细泥，下层夹着砂粒。用实线沿砂粒上缘从一个金点拖到另一个金点，取样时就能避开两层泥的交界。',
  ],
  after: [
    '对照原状复拍泥壁',
    '层界已经记下。取样会在泥壁上留下小孔，先从清泥前的方向拍一张。让露出的泥层、瓷沿、散片和整把比例尺都入镜，再点「按快门」。',
  ],
  sample: [
    '在泥层内取样',
    '选一层，在泥壁高亮处点一下。实线上方是细泥，下方含砂。避开交界和壁脚的散泥。',
  ],
  label: [
    '把管签和取样孔对上',
    '选出与泥样层位相符的管签，再点泥壁上圈出的取样孔，记下原位和深度。',
  ],
  atB: [
    '换到黄尺的四米端',
    '沿黄尺游到四米刻度，点「从四米端起算」。这次从另一头量回瓷沿，看看两次读数能不能指向同一个断口。',
  ],
  end: [
    '找回初测的断口',
    '瓷沿两头各有一处断口。对照初测位置，点选当时搭尺的那一端。',
  ],
  repeatTape: [
    '从四米端量回断口',
    '沿黄尺把尺带移到最短处，点「登记读数」。手板会换算成从零端起算的距离。断口相同、偏差不超过 0.1 米，复测就完成了。',
  ],
  review: [
    '对照原状找到散片',
    '对照清泥前的记录，在瓷沿旁找到松脱的小片，点「核对原位散片」。',
  ],
  tray: [
    '把承托盘送到散片下方',
    '点浅色散片，或沿箭头把托盘拖到散片下方。用盘底托稳瓷片，保护脆弱的断面。',
  ],
  lift: [
    '连盘托起散片',
    '承托盘已经垫在散片下面。点「连盘托起瓷片」，让散片保持原来的朝向，随托盘一起离开海床。',
  ],
  pack: [
    '给散片单独装盒',
    '找到承托盘旁的容器，点「装入带签容器」。这块散片有了单独的标签，接收人就能顺着标签查到它在海床上的位置。',
  ],
  basket: [
    '把样管和容器放入回收篮',
    '沿黄尺游回零端。核对样管和容器的标签，在导向绳旁点「把容器放入回收篮」。',
  ],
  send: [
    '通知水面组收篮',
    '样管和散片都已入篮。在篮旁点「示意收篮」，观察篮子离开海床。接下来要把现场观察留给下一位队员。',
  ],
  finish: [
    '写下交接手记',
    '把记录能证实的现象写在第一栏，再给下一位队员留一个待查的问题。',
  ],
  done: [
    '本次潜水调查已交接',
    '打开潜水案卷，可以并排看清泥前后的记录，核对每次复测的偏差、泥样的出处和散片的去向。',
  ],
}

function stepGuide(step: Step, relaying: boolean, sketching: boolean, traceReady: boolean) {
  if (step === 'trace' && traceReady)
    return [
      guide.trace[0],
      sectionEvidence + '。侧光会改变泥面的明暗，所以判断两层泥的分界时，要看砂粒从哪里开始连续出现。',
    ]
  if (relaying && step === 'zero')
    return ['找回原来的零端', '沿导向绳找到原来的测点。在虚线圈里选点，重新固定黄尺零端。']
  if (relaying && step === 'orient')
    return ['沿原测点重新布线', '带着尺盘游到原来的四米测点，在虚线圈内选点并固定末端。这样就能沿用前次的测量记录。']
  if (sketching && step === 'before')
    return ['画下清泥前的原貌', '分别画出瓷沿和散片的轮廓。看得清的边缘用实线，被泥遮住的部分用虚线。']
  if (sketching && step === 'after')
    return ['补画清泥后的剖面', '层界已经记下。现在在方格纸上重画瓷沿和散片，再在图的北侧补一段泥壁的接触线，留下取样前的全貌。']
  return guide[step]
}

const touches: Partial<Record<Touch, string>> = {
  woodHook: '搭尺在断木上',
  pin: '标记钢钎入木处',
  rimHook: '搭尺在瓷沿断口',
  loose: '标记散落瓷片',
  atB: '从四米端起算',
  review: '核对原位散片',
  lift: '连盘托起瓷片',
  pack: '装入带签容器',
  basket: '把容器放入回收篮',
  send: '示意收篮',
}
const toolHandles: Partial<Record<Step, string>> = {
  zero: '拿起基线尺',
  orient: '继续放基线',
  frame: '取用方格框',
  scale: '取用比例尺',
  woodTape: '使用断木测尺',
  rimTape: '使用瓷沿测尺',
  repeatTape: '使用复测尺',
  before: '记录原状',
  after: '记录清理面',
  clean: '使用拨泥工具',
  trace: '描泥层界线',
  sample: '使用取样管',
  label: '核对样管',
  end: '选择复测断口',
  tray: '使用承托盘',
}
const headings = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const taskTool: Record<TaskId, string> = {
  base: '基线尺',
  wood: '测绘尺',
  steel: '侧光灯',
  finds: '测绘尺',
  original: '绘图手板',
  section: '绘图手板',
  samples: '取样管',
  measure: '复测尺',
  recover: '承托盘',
  basket: '回收篮',
}
const stepTool: Partial<Record<Step, string>> = {
  loose: '绘图手板',
  frame: '方格框',
  scale: '比例尺',
  clean: '拨泥工具',
  label: '样管标签',
  pack: '带签容器',
  finish: '交接手记',
  done: '交接手记',
}
const cardinal = (a: number) => headings[Math.round(degrees(a) / 45) % 8]
function navigationHint(pose: Pose, target: Station, aspect: number) {
  const point = project(pose, xyz(target), aspect)
  const inFrame = point && point.u > 0.035 && point.u < 0.965 && point.v > 0.065 && point.v < 0.9
  if (inFrame && reachable(pose, target)) return null
  const name = target.name
  const bearing = sight(pose, target)
  const horizontal = Math.hypot(target.east - pose.x, target.north - pose.z)
  const direction = wrap(bearing.yaw - pose.yaw)
  // Leave room for the last metre of approach instead of alternating between descent and swimming.
  const outOfReach = bearing.range > reachLimit(pose)
  if (outOfReach && Math.hypot(pose.h - target.height, 1) > reachLimit(pose))
    return { text: '离底太高，按住 E 或右下角的「－」下潜。', turn: false }
  if (Math.abs(direction) > 0.82 || (point && (point.u < 0.035 || point.u > 0.965)))
    return { text: '向' + (direction > 0 ? '右' : '左') + '转头，朝' + cardinal(bearing.yaw) + '找' + name + '。', turn: true }
  if (outOfReach)
    return {
      text: '向' + cardinal(bearing.yaw) + '游近' + name + '，水平距离 ' + horizontal.toFixed(1) + ' m。',
      turn: !inFrame || Math.abs(direction) > 0.15,
    }
  return { text: bearing.pitch < pose.pitch ? '再向下看一点。' : '把视线稍微抬高。', turn: true }
}
function draftText() {
  try {
    return JSON.parse(notebook.session.getItem('nanhai-handover-draft') ?? '{}') as {
      known?: string
      open?: string
    }
  } catch {
    return {}
  }
}
function traceInstruction(progress: ReturnType<typeof traceProgress>, uncertain: boolean) {
  if (progress.ready) return '实线已达标。收录后，描线和观察依据会一起存入案卷。'
  if (uncertain) return '虚线只标记待查处。选「实线 · 可见」再沿层界描。'
  if (progress.cm)
    return '还差 ' + (minTraceCm - progress.cm).toFixed(1) + ' cm。沿层界把实线向左或向右延长。'
  if (progress.dashed) return '已有的虚线只作待查记录。现在用实线再描一段。'
  return '松开后只保留沿层界画准的一段，可以分几笔画。'
}
function PenTools({
  uncertain,
  select,
  undo,
  empty,
}: {
  uncertain: boolean
  select(dashed: boolean): void
  undo(): void
  empty: boolean
}) {
  return (
    <div className="nh-pen-tools" role="group" aria-label="画笔和撤回">
      <button className="nh-small" aria-pressed={!uncertain} onClick={() => select(false)}>
        实线 · 可见
      </button>
      <button className="nh-small" aria-pressed={uncertain} onClick={() => select(true)}>
        虚线 · 待查
      </button>
      <button className="nh-small" disabled={empty} onClick={undo}>
        撤回一笔
      </button>
    </div>
  )
}
function SlateOptions<T extends string>({
  heading,
  options,
  value,
  onChange,
  label,
}: {
  heading: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  label?: (value: T) => string
}) {
  const name = useId()
  return (
    <fieldset className="nh-slate-options">
      <legend>{heading}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
          {label ? label(option) : option}
        </label>
      ))}
    </fieldset>
  )
}
function RepeatComparison({ first, last }: { first: Reading; last: Repeat }) {
  const along = tenth(Math.abs(first.chainage - last.a))
  const across = tenth(Math.abs(first.offset - last.offset))
  return (
    <div className="nh-repeat">
      <table aria-label="同一零端下的初测和复测，单位米">
        <thead>
          <tr><th scope="col">单位 m</th><th scope="col">初测</th><th scope="col">复测</th><th scope="col">相差</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">距零端</th>
            <td>{first.chainage.toFixed(1)}</td><td>{last.a.toFixed(1)}</td>
            <td data-larger={along > across}>{along.toFixed(1)}</td>
          </tr>
          <tr>
            <th scope="row">{first.side}侧垂距</th>
            <td>{first.offset.toFixed(1)}</td><td>{last.offset.toFixed(1)}</td>
            <td data-larger={across > along}>{across.toFixed(1)}</td>
          </tr>
        </tbody>
      </table>
      <div>
        复测从四米端量得 {last.b.toFixed(1)} m，已换算到零端。
        沿尺和垂距相互垂直，两个差值作直角边，斜边就是平面偏差 {last.delta.toFixed(2)} m。
      </div>
    </div>
  )
}
export function DiveSurvey({ state, act, checkpoint }: { state: Survey; act: Act; checkpoint?: Pose }) {
  const [selection, setSelection] = useState(readChoice)
  const [sceneReturn, setSceneReturn] = useState<{ selection: typeof selection; name: string }>()
  const [tasksOpen, setTasksOpen] = useState(false)
  const workbook = useRef<HTMLDivElement>(null)
  const { task: choice, resume } = selection
  const w = state.work,
    old = state.dive,
    picked = tasks.find((t) => t.id === choice),
    chosenStep = picked ? taskStep(picked.id, w, old) : null,
    step = w.handover ? 'done' : (chosenStep ?? stepFor(w, old)),
    doneChoice = !!picked && !chosenStep && step !== 'done',
    blocked = doneChoice ? undefined : prerequisite(step, w, old),
    topic = step === 'done' ? taskOf('done') : (picked ?? taskOf(step))
  const steps = topic.steps.filter((s) => s !== 'done')
  const destination = resume && taskStep(resume, w, old) ? resume : null
  const nextTask = blocked ? availableTask(blocked.task, w, old)
    : destination ? availableTask(destination, w, old) : taskOf(step).id
  const nextName = tasks.find((task) => task.id === nextTask)!.name
  const cam = useRef<DiveControls>(null),
    frame = useRef<HTMLElement>(null),
    [pose, setPose] = useState(() => lastView(checkpoint)),
    initial = useRef(pose)
  const [aspect, setAspect] = useState(1.68),
    [feedback, setFeedback] = useState(''),
    [notice, setNotice] = useState(''),
    [previewFoot, setPreviewFoot] = useState<number | null>(null)
  const [previewTray, setPreviewTray] = useState<number | null>(null)
  const [previewCells, setPreviewCells] = useState<number[] | null>(null)
  const [showGap, setShowGap] = useState(false)
  const [drop, setDrop] = useState<{ tool: Placement; point: BedPoint } | null>(null)
  const [pencil, setPencil] = useState<Moment | null>(null),
    [uncertain, setUncertain] = useState(false)
  const [selectedLayer, setLayer] = useState<Layer>('上层'),
    [tag, setTag] = useState<Layer>('上层')
  const layer = w.compare ? (w.tubes[0]?.layer === '上层' ? '下层' : '上层') : selectedLayer
  const [draft, setDraft] = useState(draftText),
    [full, setFull] = useState(false)
  const tap = useRef<{ button: HTMLButtonElement; id: number; x: number; y: number } | null>(null)
  const lastTap = useRef<{ x: number; y: number; time: number } | null>(null)
  const target = targetFor(step, w)
  const near = reachable(pose, target)
  const working = !doneChoice && !blocked
  const placing = working && isPlacement(step) ? step : null
  const point = placing && drop?.tool === placing ? drop.point : null
  const placement = placing && point ? checkPlacement(placing, point, w, pose) : null
  const dropIssue = placement?.issue ?? ''
  const navigationTarget = placement?.target ?? target
  const controlsAbove = !!placing && (project(pose, xyz(navigationTarget), aspect)?.v ?? 0) > 0.72
  const recordStep = working && (step === 'before' || step === 'after') ? step : null
  const drawing =
    !!recordStep && (pencil === recordStep || (pencil === null && w.sketches[recordStep].length > 0))
  const [photographInstead, setPhotographInstead] = useState<Moment | null>(null)
  const sketching = drawing && photographInstead !== recordStep
  const progress = step === 'trace' ? traceProgress(w.trace) : null
  const [title, explanation] = step === 'sample' && w.compare
    ? ['另取' + layer + '对照样', '第一管已登记。在高亮的' + layer + '取样，或取消本次对照。']
    : stepGuide(step, !!w.relaying, sketching, !!progress?.ready)
  const evidence = taskEvidence(topic.id, w, old)
  const showProgress = working && ['orient', 'loose', 'clean', 'sample', 'label'].includes(step)
  const before = w.records.before
  const overlaySketch = sketching && step === 'after' && before?.method === 'sketch'
  const compareBefore = working && !overlaySketch && (step === 'after' || step === 'review' || step === 'end')
  const traceHint = step === 'trace' ? traceIssue(pose) : ''
  const foot = previewFoot ?? w.tape?.foot ?? 0
  const sceneTape =
    w.tape && w.baseline?.b && !w.relaying
      ? { site: tapeSite(w), foot, anchor: fromLine(w.baseline, foot) }
      : null
  const tape =
    working && (step === 'woodTape' || step === 'rimTape' || step === 'repeatTape') ? sceneTape : null
  const alignment = tape && tapeAlignment(w, foot)
  const aligned = alignment === 'aligned'
  const gap = step === 'clean' ? contactGap(w.cells) : undefined
  const contact = gap === undefined
  const mode = tape
    ? 'tape'
    : step === 'clean'
      ? 'brush'
      : step === 'trace' || step === 'sample' || step === 'label'
        ? step
        : step === 'tray'
          ? 'slide'
          : null
  const moment = recordStep ?? 'before'
  const firstReading = readingFor(w, old, 'rim'),
    lastRepeat = w.repeats.at(-1),
    tube = w.tubes.at(-1)
  const hole = working && near && step === 'label' && tube && !behindSection(pose)
    ? project(pose, wallPoint(tube.point), aspect)
    : null
  const span = tape && tapeSpan(w)
  const optionalTube = step === 'sample' && w.compare
  const showCompare =
    !w.handover && !['inBasket', 'sent'].includes(w.recovery) &&
    w.tubes.length === 1 && tube?.label && reachable(pose, wall) &&
    ((working && step === 'atB') || (doneChoice && topic.id === 'samples'))
  useEffect(() => {
    setPreviewFoot(null)
    setPreviewTray(null)
    setPreviewCells(null)
    setDrop(null)
    setFeedback('')
    setUncertain(false)
    setShowGap(false)
  }, [step, choice])
  useEffect(() => {
    if (workbook.current) workbook.current.scrollTop = 0
  }, [step, choice, tasksOpen])
  useEffect(() => {
    saveChoice(selection)
  }, [selection])
  useEffect(() => {
    setFeedback('')
  }, [pose.x, pose.z, pose.h, pose.yaw, pose.pitch, pose.lamp, pose.turbid])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  useEffect(() => {
    try {
      notebook.session.setItem('nanhai-handover-draft', JSON.stringify(draft))
    } catch {
      /* optional draft */
    }
  }, [draft])
  function choose(task: TaskId | null, resume: TaskId | null = null) {
    setSceneReturn(undefined)
    setTasksOpen(false)
    setFeedback('')
    setNotice('')
    setSelection({ task, resume })
  }
  function switchFromScene(target: Step) {
    const task = taskOf(target)
    choose(task.id)
    if (task.id !== topic.id) setSceneReturn({ selection, name: topic.name })
  }
  function send(op: Operation, view = cam.current?.pose() ?? pose) {
    setNotice('')
    const action = {
      ...op,
      ...((op.op === 'read' || op.op === 'foot') && w.tape ? { site: w.tape.site } : {}),
      type: 'fieldwork' as const,
      version: 2 as const,
      pose: view,
    }
    const next = applyWork(w, old, action)
    setFeedback(next.hint)
    if (next.work !== w) {
      if (sceneReturn && taskStep(topic.id, next.work, old) !== step) setSceneReturn(undefined)
      void act(action)
    }
    return next.work !== w
  }
  function checkContact() {
    if (!send({ op: 'stop' }) && !contact) setShowGap(true)
  }
  function selectPen(dashed: boolean) {
    setUncertain(dashed)
    setFeedback('')
  }
  function markPin() {
    const view = cam.current?.pose() ?? pose
    if (!reachable(view, pin)) {
      setFeedback('看到了钢钎，再游近金属杆和木板相接的位置。')
      return
    }
    if (w.pin) {
      setNotice('钢钎入木处已标记，位置已记入测绘图。')
      return
    }
    if (send({ op: 'touch', target: 'pin' }, cam.current?.sideLight() ?? view))
      setNotice('已用侧光确认入木处，钢钎位置已记入测绘图。')
  }
  function touch(target: Touch) {
    if (target === 'pin') {
      markPin()
      return
    }
    if (send({ op: 'touch', target }) && (doneChoice || step !== target)) switchFromScene(target)
  }
  function aimDrop(view: Pose, uv: UV, ratio: number) {
    if (!placing) return false
    const hit = intersect(view, uv, ratio, 1, placementHeight(placing))
    setNotice('')
    if (!hit) {
      setFeedback('向下看，让准星落在泥面上。')
      setDrop(null)
      return true
    }
    setFeedback('')
    setDrop({ tool: placing, point: { east: hit[0], north: hit[2] } })
    return true
  }
  function photo() {
    const c = cam.current
    if (!recordStep || !c) return
    const reason = shotIssue(c.pose(), c.aspect(), step === 'after' ? w.records.before : undefined, w.scaleAt)
    if (reason) {
      setFeedback('')
      setPose(c.pose())
      return
    }
    send({ op: 'record', moment: recordStep, method: 'photo', aspect: c.aspect(), image: c.capture() })
  }
  const light = () => {
    cam.current?.rake()
    setFeedback('')
  }
  // Explain a nearby misplaced tool first. Once the diver turns away, guide them back to the work area.
  const navigation = working && step !== 'done' && step !== 'finish' && !(placement?.near && !placement.target)
    ? navigationHint(pose, navigationTarget, aspect)
    : null
  let hint = navigation?.text || feedback || dropIssue || ''
  if (working && near && !navigation && step === 'clean') {
    if (contact) hint = '瓷沿和壁脚已经露出一段连续交界。点「停手，保留剖面」转到描线。'
    else if (showGap && gap !== undefined && pose.silt <= 0.65) hint = gapInstruction(gap)
    else if (pose.silt > 0.65) hint = '悬停片刻，等浮泥沉下去再轻扫。'
  }
  if (!hint && working && (step === 'sample' || step === 'label') && behindSection(pose)) hint = faceSection
  if (working && step === 'end' && lastRepeat) {
    const retry = lastRepeat.end === 'rim' ? '断口选对了，再搭尺量一次垂距。' : '选到了远侧断端，请改选靠黄尺的断口。'
    hint = '上次偏差 ' + lastRepeat.delta.toFixed(2) + ' m。' + retry + hint
  }
  if (!hint && tape && !aligned)
    hint = '尺带还斜着，往' + (alignment === 'towardsEnd' ? '四米端' : '零端') + '移。'
  if (!hint && working && near && traceHint) hint = traceHint
  if (!hint && recordStep && !sketching && near)
    hint = shotIssue(pose, aspect, step === 'after' ? w.records.before : undefined, w.scaleAt)
  const sceneSteps = tasks.map((t) => taskStep(t.id, w, old)).filter((s): s is Step => !!s)
  if (!w.loose && !sceneSteps.includes('loose')) sceneSteps.push('loose')
  const tool = recordStep && !sketching ? '水下相机' : (stepTool[step] ?? taskTool[topic.id])
  return (
    <main
      className="wrap nh-main nh-dive"
      ref={frame}
      onPointerDownCapture={(e) => {
        lastTap.current = null
        const b = (e.target as Element).closest('button')
        if (e.pointerType === 'touch' && b && !b.disabled && !b.closest('.nh-dive-pad,.nh-dive-height'))
          tap.current = { button: b, id: e.pointerId, x: e.clientX, y: e.clientY }
      }}
      onPointerCancelCapture={() => {
        tap.current = null
      }}
      onPointerUpCapture={(e) => {
        // A touch can reveal a button under the finger before the browser synthesizes its click.
        if (e.pointerType === 'touch' && (e.target as Element).closest('.nh-dive-canvas,.nh-work-surface')) {
          lastTap.current = { x: e.clientX, y: e.clientY, time: performance.now() }
          return
        }
        const start = tap.current
        if (!start || start.id !== e.pointerId) return
        tap.current = null
        if (
          Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9 ||
          (e.target as Element).closest('button') !== start.button
        )
          return
        // Some touch browsers omit the compatibility click immediately after a camera drag.
        lastTap.current = { x: e.clientX, y: e.clientY, time: performance.now() }
        e.preventDefault()
        start.button.click()
      }}
      onClickCapture={(e) => {
        const last = lastTap.current
        // The tapped control can move or disappear before a native compatibility click arrives.
        if (
          e.detail &&
          last &&
          performance.now() - last.time < 450 &&
          Math.hypot(e.clientX - last.x, e.clientY - last.y) < 12
        ) {
          lastTap.current = null
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      <header className="nh-heading">
        <h1>南海Ⅰ号 · 海底调查 <span>教学模拟</span></h1>
        <div className="nh-actions">
          {document.fullscreenEnabled && (
            <button
              className="nh-small"
              onClick={() => {
                const action = full ? document.exitFullscreen() : frame.current?.requestFullscreen()
                void action?.catch(() => setFeedback('当前浏览器无法全屏，可继续在视野中操作。'))
              }}
            >
              {full ? '退出全屏' : '全屏作业'}
            </button>
          )}
          <a className="nh-text-link" href="#archive">
            潜水案卷 <Icon name="arrow" size={15} />
          </a>
        </div>
      </header>
      <div className="nh-dive-grid">
        <section className="nh-dive-station" aria-label="潜水作业面">
          <DiveCamera
            ref={cam}
            initial={initial.current}
            work={
              previewCells
                ? { ...w, cells: [...w.cells, ...previewCells] }
                : previewTray === null
                  ? w
                  : { ...w, slide: previewTray }
            }
            tape={sceneTape}
            onTap={(view, point, width, height, travel) => {
              if (w.handover) return false
              if (working && near && mode) {
                if (mode === 'sample' || mode === 'label') {
                  setFeedback(behindSection(view) ? faceSection : mode === 'sample'
                    ? '请点保留泥壁上的高亮处，避开壁脚的散泥。'
                    : '请点泥壁上圈出的取样孔。')
                } else if (mode === 'slide') setFeedback('点箭头指向的浅色散片，或拖动盘边。')
                else if (mode === 'tape') setFeedback('沿黄尺的虚线区移动尺端，也可以在手板上微调。')
                return true
              }
              if (hitsPin(view, point, width, height)) {
                markPin()
                return true
              }
              return travel <= 3 && aimDrop(view, point, width / height)
            }}
            onPose={(p) => {
              setPose(p)
              if (cam.current) setAspect(cam.current.aspect())
            }}
          >
            <div className="nh-depth">
              <small>水深</small>
              <b>
                {(25 - pose.h).toFixed(1)} <i>m</i>
              </b>
            </div>
            <div className="nh-compass" aria-label={'航向 ' + degrees(pose.yaw) + ' 度'}>
              <span className="nh-compass-ticks" />
              <b>
                {cardinal(pose.yaw)} · {String(degrees(pose.yaw)).padStart(3, '0')}°
              </b>
            </div>
            <div className="nh-view-label">{!doneChoice ? tool : '自由调查'}</div>
            <div className="nh-dive-focus" aria-hidden="true">
              <i />
            </div>
            {placing && (
              <PlacementGuide
                tool={placing}
                work={w}
                pose={pose}
                aspect={aspect}
                point={point}
                issue={dropIssue}
              />
            )}
            {near && working && mode && !traceHint && (
              <Surface
                key={step}
                mode={mode}
                work={w}
                tapeFoot={tape?.foot}
                pose={pose}
                aspect={aspect}
                uncertain={uncertain}
                layer={layer}
                label={sampleLabel(tag)}
                issue={setFeedback}
                brushGap={mode === 'brush' && showGap && pose.silt <= 0.65 ? gap : undefined}
                send={send}
                onSlide={mode === 'slide' ? setPreviewTray : setPreviewFoot}
                onBrush={setPreviewCells}
                onDisturb={(n) => cam.current?.disturb(n)}
                focusView={() => cam.current?.focusView()}
              />
            )}
            {!w.handover &&
              sceneSteps.map((s) => {
                if (prerequisite(s, w, old) || (working && near && mode)) return null
                const direct = touches[s as Touch],
                  active = s === step && !doneChoice
                const label = direct ?? (!active ? toolHandles[s] : undefined)
                if (!label) return null
                return (
                  <Handle
                    key={s}
                    at={targetFor(s, w)}
                    pose={pose}
                    aspect={aspect}
                    title={label}
                    switchTo={!direct && topic.id !== taskOf(s).id ? taskOf(s).name : undefined}
                    compact={!active && (s !== 'pin' || near)}
                    onUse={() => (direct ? touch(s as Touch) : switchFromScene(s))}
                  />
                )
              })}
            {w.pin && picked?.id === 'steel' && (
              <Handle at={pin} pose={pose} aspect={aspect} title="查看已标记的钢钎" onUse={markPin} />
            )}
            {working && step === 'end' && (
              <>
                <Handle
                  at={rim}
                  pose={pose}
                  aspect={aspect}
                  title="选近黄尺的断端"
                  onUse={() => send({ op: 'end', end: 'rim' })}
                />
                <Handle
                  at={farBreak}
                  pose={pose}
                  aspect={aspect}
                  title="选远侧的断端"
                  onUse={() => send({ op: 'end', end: 'other' })}
                />
              </>
            )}
            {hole && tube && hole.u > 0 && hole.u < 1 && hole.v > 0 && hole.v < 1 && (
              <button
                className="nh-hole"
                aria-label="在取样孔核对管签"
                style={{ left: hole.u * 100 + '%', top: hole.v * 100 + '%' }}
                onClick={() => send({ op: 'label', point: tube.point, label: sampleLabel(tag) })}
              />
            )}
            {notice && (
              <div className="nh-scene-notice" aria-hidden="true">
                <Icon name="check" size={15} />
                {notice}
              </div>
            )}
            {(near || !!point) && working && (
              <div className="nh-tool-action" data-above={controlsAbove}>
                {placing && (
                  <div className="nh-place-controls">
                    <button
                      onClick={() =>
                        aimDrop(
                          cam.current?.pose() ?? pose,
                          { u: 0.5, v: 0.5 },
                          cam.current?.aspect() ?? aspect,
                        )
                      }
                    >
                      用准星选点
                    </button>
                    {point && (
                      <button
                        disabled={!!dropIssue}
                        onClick={() => send({ op: 'placeTool', tool: placing, point })}
                      >
                        {placeLabels[placing]}
                      </button>
                    )}
                  </div>
                )}
                {tape && (
                  <button
                    disabled={previewFoot !== null || (!aligned && step !== 'repeatTape')}
                    onClick={() => send({ op: 'read' })}
                  >
                    登记读数 · {bedDistance(tape.site, tape.anchor).toFixed(2)} m
                  </button>
                )}
                {recordStep && !sketching && (
                  <button onClick={photo}>
                    <Icon name="camera" size={16} /> 按快门
                  </button>
                )}
                {step === 'clean' && (
                  <button onClick={checkContact}>
                    {contact ? '停手，保留剖面' : '检查接触线'}
                  </button>
                )}
              </div>
            )}
          </DiveCamera>
          <div className="nh-dive-instruments">
            <div>
              <small>离底</small> <b data-testid="dive-height">{pose.h.toFixed(1)} m</b>
            </div>
            <div>
              <small>能见距</small> <b>{visibility(pose).toFixed(1)} m</b>
            </div>
            <button aria-label="潜水灯" aria-pressed={pose.lamp} onClick={() => cam.current?.light()}>
              潜水灯 {pose.lamp ? '开' : '关'}
            </button>
            <button aria-pressed={pose.lamp && !!pose.sideLight} onClick={light}>
              侧光
            </button>
            <button
              aria-label="高浑浊"
              aria-pressed={!!pose.turbid}
              onClick={() => cam.current?.conditions(!pose.turbid)}
            >
              浑水 {pose.turbid ? '开' : '关'}
            </button>
          </div>
        </section>
        <div className="nh-workbook" ref={workbook}>
          <aside className="nh-handboard" aria-label="潜水手板" data-step={step}>
            <DiveChecklist
              work={w}
              log={old}
              current={topic}
              open={tasksOpen}
              setOpen={setTasksOpen}
              onPick={choose}
            >
              <div className="nh-lesson" aria-live="polite">
                {sceneReturn && !tasksOpen && step !== 'done' && (
                  <div className="nh-scene-return">
                    <span>已切到{topic.name}</span>
                    <button
                      className="nh-small"
                      onClick={() => choose(sceneReturn.selection.task, sceneReturn.selection.resume)}
                    >
                      返回{sceneReturn.name}
                    </button>
                  </div>
                )}
                <div className="nh-step-line">
                  <h2>{topic.name}</h2>
                  {doneChoice || step === 'done' ? (
                    <span><Icon name="check" size={15} />已完成</span>
                  ) : topic.id === 'steel' || optionalTube ? (
                    <span>选做</span>
                  ) : (
                    <span>第 {steps.indexOf(step) + 1} / {steps.length} 步</span>
                  )}
                  {tasksOpen && <small>滚动查看全部 {tasks.length} 项</small>}
                </div>
                {!doneChoice && <h3 className="nh-task-title">{title}</h3>}
                <p role={blocked ? 'status' : undefined}>
                  {doneChoice ? evidence : blocked ? blocked.reason : explanation}
                  {blocked && nextTask !== blocked.task && '还缺「' + nextName + '」的记录，可以从这里补起。'}
                </p>
              </div>
            </DiveChecklist>
            <div className="nh-step-tools" hidden={tasksOpen}>
              {(doneChoice || blocked) && (
                <button
                  className="nh-small nh-next-task"
                  onClick={() => {
                    if (blocked) choose(nextTask, destination ?? topic.id)
                    else if (destination) choose(nextTask, nextTask === destination ? null : destination)
                    else choose(null)
                  }}
                >
                  {blocked ? '先做' : '继续'}{nextName}<Icon name="arrow" size={15} />
                </button>
              )}
              {hint && (
                <p className="nh-feedback" role="status">
                  <Icon name="compass" size={17} /><span>{hint}</span>
                  {navigation?.turn && (
                    <button className="nh-small" onClick={() => cam.current?.lookAt(navigationTarget)}>
                      转向目标
                    </button>
                  )}
                </p>
              )}
              {working && step === 'pin' && (
                <button className="nh-small" onClick={() => choose(null)}>跳过，返回主线</button>
              )}
              {placing === 'orient' && w.baseline && (
                <p className="nh-payout">
                  已放尺{' '}
                  <b>
                    {Math.min(lineLength, bedDistance(w.baseline.a, reelPoint(pose))).toFixed(2)} /{' '}
                    {lineLength.toFixed(2)} m
                  </b>
                  {point && <> · 选点距零端 {bedDistance(w.baseline.a, point).toFixed(2)} m</>}
                </p>
              )}
              {topic.id === 'base' && w.baseline?.b && !w.handover && (
                <button className="nh-small" onClick={() => send({ op: 'relay', cancel: !!w.relaying })}>
                  {w.relaying ? '取消重放' : '沿原测点重放基线'}
                </button>
              )}
              {(topic.id === 'steel' || notice) && (
                <small className="nh-provenance">
                  调查队在打捞前使用过这根钢钎，后来清到左舷板时才发现它。角度、露出长度和周围泥面为教学复原。{' '}
                  <a href={sourceFor('formation').url} target="_blank" rel="noreferrer">
                    发掘记录 · 第 8 页 ↗
                  </a>
                </small>
              )}
              {tape && (
                <>
                  <div className="nh-reading">
                    <span>
                      {step === 'repeatTape' ? '从末端' : '从零点'}{' '}
                      <b>{(step === 'repeatTape' ? lineLength - tape.foot : tape.foot).toFixed(1)} m</b>
                    </span>
                    <span>尺带 <b>{bedDistance(tape.site, tape.anchor).toFixed(2)} m</b></span>
                    {aligned && <strong>∟ 已垂直</strong>}
                  </div>
                  {near && span && (
                    <div className="nh-adjust" role="group" aria-label="微调尺端">
                      {([-1, 1] as const).map((dir) => (
                        <button
                          key={dir}
                          className="nh-small"
                          disabled={previewFoot !== null || (dir < 0 ? foot <= tenth(span.min) : foot >= tenth(span.max))}
                          onClick={() => send({ op: 'foot', foot: tenth(foot + dir / 10) })}
                        >
                          往{dir < 0 ? '零端' : '四米端'}移一格
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              {recordStep && (
                <div className="nh-slate-tools">
                  <button
                    className="nh-small"
                    onClick={() => {
                      if (sketching) {
                        setPhotographInstead(recordStep)
                        setPencil(null)
                      } else {
                        setPencil(recordStep)
                        setPhotographInstead(null)
                      }
                      setFeedback('')
                    }}
                  >
                    {sketching ? '改用相机' : '用方格草图记录'}
                  </button>
                  {step === 'before' && (
                    <button className="nh-quiet" onClick={() => send({ op: 'brush', cells: [] })}>
                      尝试清泥
                    </button>
                  )}
                  {overlaySketch && (
                    <small>灰线是清泥前的草图</small>
                  )}
                  {sketching && (
                    <>
                      <Sketch
                        editable
                        anchors={[...(w.loose ? [loose] : []), ...(readingFor(w, old, 'rim') ? [rim] : [])]}
                        lines={w.sketches[moment]}
                        ghost={overlaySketch ? w.sketches.before : []}
                        uncertain={uncertain}
                        onLine={(line) => send({ op: 'line', moment, line })}
                        focusView={() => cam.current?.focusView()}
                      />
                      <PenTools
                        uncertain={uncertain}
                        select={selectPen}
                        undo={() => send({ op: 'undo', moment })}
                        empty={!w.sketches[moment].length}
                      />
                      <button
                        className="nh-small nh-save-drawing"
                        onClick={() => send({ op: 'record', moment, method: 'sketch', aspect })}
                      >
                        收录草图
                      </button>
                    </>
                  )}
                </div>
              )}
              {working && progress && (
                <div className="nh-slate-tools nh-trace-tools">
                  <PenTools
                    uncertain={uncertain}
                    select={selectPen}
                    undo={() => send({ op: 'undoTrace' })}
                    empty={!w.trace.length}
                  />
                  <div className="nh-trace-progress" aria-live="polite">
                    <div>
                      <b>
                        实线横跨 {progress.cm} cm{!progress.ready && '，需 ' + minTraceCm + ' cm'}
                      </b>
                      <span>待查虚线 {progress.dashed} 笔</span>
                    </div>
                    <progress
                      value={Math.min(progress.cm, minTraceCm)}
                      max={minTraceCm}
                      aria-label="层界实线进度"
                    />
                    {traceInstruction(progress, uncertain)}
                  </div>
                  <button
                    className="nh-small nh-save-drawing"
                    disabled={!near || !!traceHint || !progress.ready}
                    onClick={() => send({ op: 'observe', evidence: sectionEvidence })}
                  >
                    收录层界观察
                  </button>
                </div>
              )}
              {working && optionalTube && (
                <button
                  className="nh-small"
                  onClick={() => {
                    if (send({ op: 'compare', cancel: true })) choose(destination)
                  }}
                >
                  取消对照样
                </button>
              )}
              {working && step === 'sample' && !w.compare && (
                <SlateOptions<Layer>
                  heading="目标泥层"
                  options={['上层', '下层']}
                  value={layer}
                  onChange={(value) => {
                    setLayer(value)
                    setFeedback('')
                  }}
                />
              )}
              {working && step === 'label' && tube && (
                <SlateOptions<Layer>
                  heading={'管签 · 距泥壁顶 ' + tube.depth.toFixed(1) + ' cm'}
                  options={['上层', '下层']}
                  value={tag}
                  onChange={(value) => {
                    setTag(value)
                    setFeedback('')
                  }}
                  label={sampleLabel}
                />
              )}
              {working && step === 'end' && firstReading && lastRepeat && (
                <RepeatComparison first={firstReading} last={lastRepeat} />
              )}
              {compareBefore && before && (
                <figure className="nh-comparison">
                  <figcaption>
                    清理前的{before.method === 'photo' ? '照片' : '草图'}
                    <small>朝{cardinal(before.pose.yaw)} · {degrees(before.pose.yaw)}°</small>
                  </figcaption>
                  <ViewRecord item={before} />
                </figure>
              )}
              {showCompare && (
                <button
                  className="nh-small"
                  onClick={() => {
                    if (w.compare || send({ op: 'compare' }))
                      choose('samples', destination ?? (working ? choice : null))
                  }}
                >
                  {w.compare ? '继续对照样' : '另取一管对照样'}<small aria-hidden="true">选做</small>
                </button>
              )}
              {working && step === 'finish' && (
                <div className="nh-handover">
                  {(
                    [
                      ['known', '能确认什么'],
                      ['open', '哪里还待查'],
                    ] as const
                  ).map(([id, label]) => (
                    <label key={id}>
                      {label}
                      <textarea
                        maxLength={400}
                        value={draft[id] ?? ''}
                        onChange={(e) => setDraft({ ...draft, [id]: e.target.value })}
                      />
                    </label>
                  ))}
                  <button
                    className="nh-primary"
                    onClick={() => send({ op: 'finish', known: draft.known ?? '', open: draft.open ?? '' })}
                  >
                    提交交接手记
                  </button>
                </div>
              )}
              {step === 'done' && (
                <a className="nh-primary" href="#archive">
                  查看本潜案卷
                </a>
              )}
              {showProgress && evidence && (
                <p className="nh-entry-record"><Icon name="check" size={16} />{evidence}</p>
              )}
            </div>
          </aside>
          <section className="nh-map-page" aria-label="现场测绘图">
            <div className="nh-map-caption">
              <h2>基线测绘图</h2>
              <span><i aria-hidden="true" />你的位置与朝向{navigation && '　◎ 目标'}</span>
            </div>
            <DivePlan log={old} pose={pose} work={w} target={navigation ? navigationTarget : undefined} />
          </section>
        </div>
      </div>
      <p id="dive-keys" className="nh-keys">
        <span><kbd>W A S D</kbd> 游动</span>
        <span><kbd>Q</kbd> 上浮 <kbd>E</kbd> 下潜</span>
        <span><kbd>方向键</kbd> 或拖动空白处转头</span>
        <span><kbd>L</kbd> 潜水灯</span>
        <span className="nh-touch-keys">按住方向键游动，滑动空白处转头，用 ＋ / － 升沉。</span>
      </p>
    </main>
  )
}
