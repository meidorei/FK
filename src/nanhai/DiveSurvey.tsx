import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../icons'
import { sourceFor } from './catalog'
import { degrees, sight, visibility, wrap, type Pose } from './dive'
import { bedDistance, fromLine, lineLength, reelPoint, type BedPoint } from './baseline'
import { DiveCamera, lastView, type DiveControls } from './DiveCamera'
import { DivePlan } from './DivePlan'
import { DiveChecklist, readChoice, saveChoice, taskEvidence, taskNotes } from './DiveChecklist'
import { PlacementGuide, placeLabels } from './PlacementGuide'
import { Handle, Sketch, Surface, ViewRecord } from './FieldTools'
import {
  applyWork,
  at,
  availableTask,
  contactGap,
  gapInstruction,
  farBreak,
  grainEvidence,
  hitsPin,
  intersect,
  isPlacement,
  placementHeight,
  placementIssue,
  loose,
  pin,
  prerequisite,
  project,
  readingFor,
  reachable,
  rim,
  sampleLabel,
  xyz,
  shotIssue,
  stepFor,
  tapeSite,
  targetFor,
  taskOf,
  tasks,
  taskStep,
  traceIssue,
  wall,
  type Layer,
  type Moment,
  type Operation,
  type Placement,
  type UV,
  type Step,
  type TaskId,
  type Touch,
} from './fieldwork'
import type { Act, Survey } from './journal'
import './dive.css'

const guide: Record<Step, [string, string, string]> = {
  zero: [
    '在绳脚旁固定零端',
    '按住 E 或「－」沿导向绳下潜。在绳脚旁的虚线区点一块空泥面，看清落点后按「固定基线零端」。',
    '零端是所有沿尺读数的共同起点。选在绳旁，下一位队员能沿绳找回来。',
  ],
  orient: [
    '亲手放出四米黄尺',
    '转向北，带着尺盘向前游。接近四米时，在断木与瓷沿之间的净空带点选末端，预览尺向，再按「固定四米端」。',
    '两端固定且尺带拉直后，沿尺里程和垂距才有共同的参照。',
  ],
  woodHook: [
    '给断木搭尺',
    '沿黄尺往前游，在右侧找断木。把第二把尺的零端搭在断木面向黄尺的一端。',
    '选择能重复找到的断口，下次才量得到同一个点。',
  ],
  woodTape: [
    '量下断木的位置',
    '沿黄尺点按或拖动另一尺端，观察尺带长度。找到最短处后登记。',
    '两尺垂直时距离最短。沿尺里程、侧别和垂距能把断木画回图上。',
  ],
  pin: [
    '找到钢钎入木处',
    '游近左舷木板，点钢钎杆身、入木点或旁边的标签。潜水灯会转到侧面，照出接触点。',
    '这处接触留下了现代调查的痕迹。它能帮助区分先后发生的事。',
  ],
  rimHook: [
    '寻找半埋的瓷沿',
    '沿黄尺继续向前，在左侧泥面找一段弧形瓷沿，把尺端搭在靠黄尺的断口。',
    '弧线有两个端点，选定一个才能做独立复测。',
  ],
  rimTape: [
    '量下瓷沿断口',
    '低头看第二把尺和黄尺的交点。沿黄尺点按或拖动尺端，观察「尺带」读数，找到最短处再按「登记读数」。',
    '原位读数能让另一位队员回到这块泥面。',
  ],
  loose: [
    '记下旁边的散落瓷片',
    '向瓷沿左侧看，指出泥面上已经松脱的小片，把它的位置标在图上。',
    '待提取瓷片要有自己的位置。半埋的瓷沿留在原处供复测。',
  ],
  frame: [
    '放下方格框',
    '点瓷沿旁的泥面来移动框中心。看预览框是否包住作业面并留出北壁，再按「放下方格框」。',
    '保留的泥壁能与清理后的泥面对照。',
  ],
  scale: [
    '给比例尺选落点',
    '在方格近侧点选黑白尺的中点。让两端落在平泥上、避开散片，再按「放入比例尺」。',
    '同一张照片里有完整尺刻，别人才能从影像读出瓷片的大小。',
  ],
  before: [
    '留下清理前记录',
    '让尺的两端、瓷沿、散片和泥面都入镜，再按快门。水太浑时，选「用方格草图记录」，标出两片瓷的位置，遮住的边缘画虚线。',
    '下一次拨泥就会改变现场。这份记录保存瓷片最初露出多少。',
  ],
  clean: [
    '沿瓷沿轻拨松泥',
    '沿露出的弧线轻扫，再扫开紧挨北侧泥壁的浮泥。保留泥壁，接触线连续时自己停手。',
    '露出瓷沿与覆泥的交界，就能观察埋藏关系。继续清深会带走证据。',
  ],
  trace: [
    '侧光下描出层界',
    '点「侧光」，在泥壁上拖出砂粒连续出现的那条线。模糊处可换虚线，在「观察依据」里选出看到的变化，再收录层界。',
    '光线会改变泥土的颜色，颗粒和接触面能供下一位队员复核。',
  ],
  after: [
    '复拍清理面',
    '回到接近原来的取景，记录新露出的瓷沿和泥壁。也可以在同一方格上补画。',
    '这份记录能和原状对读，也能留下取泥样之前的剖面。',
  ],
  sample: [
    '在层内取一管泥样',
    '选定要了解的泥层，点泥壁上属于这一层的内部，让管口避开交界。',
    '来源单一的泥样才容易解释。散泥和交界处都可能混入别层。',
  ],
  label: [
    '给样管留出处',
    '核对管签，在剖面上点回刚取样留下的小孔。深度从保留泥壁顶面算起。',
    '图上的点、层位、深度和管签要能互相对应。',
  ],
  atB: [
    '游到黄尺另一端',
    '沿黄尺往前游到末端的四米刻度，从这一头重新起算。',
    '换一个起算端独立测量，可以查出看错刻度或选错断口。',
  ],
  end: [
    '重新选定复测断口',
    '回看原位记录，在瓷沿上亲手选一个断端，搭好复测尺。',
    '只有量到同一端点，两次换算结果才可比较。',
  ],
  repeatTape: [
    '从末端量回断口',
    '沿黄尺移动交点，登记从末端读到的距离。手板会换算到原来的零点。',
    '偏差大于一格时，原读数和这次读数都要保留。',
  ],
  review: [
    '核对待提取瓷片',
    '对照原状记录，在方格旁找到已经登记的散片，核对后再放承托盘。',
    '文物离底后，标签仍然要能指回原位。',
  ],
  tray: [
    '把承托盘移到瓷片下',
    '沿海床把盘从左向右推到散片下方，可拖动盘边或点按要送到的位置。',
    '先承托住脆弱的断面，再让瓷片离开海床。',
  ],
  lift: ['平稳托起散片', '在散片处提起已经就位的承托盘。', '连盘平托，可保持这块小片的方向和完整性。'],
  pack: [
    '装入带签容器',
    '把托起的散片放入旁边的容器，封好与原位图对应的标签。',
    '单件单签使水面接收者也能查回这片瓷从哪里来。',
  ],
  basket: [
    '沿绳返回回收篮',
    '带着容器沿黄尺游回零点，把容器放进导向绳旁的篮内。',
    '在固定位置交接，能核对样管、文物和各自的出处。',
  ],
  send: [
    '交接回收篮',
    '在篮旁核对标签，示意水面组收篮，留在水下观察它离底。',
    '吊篮携带已封存的样品和文物，交接记录留在手板上。',
  ],
  finish: [
    '留下交接手记',
    '各写一句这次能确认的现象，以及下一位队员还要查什么。',
    '下一位队员既能找到原位，也知道哪些判断仍有疑问。',
  ],
  done: [
    '本潜已交接',
    '可以在案卷中并排查看清理前后记录、取样出处和回收交接。',
    '现场记录和未解决的问题一起交给下一位队员。',
  ],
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
function draftText() {
  try {
    return JSON.parse(sessionStorage.getItem('nanhai-handover-draft') ?? '{}') as {
      known?: string
      open?: string
    }
  } catch {
    return {}
  }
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
export function DiveSurvey({ state, act, checkpoint }: { state: Survey; act: Act; checkpoint?: Pose }) {
  const [selection, setSelection] = useState(readChoice)
  const { task: choice, resume } = selection
  const w = state.work,
    old = state.dive,
    picked = tasks.find((t) => t.id === choice),
    chosenStep = picked ? taskStep(picked.id, w, old) : null,
    step = w.handover ? 'done' : (chosenStep ?? stepFor(w, old)),
    doneChoice = !!picked && !chosenStep && step !== 'done',
    blocked = doneChoice ? undefined : prerequisite(step, w, old),
    [title, instruction, why] = guide[doneChoice && picked ? picked.steps[0] : step],
    topic = step === 'done' ? taskOf('done') : (picked ?? taskOf(step))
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
  const [failedChecks, setFailedChecks] = useState(0)
  const [showGap, setShowGap] = useState(false)
  const [drop, setDrop] = useState<{ tool: Placement; point: BedPoint } | null>(null)
  const [pencil, setPencil] = useState<Moment | null>(null),
    [uncertain, setUncertain] = useState(false)
  const [layer, setLayer] = useState<Layer>('上层'),
    [tag, setTag] = useState<Layer>('上层'),
    [basis, setBasis] = useState<string>(grainEvidence[0])
  const [draft, setDraft] = useState(draftText),
    [full, setFull] = useState(false)
  const tap = useRef<{ button: HTMLButtonElement; id: number; x: number; y: number } | null>(null)
  const lastTap = useRef<{ x: number; y: number; time: number } | null>(null)
  const target = targetFor(step, w),
    near = reachable(pose, target),
    bearing = sight(pose, target)
  const working = !doneChoice && !blocked
  const placing = working && isPlacement(step) ? step : null
  const point = placing && drop?.tool === placing ? drop.point : null
  const dropIssue = placing && point ? placementIssue(placing, point, w, pose) : ''
  const recordStep = working && (step === 'before' || step === 'after') ? step : null
  const drawing =
    !!recordStep && (pencil === recordStep || (pencil === null && w.sketches[recordStep].length > 0))
  const [photographInstead, setPhotographInstead] = useState<Moment | null>(null)
  const sketching = drawing && photographInstead !== recordStep
  const traceHint = step === 'trace' ? traceIssue(pose) : ''
  const foot = previewFoot ?? w.tape?.foot ?? 0
  const sceneTape =
    w.tape && w.baseline?.b && !w.relaying
      ? { site: tapeSite(w), foot, anchor: fromLine(w.baseline, foot) }
      : null
  const tape =
    working && (step === 'woodTape' || step === 'rimTape' || step === 'repeatTape') ? sceneTape : null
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
  const lastRepeat = w.repeats.at(-1),
    tube = w.tubes.at(-1)
  const direction = wrap(bearing.yaw - pose.yaw)
  useEffect(() => {
    setPreviewFoot(null)
    setPreviewTray(null)
    setPreviewCells(null)
    setDrop(null)
    setFeedback('')
    setUncertain(false)
    setFailedChecks(0)
    setShowGap(false)
  }, [step, choice])
  useEffect(() => {
    saveChoice(selection)
  }, [selection])
  useEffect(() => {
    if (failedChecks < 2) return
    setShowGap(true)
    const timer = window.setTimeout(() => setShowGap(false), 9000)
    return () => window.clearTimeout(timer)
  }, [failedChecks])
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
      sessionStorage.setItem('nanhai-handover-draft', JSON.stringify(draft))
    } catch {
      /* optional draft */
    }
  }, [draft])
  function choose(task: TaskId | null, resume: TaskId | null = null) {
    setFeedback('')
    setNotice('')
    setSelection({ task, resume })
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
    if (next.work !== w) void act(action)
    return next.work !== w
  }
  function checkContact() {
    if (!send({ op: 'stop' }) && !contact) setFailedChecks((count) => count + 1)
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
    if (send({ op: 'touch', target }) && (doneChoice || step !== target)) choose(taskOf(target).id)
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
  let hint = feedback || notice || dropIssue
  if (working && near && step === 'clean') {
    if (contact) hint = '瓷沿和壁脚已经露出一段连续交界。点「停手，保留剖面」转到描线。'
    else if (showGap && gap !== undefined && pose.silt <= 0.65) hint = gapInstruction(gap)
  }
  if (!hint && working && step === 'end' && lastRepeat)
    hint = '上次换算偏差 ' + lastRepeat.delta.toFixed(2) + ' m。对照靠黄尺的断口再挂尺。'
  const projected = project(pose, xyz(target), aspect)
  const inFrame =
    projected && projected.u > 0.035 && projected.u < 0.965 && projected.v > 0.065 && projected.v < 0.9
  if (!hint && working && (!near || !inFrame) && step !== 'done' && step !== 'finish') {
    if (step === 'zero' && pose.h > 1.65) hint = '按住 E 或画面右下的「－」沿绳下降。'
    else if (Math.abs(direction) > 0.82 || (projected && (projected.u < 0.035 || projected.u > 0.965)))
      hint =
        '向' + (direction > 0 ? '右' : '左') + '转头，朝' + cardinal(bearing.yaw) + '找' + target.name + '。'
    else if (bearing.range > (pose.turbid ? 1.35 : 1.85))
      hint = '向' + cardinal(bearing.yaw) + '游近' + target.name + '，约 ' + bearing.range.toFixed(1) + ' m。'
    else hint = bearing.pitch < pose.pitch ? '再向下看一点。' : '把视线稍微抬高。'
  }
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
        <div>
          <p className="nh-overline">南海Ⅰ号 · 原址调查</p>
          <h1>第一人称海底调查</h1>
        </div>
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
              />
            )}
            {!w.handover &&
              sceneSteps.map((s) => {
                if (prerequisite(s, w, old)) return null
                const direct = touches[s as Touch],
                  active = s === step && !doneChoice
                const label = direct ?? (!active && !(working && near && mode) ? toolHandles[s] : undefined)
                if (!label) return null
                return (
                  <Handle
                    key={s}
                    at={targetFor(s, w)}
                    pose={pose}
                    aspect={aspect}
                    title={label}
                    compact={!active && s !== 'pin'}
                    onUse={() => (direct ? touch(s as Touch) : choose(taskOf(s).id))}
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
            {working && step === 'sample' && (
              <Handle
                at={at([-1.13, 0.04, 3.02])}
                pose={pose}
                aspect={aspect}
                title="试取散泥"
                onUse={() => send({ op: 'sample', point: { u: -1, v: 1 }, layer })}
              />
            )}
            {notice && (
              <div className="nh-scene-notice" aria-hidden="true">
                <Icon name="check" size={15} />
                {notice}
              </div>
            )}
            {(near || !!point) && working && (
              <div className="nh-tool-action">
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
                  <button onClick={() => send({ op: 'read' })}>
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
        <div className="nh-workbook">
          <aside className="nh-slate nh-handboard" aria-label="潜水手板" data-step={step}>
            <DiveChecklist work={w} log={old} current={topic} onPick={choose} />
            <div className="nh-lesson">
              <div className="nh-worksite">
                <span>{taskNotes[topic.id].spot}</span>
              </div>
              <small className="nh-guide-label">{doneChoice ? '已完成 · 作业回顾' : blocked ? '开始前先补一项记录' : '现在做什么'}</small>
              <h3 className="nh-task-title">{doneChoice ? topic.name + '已完成' : blocked ? '先做' + nextName : title}</h3>
              <p>
                {blocked ? taskNotes[nextTask].brief : topic.id === 'base' && w.relaying && step === w.relaying
                  ? step === 'zero'
                    ? '沿绳找到前次的零端测点。在虚线圈里选点，再固定零端。'
                    : '带尺游到原来的四米测点。在圈内选点并固定末端，前次测量即可对回同一位置。'
                  : doneChoice
                    ? taskNotes[topic.id].brief
                    : instruction}
              </p>
              {(doneChoice || blocked) && (
                <button className="nh-small nh-next-task" onClick={() => {
                  if (blocked) choose(nextTask, destination ?? topic.id)
                  else if (destination) choose(nextTask, nextTask === destination ? null : destination)
                  else choose(null)
                }}>
                  {blocked ? '先做' : '继续'}{nextName}<Icon name="arrow" size={15} />
                </button>
              )}
              <div className="nh-purpose">
                <small>为什么</small>
                <p role={blocked ? 'status' : undefined}>{blocked?.reason ?? why}</p>
              </div>
              <div className="nh-entry-record">
                <small>手板记录</small>
                <p>{taskEvidence(topic.id, w, old)}</p>
              </div>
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
            </div>
            {hint && (
              <p className="nh-feedback" role="status">
                {hint}
              </p>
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
              <div className="nh-reading">
                <span>
                  {step === 'repeatTape' ? '从末端' : '从零点'}{' '}
                  <b>{(step === 'repeatTape' ? lineLength - tape.foot : tape.foot).toFixed(1)} m</b>
                </span>
                <span>
                  尺带 <b>{bedDistance(tape.site, tape.anchor).toFixed(2)} m</b>
                </span>
              </div>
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
                {sketching && (
                  <>
                    <Sketch
                      editable
                      anchors={[...(w.loose ? [loose] : []), ...(readingFor(w, old, 'rim') ? [rim] : [])]}
                      lines={w.sketches[moment]}
                      ghost={moment === 'after' ? w.sketches.before : []}
                      uncertain={uncertain}
                      onLine={(line) => send({ op: 'line', moment, line })}
                    />
                    <div className="nh-actions">
                      <button
                        className="nh-small"
                        aria-pressed={uncertain}
                        onClick={() => setUncertain(!uncertain)}
                      >
                        {uncertain ? '虚线 · 待查' : '实线 · 可见'}
                      </button>
                      <button className="nh-small" onClick={() => send({ op: 'undo', moment })}>
                        撤回一笔
                      </button>
                      <button
                        className="nh-small"
                        onClick={() => send({ op: 'record', moment, method: 'sketch', aspect })}
                      >
                        收录草图
                      </button>
                    </div>
                  </>
                )}
                {step === 'before' && (
                  <button className="nh-quiet" onClick={() => send({ op: 'brush', cells: [] })}>
                    尝试清泥
                  </button>
                )}
              </div>
            )}
            {working && step === 'trace' && (
              <div className="nh-slate-tools">
                <button
                  className="nh-small"
                  aria-pressed={uncertain}
                  onClick={() => setUncertain(!uncertain)}
                >
                  {uncertain ? '虚线 · 待查' : '实线 · 可见'}
                </button>
                <SlateOptions
                  heading="观察依据"
                  options={[...grainEvidence, '只有颜色改变']}
                  value={basis}
                  onChange={setBasis}
                />
                <button
                  className="nh-small"
                  disabled={!near || !!traceHint}
                  onClick={() => send({ op: 'observe', evidence: basis })}
                >
                  收录层界观察
                </button>
              </div>
            )}
            {working && step === 'sample' && (
              <SlateOptions<Layer>
                heading="目标泥层"
                options={['上层', '下层']}
                value={layer}
                onChange={setLayer}
              />
            )}
            {working && step === 'label' && tube && (
              <SlateOptions<Layer>
                heading={'管签 · 距泥壁顶 ' + tube.depth.toFixed(1) + ' cm'}
                options={['上层', '下层']}
                value={tag}
                onChange={setTag}
                label={sampleLabel}
              />
            )}
            {!w.handover &&
              !w.compare &&
              !['inBasket', 'sent'].includes(w.recovery) &&
              w.tubes.length === 1 &&
              tube?.label &&
              reachable(pose, wall) && (
                <button
                  className="nh-small"
                  onClick={() => {
                    setLayer(tube?.layer === '上层' ? '下层' : '上层')
                    if (send({ op: 'compare' })) choose('samples')
                  }}
                >
                  另取一管对照样
                </button>
              )}
            {working && (step === 'after' || step === 'review' || step === 'end') && w.records.before && (
              <figure className="nh-comparison">
                <figcaption>
                  对照清理前记录 · {cardinal(w.records.before.pose.yaw)} {degrees(w.records.before.pose.yaw)}°
                </figcaption>
                <ViewRecord item={w.records.before} />
              </figure>
            )}
            {working && step === 'end' && lastRepeat && (
              <p>
                初测 {(readingFor(w, old, 'rim')?.chainage ?? 0).toFixed(1)} m · 上次换算{' '}
                {lastRepeat.a.toFixed(1)} m
              </p>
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
          </aside>
          <section className="nh-map-page" aria-label="现场测绘图">
            <h2>基线测绘图</h2>
            <DivePlan log={old} pose={pose} work={w} />
          </section>
        </div>
      </div>
      <p id="dive-keys" className="nh-keys">
        <b>W A S D</b> 游动　<b>Q / E</b> 升沉　拖动画面或按方向键转头　点实物操作。触屏可长按游动键。
      </p>
    </main>
  )
}
