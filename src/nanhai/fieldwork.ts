import {
  camera,
  clamp,
  datum,
  focalRatio,
  sight,
  siteFor,
  validPose,
  visibility,
  water,
  wrap,
  type DiveLog,
  type Pose,
  type Reading,
  type SiteId,
  type Station,
  type WorldPoint,
} from './dive'
import { bedDistance, fromLine, lineLength, onLine, tautEnd, type Baseline, type BedPoint } from './baseline'

export const timber = siteFor('timber')!
export const rim = siteFor('rim')!
function station(id: string, name: string, east: number, height: number, north: number): Station {
  return { id, code: '', name, east, height, north }
}
export const pin = { ...water.fieldwork.pin, id: 'pin', code: '', name: '钢钎入木处' }
export const pinTip: WorldPoint = [1.29, 0.45, 1.78]
export const loose = { ...water.fieldwork.loose, id: 'loose', code: '', name: '散落瓷片' }
export const ropeFoot: BedPoint = { east: -0.12, north: 0 }
export const basket = station('basket', '绳边回收篮', -0.52, 0.25, 0.09)
export const farEnd = station('far', '黄尺末端', 0, 0.17, 4)
export const farBreak = station('other', '另一处断边', -0.935, 0.115, 3.44)
export const frameCorner = station('frame', '方格框落脚处', -1.075, 0.08, 3.02)
export const scaleEnds: [WorldPoint, WorldPoint] = [
  [-1.055, 0.066, 3.01],
  [-0.555, 0.066, 3.01],
]
export const scaleSpot = station(
  'scale',
  '比例尺落点',
  (scaleEnds[0][0] + scaleEnds[1][0]) / 2,
  scaleEnds[0][1],
  scaleEnds[0][2],
)
export const tray = station('tray', '承托盘', loose.east - 0.19, 0.032, loose.north - 0.02)
export const box = station('box', '水下标本容器', loose.east - 0.22, 0.17, loose.north + 0.19)
export const patch = water.fieldwork.section
export const frameCentre = station(
  'frame-centre',
  '瓷沿旁的试掘面',
  (patch.left + patch.right) / 2,
  0.085,
  (patch.front + patch.back) / 2,
)
export type Placement = 'zero' | 'orient' | 'frame' | 'scale'
export function isPlacement(step: Step): step is Placement {
  return step === 'zero' || step === 'orient' || step === 'frame' || step === 'scale'
}
export function placedScale(centre?: BedPoint): [WorldPoint, WorldPoint] {
  return centre
    ? [
        [centre.east - 0.25, scaleEnds[0][1], centre.north],
        [centre.east + 0.25, scaleEnds[1][1], centre.north],
      ]
    : scaleEnds
}
export function frameCorners(centre?: BedPoint): WorldPoint[] {
  const left = centre ? centre.east - 0.47 : patch.left - 0.03,
    right = centre ? centre.east + 0.47 : patch.right + 0.02
  const front = centre ? centre.north - 0.35 : patch.front - 0.035,
    back = centre ? centre.north + 0.35 : patch.back + 0.012
  return [
    [left, 0.072, front],
    [right, 0.072, front],
    [right, 0.237, back],
    [left, 0.237, back],
  ]
}
export function placementHeight(tool: Placement) {
  return tool === 'frame' ? frameCentre.height : tool === 'scale' ? scaleSpot.height : 0.077
}
export const endLateralLimit = 0.4,
  endSlack = 0.2
export function placementIssue(tool: Placement, point: BedPoint, w: Work, pose: Pose): string {
  return checkPlacement(tool, point, w, pose).issue
}
export function checkPlacement(tool: Placement, point: BedPoint, w: Work, pose: Pose) {
  if (!point || !Number.isFinite(point.east) || !Number.isFinite(point.north))
    return { issue: '向下看，选海床上的落点。', near: false, target: null }
  const site = station('drop', '选好的落点', point.east, placementHeight(tool), point.north)
  const near = reachable(pose, site)
  const areaIssue = placementAreaIssue(tool, point, w)
  if (areaIssue) return { issue: areaIssue, near, target: null }
  if (!near) return { issue: '游近选好的落点，让它留在眼前。', near, target: site }
  return { issue: pose.lamp ? '' : '打开潜水灯，看清要放工具的泥面。', near, target: site }
}
function placementAreaIssue(tool: Placement, point: BedPoint, w: Work): string {
  if (w.relaying && (tool === 'zero' || tool === 'orient')) {
    const mark = tool === 'zero' ? w.baseline?.a : w.baseline?.b
    return mark && bedDistance(point, mark) <= 0.13 ? '' : '把尺端移到原测点的虚线圈里，让前次读数还能复核。'
  }
  if (tool === 'zero') {
    if (Math.hypot(point.east / 0.38, point.north / 0.45) > 1) return '在导向绳脚旁的虚线圈内另选一处泥面。'
    if (bedDistance(point, ropeFoot) < 0.085)
      return '零端压在导向绳脚上，往旁边的泥面挪一点。'
  }
  if (tool === 'orient') {
    if (!w.baseline) return '先在导向绳旁固定零端。'
    const a = w.baseline.a,
      length = bedDistance(a, point)
    if (point.north < a.north || Math.abs(tautEnd(a, point).east) > endLateralLimit)
      return '把末端移向北侧的净空带，让尺带从断木与瓷沿之间经过。'
    if (length < lineLength - endSlack) return '尺带还松，再向北游一点，让四米刻度落到泥面。'
    if (length > lineLength + endSlack) return '已超过四米，向零端收回一点再选点。'
  }
  if (
    tool === 'frame' &&
    (Math.abs(point.east - frameCentre.east) > 0.15 || Math.abs(point.north - frameCentre.north) > 0.1)
  )
    return '把框中心移到瓷沿旁的虚线区，让北边一整条泥壁留在框内。'
  if (tool === 'scale') {
    const frame = w.frameAt ?? frameCentre
    if (
      Math.abs(point.east - frame.east) > 0.19 ||
      point.north < patch.front - 0.14 ||
      point.north > patch.front + 0.012
    )
      return '把尺的中点移到方格近侧的平泥面，避开瓷片和清理面。'
  }
  return ''
}
export const sectionZ = patch.front + ((patch.back - patch.front) * 4) / 5
export const behindSection = (p: Pose) => p.z >= sectionZ - 0.035
export const faceSection = '游到比例尺一侧，让保留的泥壁正面朝向你。'
export const wall = station('wall', '保留的泥壁', -0.79, 0.115, sectionZ)
export type UV = { u: number; v: number }
export type Layer = '上层' | '下层'
export type Moment = 'before' | 'after'
export type Line = { points: UV[]; uncertain: boolean }
export type RecordView = {
  method: 'photo' | 'sketch'
  pose: Pose
  image?: string
  lines?: Line[]
  anchors?: ('rim' | 'loose')[]
}
export const xyz = (s: Station): WorldPoint => [s.east, s.height, s.north]
export const at = (p: WorldPoint) => station('point', '', p[0], p[1], p[2])
export const wallPoint = ({ u, v }: UV): WorldPoint => [
  patch.left + u * (patch.right - patch.left),
  patch.top - patch.depth * v,
  sectionZ,
]
export const bedPoint = ({ u, v }: UV): WorldPoint => [
  patch.left + u * (patch.right - patch.left),
  0.085,
  patch.front + v * (patch.back - patch.front),
]
export const boundary = (u: number) => 0.48 + 0.09 * Math.sin(u * 6.5)
export const sectionEvidence = '上层细泥均匀，下层可见砂粒'
// Earlier journals also allowed the diver to record the second observation.
export const grainEvidence = [sectionEvidence, '砂粒沿接触面连续出现'] as const
export const cellAt = (p: UV) => Math.min(4, Math.floor(p.v * 5)) * 8 + Math.min(7, Math.floor(p.u * 8))
export function sweptCells(points: UV[]) {
  const cells = new Set<number>()
  points.forEach((b, i) => {
    const a = points[Math.max(0, i - 1)]
    const steps = Math.max(1, Math.ceil(Math.hypot((b.u - a.u) * patch.cols, (b.v - a.v) * patch.rows) * 2))
    for (let k = 0; k <= steps; k++)
      cells.add(cellAt({ u: a.u + ((b.u - a.u) * k) / steps, v: a.v + ((b.v - a.v) * k) / steps }))
  })
  return [...cells]
}
// Cells crossed by the buried part of the rim and the south face of the retained wall.
export const contactCells = [17, 18, 19, 20, 21]
const contactRuns = contactCells.slice(0, -2).map((start) => {
  const rim = [start, start + 1, start + 2]
  return [...rim, ...rim.map((cell) => cell + patch.cols)]
})
export function contactGap(cells: number[]): number | undefined {
  const gaps = contactRuns.map((run) => run.filter((cell) => !cells.includes(cell)))
  return gaps.reduce((best, gap) => (gap.length < best.length ? gap : best))[0]
}
export const contactReady = (cells: number[]) => contactGap(cells) === undefined
export function gapInstruction(cell: number) {
  const column = cell % patch.cols
  const side = column < 3 ? '西段' : column > 4 ? '东段' : '中段'
  return cell < 3 * patch.cols
    ? '瓷沿' + side + '还有浮泥。沿弧线轻扫圈出的一小段。'
    : '瓷沿' + side + '靠北侧泥壁的壁脚还有浮泥。贴着泥壁轻扫圈内泥面，保留壁面。'
}
export const exposed = (w: Work, u: number) =>
  w.cells.includes((patch.rows - 2) * patch.cols + Math.min(patch.cols - 1, Math.floor(u * patch.cols)))
export const sampleMargin = 0.13
// The far end of the section is indistinct. Keep the same visibility and span rules as earlier dives.
const traceLimit = 0.88
const minTraceSpan = 0.22
const wallWidthCm = (patch.right - patch.left) * 100
export const minTraceCm = Math.round(minTraceSpan * wallWidthCm * 10) / 10
export function traceProgress(lines: Line[]) {
  let left = 1,
    right = 0,
    dashed = 0
  for (const line of lines) {
    if (line.uncertain) {
      dashed++
      continue
    }
    for (const q of line.points) {
      left = Math.min(left, q.u)
      right = Math.max(right, q.u)
    }
  }
  const span = Math.max(0, right - left)
  return {
    dashed,
    cm: Math.floor(span * wallWidthCm * 10 + 1e-8) / 10,
    ready: span + 1e-10 >= minTraceSpan,
  }
}
export function traceMarkers(w: Work): UV[] {
  // Place both markers inside the same continuous, cleared stretch of the north wall.
  let start = 0,
    left = 0,
    right = 0
  for (let i = 0; i < patch.cols; i++) {
    const end = Math.min((i + 1) / patch.cols, traceLimit)
    if (!exposed(w, (i + 0.5) / patch.cols)) start = end
    else if (end - start > right - left) {
      left = start
      right = end
    }
  }
  const offset = Math.min(0.17, (right - left) / 2 - 0.03)
  if (offset * 2 < minTraceSpan) return []
  // Leave room for the end of the rim in front of the left side of the wall.
  const middle = clamp(0.54, left + offset + 0.03, right - offset - 0.03)
  return [middle - offset, middle + offset].map((u) => ({ u, v: boundary(u) }))
}
const onContact = (q: UV) => q.u <= traceLimit && Math.abs(q.v - boundary(q.u)) <= 0.18
// Sample between sparse pointer events too. Keep one continuous observed stretch, never bridge a gap.
export function traceSegment(w: Work, points: UV[]) {
  let best: UV[] = [],
    run: UV[] = []
  let low = 1,
    high = 0,
    bestSpan = 0
  function finish() {
    if (high - low > bestSpan) {
      best = run
      bestSpan = high - low
    }
    run = []
    low = 1
    high = 0
  }
  points.forEach((b, i) => {
    const a = points[i - 1] ?? b
    const n = Math.max(1, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v) * 48))
    for (let j = 1; j <= n; j++) {
      const q = j === n ? b : { u: a.u + (b.u - a.u) * j / n, v: a.v + (b.v - a.v) * j / n }
      if (!exposed(w, q.u) || !onContact(q)) {
        if (run.length) finish()
        continue
      }
      low = Math.min(low, q.u)
      high = Math.max(high, q.u)
      run.push(q)
    }
  })
  finish()
  if (best.length > 256)
    best = Array.from({ length: 256 }, (_, i) => best[Math.round(i * (best.length - 1) / 255)])
  return best
}
export const inUnit = (p: UV) => !!p && [p.u, p.v].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
export const tenth = (n: number) => Math.round(n * 10) / 10
export const project = (p: Pose, point: WorldPoint, aspect: number): UV | null => {
  const v = camera(p)(point)
  return v.depth < 0.065
    ? null
    : { u: 0.5 + (focalRatio * v.across) / v.depth / aspect, v: 0.5 - (focalRatio * v.up) / v.depth }
}
// Inverse of project. An actual ray hit determines the foot, brush cell or sample coordinates.
export function intersect(p: Pose, uv: UV, aspect: number, axis: 1 | 2, value: number): WorldPoint | null {
  const right = ((uv.u - 0.5) * aspect) / focalRatio,
    up = (0.5 - uv.v) / focalRatio
  const along = Math.cos(p.pitch) - up * Math.sin(p.pitch)
  const ray = [
    Math.cos(p.yaw) * right + Math.sin(p.yaw) * along,
    Math.sin(p.pitch) + Math.cos(p.pitch) * up,
    -Math.sin(p.yaw) * right + Math.cos(p.yaw) * along,
  ]
  const origin = [p.x, p.h, p.z]
  const dist = (value - origin[axis]) / ray[axis]
  if (!Number.isFinite(dist) || dist < 0.065) return null
  return [p.x + dist * ray[0], p.h + dist * ray[1], p.z + dist * ray[2]]
}
export const reachLimit = (p: Pose) => p.turbid ? 1.35 : 1.85
export function reachable(p: Pose, s: Station) {
  const v = camera(p)(xyz(s))
  return (
    validPose(p) &&
    sight(p, s).range <= reachLimit(p) &&
    v.depth > 0.07 &&
    Math.abs(v.across / v.depth) < 1.7 &&
    Math.abs(v.up / v.depth) < 0.67
  )
}
export function hitsPin(p: Pose, tap: UV, width: number, height: number) {
  if (width <= 0 || height <= 0 || sight(p, pin).range > Math.max(1.85, visibility(p))) return false
  const base = project(p, xyz(pin), width / height),
    tip = project(p, pinTip, width / height)
  if (!base || !tip) return false
  const dx = (tip.u - base.u) * width,
    dy = (tip.v - base.v) * height
  const x = (tap.u - base.u) * width,
    y = (tap.v - base.v) * height
  const t = clamp((x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(x - dx * t, y - dy * t) <= 20
}
export type Recovery = 'bed' | 'supported' | 'lifted' | 'packed' | 'inBasket' | 'sent'
export interface Tube {
  layer: Layer
  point: UV
  mark?: UV
  depth: number
  label?: string
}
export interface Repeat {
  b: number
  a: number
  offset: number
  delta: number
  end: 'rim' | 'other'
}
export interface Work {
  baseline: Baseline | null
  relaying?: 'zero' | 'orient'
  readings: Partial<Record<SiteId, Reading>>
  tape: { site: SiteId | 'repeat'; foot: number } | null
  pin: boolean
  loose: boolean
  frame: boolean
  scale: boolean
  frameAt?: BedPoint
  scaleAt?: BedPoint
  records: Partial<Record<Moment, RecordView>>
  sketches: Record<Moment, Line[]>
  cells: number[]
  stopped: boolean
  trace: Line[]
  evidence: string
  tubes: Tube[]
  compare: boolean
  atB: boolean
  end?: 'rim' | 'other'
  repeats: Repeat[]
  checked: boolean
  slide: number
  recovery: Recovery
  handover?: { known: string; open: string }
}
export const newWork = (): Work => ({
  baseline: null,
  readings: {},
  tape: null,
  pin: false,
  loose: false,
  frame: false,
  scale: false,
  records: {},
  sketches: { before: [], after: [] },
  cells: [],
  stopped: false,
  trace: [],
  evidence: '',
  tubes: [],
  compare: false,
  atB: false,
  repeats: [],
  checked: false,
  slide: 0,
  recovery: 'bed',
})
export const tasks = [
  { id: 'base', name: '布设基线', steps: ['zero', 'orient'] },
  { id: 'finds', name: '瓷片定位', steps: ['rimHook', 'rimTape', 'loose'] },
  { id: 'original', name: '原状记录', steps: ['frame', 'scale', 'before'] },
  { id: 'section', name: '清理与剖面', steps: ['clean', 'trace', 'after'] },
  { id: 'samples', name: '泥样出处', steps: ['sample', 'label'] },
  { id: 'measure', name: '断口复测', steps: ['atB', 'end', 'repeatTape'] },
  { id: 'recover', name: '散片托取', steps: ['review', 'tray', 'lift', 'pack'] },
  { id: 'wood', name: '断木定位', steps: ['woodHook', 'woodTape'] },
  { id: 'basket', name: '回收交接', steps: ['basket', 'send', 'finish', 'done'] },
  { id: 'steel', name: '钢钎观察', steps: ['pin'] },
] as const
// The recorded reference survives taking the tape up and laying it against the same two marks again.
export function visibleBaseline(w: Work): Baseline | null {
  return w.relaying === 'zero'
    ? null
    : w.relaying === 'orient' && w.baseline
      ? { a: w.baseline.a }
      : w.baseline
}
export type TaskId = (typeof tasks)[number]['id']
export type Step = (typeof tasks)[number]['steps'][number]
export const taskOf = (s: Step) => tasks.find((t) => (t.steps as readonly Step[]).includes(s))!
const goodRepeat = (w: Work) => w.repeats.some((r) => r.delta <= 0.1 && r.end === 'rim')
export function taskStep(id: TaskId, w: Work, old: DiveLog): Step | null {
  switch (id) {
    case 'base':
      return w.relaying ?? (w.baseline?.b ? null : w.baseline ? 'orient' : 'zero')
    case 'wood':
      return readingFor(w, old, 'timber') ? null : w.tape?.site === 'timber' ? 'woodTape' : 'woodHook'
    case 'steel':
      return w.pin ? null : 'pin'
    case 'finds':
      if (!readingFor(w, old, 'rim')) return w.tape?.site === 'rim' ? 'rimTape' : 'rimHook'
      return w.loose ? null : 'loose'
    case 'original':
      if (!w.frame) return 'frame'
      if (!w.scale) return 'scale'
      return w.records.before ? null : 'before'
    case 'section':
      if (!w.stopped) return 'clean'
      if (!w.evidence) return 'trace'
      return w.records.after ? null : 'after'
    case 'samples':
      if (w.tubes.some((t) => !t.label)) return 'label'
      return !w.tubes.length || w.compare ? 'sample' : null
    case 'measure':
      if (!w.atB) return 'atB'
      if (goodRepeat(w)) return null
      return w.tape?.site === 'repeat' && w.end ? 'repeatTape' : 'end'
    case 'recover':
      if (!w.checked) return 'review'
      if (w.recovery === 'bed') return 'tray'
      if (w.recovery === 'supported') return 'lift'
      return w.recovery === 'lifted' ? 'pack' : null
    case 'basket':
      if (w.handover) return null
      if (w.recovery === 'sent') return 'finish'
      return w.recovery === 'inBasket' ? 'send' : 'basket'
  }
}
// The second tube is optional. Once taken, it must still be labelled before going into the basket.
export function taskComplete(id: TaskId, w: Work, old: DiveLog) {
  return id === 'samples' ? !!w.tubes[0]?.label : !taskStep(id, w, old)
}
// Finish work at the four-metre end first. Measure the timber on the way back to the basket.
export function stepFor(w: Work, old: DiveLog): Step {
  if (w.handover) return 'done'
  // Keep an unfinished timber measurement from an earlier route attached to the slate.
  if (w.baseline?.b && !w.relaying && taskStep('wood', w, old) === 'woodTape') return 'woodTape'
  for (const t of tasks) {
    if (t.id === 'steel' || (t.id === 'samples' && w.compare)) continue
    const step = taskStep(t.id, w, old)
    if (step) return step
  }
  return 'done'
}
type Prerequisite = { task: TaskId; reason: string }
export function prerequisite(s: Step, w: Work, old: DiveLog): Prerequisite | undefined {
  switch (s) {
    case 'woodTape':
    case 'rimTape':
    case 'repeatTape':
    case 'atB':
      if (!w.baseline?.b || w.relaying) return { task: 'base', reason: '先在「布设基线」固定黄尺的两端，再沿这把尺读取位置。' }
      break
    case 'clean':
      if (!w.records.before) return { task: 'original', reason: '先留下原状照片或草图，清泥会改变这片泥面。' }
      break
    case 'sample':
      if (!w.records.after) return { task: 'section', reason: '先记录清理后的泥壁，取样会留下小孔。' }
      break
    case 'end':
      if (!readingFor(w, old, 'rim')) return { task: 'finds', reason: '先量下瓷沿断口，才能对照复测读数。' }
      if (w.relaying) return { task: 'base', reason: '先按原测点重新固定基线，复测才能沿用同一把尺。' }
      break
    case 'review':
      if (!w.loose) return { task: 'finds', reason: '先在泥面上登记散落瓷片的位置。' }
      if (!w.records.before) return { task: 'original', reason: '先留下散片的原状照片或草图，再核对原位。' }
      break
    case 'lift':
      if (!w.records.after) return { task: 'section', reason: '先完成剖面复拍或补画，留住散片离底前的现场。' }
      break
    case 'basket':
      if (w.recovery !== 'packed') return { task: 'recover', reason: '先把托起的散片装入带签容器，再放进回收篮。' }
      if (!w.tubes.length || w.tubes.some((t) => !t.label))
        return { task: 'samples', reason: '先给泥样标好出处，再把样管和文物一同交接。' }
      break
    case 'finish': {
      const missing = tasks.find((t) => t.id !== 'steel' && t.id !== 'basket' && taskStep(t.id, w, old))
      if (missing) return { task: missing.id, reason: '交接手记还缺「' + missing.name + '」的记录，可以游回现场补齐。' }
      break
    }
  }
}
// Follow the missing evidence back to work the diver can begin immediately.
export function availableTask(id: TaskId, w: Work, old: DiveLog): TaskId {
  const step = taskStep(id, w, old)
  const required = step && prerequisite(step, w, old)
  return required ? availableTask(required.task, w, old) : id
}
export const tapeSite = (w: Work) =>
  w.tape?.site === 'timber' ? timber : w.tape?.site === 'repeat' && w.end === 'other' ? farBreak : rim
export function tapeSpan(w: Work) {
  const { along, across } = onLine(w.baseline, tapeSite(w))
  return { min: Math.max(0, along - 0.65), max: Math.min(lineLength, along + 0.65), across }
}
// Use the unrounded projection for both the on-screen cue and the initial reading.
export function tapeAlignment(w: Work, foot: number) {
  const delta = onLine(w.baseline, tapeSite(w)).along - foot
  if (Math.abs(delta) <= 0.051) return 'aligned'
  return delta > 0 ? 'towardsEnd' : 'towardsZero'
}
export const footSite = (foot: number, line: Baseline | null) => ({
  ...station('foot', '第二把尺的尺端', 0, 0.09, 0),
  ...fromLine(line, foot),
})
export function targetFor(step: Step, w: Work): Station {
  switch (step) {
    case 'zero':
      return { ...datum, ...(w.relaying && w.baseline?.a), height: placementHeight(step) }
    case 'orient':
      return { ...farEnd, ...fromLine(w.baseline, lineLength), height: placementHeight(step) }
    case 'woodHook':
      return { ...timber, name: '断木' }
    case 'woodTape':
    case 'rimTape':
    case 'repeatTape':
      return footSite(w.tape!.foot, w.baseline)
    case 'pin':
      return pin
    case 'loose':
    case 'review':
    case 'lift':
      return loose
    case 'frame':
      return frameCentre
    case 'scale':
      return scaleSpot
    case 'trace':
    case 'sample':
    case 'label':
      return wall
    case 'atB':
      return { ...farEnd, ...fromLine(w.baseline, lineLength) }
    case 'tray':
      return tray
    case 'pack':
      return box
    case 'basket':
    case 'send':
    case 'finish':
    case 'done':
      return basket
    case 'before':
    case 'after':
      return station('record', '方格框', -0.88, 0.105, 3.26)
    default:
      return { ...rim, name: '瓷沿断口' }
  }
}
export function traceIssue(p: Pose) {
  if (behindSection(p)) return faceSection
  if (!p.lamp) return '点「侧光」打开潜水灯，照亮泥壁。'
  if (!p.sideLight) return '点视野下方的「侧光」，看泥壁上哪一段开始连续出现砂粒。'
  if (p.silt > 0.46) return '刚拨起的浮泥遮住了颗粒，悬停等它沉降。'
  return ''
}
export function shotIssue(p: Pose, aspect: number, before?: RecordView, scaleAt?: BedPoint) {
  if (!p.lamp) return '打开潜水灯，让尺刻和泥面显出来。'
  if (p.silt > 0.46) return '悬停等刚拨起的泥沉降。'
  if (p.pitch > -0.46) return '向下转动视角，把泥面收入画面。'
  if (sight(p, rim).range > 1.95) return '沿黄尺游近瓷沿，再取景。'
  if (behindSection(p)) return faceSection
  const ends = placedScale(scaleAt)
  const checks: [WorldPoint, string][] = [
    [ends[0], '比例尺左端'],
    [ends[1], '比例尺右端'],
    [xyz(rim), '瓷沿断口'],
    [xyz(loose), '散落瓷片'],
    [wallPoint({ u: 0.8, v: 0.5 }), '保留的泥壁'],
  ]
  for (const [point, name] of checks) {
    const v = project(p, point, aspect)
    if (!v || v.u < 0.04 || v.u > 0.96 || v.v < 0.05 || v.v > 0.95)
      return name + '出了画面，稍向后游并调整取景。'
    if (Math.hypot(point[0] - p.x, point[1] - p.h, point[2] - p.z) > visibility(p))
      return name + '在能见距离以外，可在方格上画出看得清的轮廓。'
  }
  if (
    before?.method === 'photo' &&
    (Math.abs(wrap(p.yaw - before.pose.yaw)) > 0.63 ||
      Math.hypot(p.x - before.pose.x, p.z - before.pose.z) > 0.82)
  )
    return '对照清理前的朝向和位置，从同一侧复拍。'
  return ''
}
export type Touch =
  | 'zero'
  | 'orient'
  | 'woodHook'
  | 'rimHook'
  | 'pin'
  | 'loose'
  | 'frame'
  | 'scale'
  | 'atB'
  | 'review'
  | 'lift'
  | 'pack'
  | 'basket'
  | 'send'
type Edit =
  | { op: 'touch'; target: Touch }
  | { op: 'placeTool'; tool: Placement; point: BedPoint }
  | { op: 'relay'; cancel?: boolean }
  | { op: 'foot'; foot: number; site?: SiteId | 'repeat' }
  | { op: 'read'; site?: SiteId | 'repeat' }
  | { op: 'slide'; fraction: number }
  | { op: 'line'; moment: Moment; line: Line }
  | { op: 'undo'; moment: Moment }
  | { op: 'record'; moment: Moment; method: 'sketch' | 'photo'; image?: string; aspect: number }
  | { op: 'brush'; cells: number[] }
  | { op: 'stop' }
  | { op: 'trace'; line: Line }
  | { op: 'undoTrace' }
  | { op: 'observe'; evidence: string }
  | { op: 'sample'; point: UV; layer: Layer }
  | { op: 'label'; point: UV; label: string }
  | { op: 'compare'; cancel?: boolean }
  | { op: 'end'; end: 'rim' | 'other' }
  | { op: 'finish'; known: string; open: string }
export type WorkAction = Edit & { type: 'fieldwork'; pose: Pose; version?: 2 }
export type Operation = Edit
export const sampleLabel = (layer: Layer) => '瓷沿旁的' + layer + '泥'
// North is up on the sketch sheet. The faint crosses correspond to surveyed positions.
export const sketchPoint = (s: Station): UV => ({
  u: (s.east + 1.38) / 1.03,
  v: (3.65 - s.north) / 0.68,
})
const drawnNear = (lines: Line[], point: UV) =>
  lines.some((l) => l.points.some((q) => Math.hypot(q.u - point.u, q.v - point.v) < 0.19))
function actionStep(a: Edit, w: Work): Step | null {
  switch (a.op) {
    case 'placeTool':
      return a.tool
    case 'touch':
      return a.target
    case 'foot':
    case 'read': {
      const site = w.tape?.site
      if (!site || (a.site && a.site !== site)) return null
      return site === 'timber' ? 'woodTape' : site === 'rim' ? 'rimTape' : 'repeatTape'
    }
    case 'line':
    case 'undo':
    case 'record':
      return a.moment
    case 'brush':
    case 'stop':
      return 'clean'
    case 'undoTrace':
    case 'observe':
      return 'trace'
    case 'slide':
      return 'tray'
    case 'compare':
    case 'relay':
      return null
    default:
      return a.op
  }
}
export function applyWork(w: Work, old: DiveLog, a: WorkAction): { work: Work; hint: string } {
  const p = a.pose
  const fail = (hint: string) => ({ work: w, hint })
  const save = (changes: Partial<Work>, hint = '') => ({ work: { ...w, ...changes }, hint })
  const stale = () => fail('这项作业的现场状态已改变，请核对手板上的记录。')
  if (!validPose(p) || w.handover) return stale()
  if (a.op === 'relay') {
    if (!w.baseline?.b) return stale()
    if (a.cancel) return w.relaying ? save({ relaying: undefined }) : stale()
    return w.relaying ? stale() : save({ relaying: 'zero' })
  }
  if (a.op === 'compare') {
    if (a.cancel) return w.compare ? save({ compare: false }) : stale()
    if (w.compare || w.tubes.length !== 1 || !w.tubes[0].label || ['inBasket', 'sent'].includes(w.recovery))
      return stale()
    return reachable(p, wall) ? save({ compare: true }) : fail('游回取样泥壁，再取另一层的对照样。')
  }
  const step = actionStep(a, w)
  if (!step) return stale()
  const blocked = prerequisite(step, w, old)
  if (blocked) return fail(blocked.reason)
  const task = taskOf(step)
  if (!task) return stale()
  const current = taskStep(task.id, w, old)
  // The detached sherd may be registered before the rim has been measured.
  if (step !== current && !(step === 'loose' && !w.loose)) return stale()
  if (a.op === 'placeTool') {
    const issue = placementIssue(a.tool, a.point, w, p)
    if (issue) return fail(issue)
    if (w.relaying && w.baseline) {
      if (a.tool === 'zero') return save({ relaying: 'orient' })
      if (a.tool === 'orient')
        return save({ baseline: { ...w.baseline, refitted: true }, relaying: undefined })
    }
    if (a.tool === 'zero') return save({ baseline: { a: a.point } })
    if (a.tool === 'orient') {
      const a0 = w.baseline!.a
      const baseline = { a: a0, b: tautEnd(a0, a.point) }
      const tape = w.tape ? { ...w.tape, foot: tenth(onLine(baseline, tapeSite(w)).along - 0.4) } : null
      return save({ baseline, tape })
    }
    return a.tool === 'frame'
      ? save({ frame: true, frameAt: a.point })
      : save({ scale: true, scaleAt: a.point })
  }
  const near = reachable(
    p,
    a.op === 'touch' && a.target === 'frame' && !a.version ? frameCorner : targetFor(step, w),
  )
  const approach = () => fail('再游近一点，让作业位置留在眼前。')
  if ((a.op === 'sample' || a.op === 'label') && near && behindSection(p)) return fail(faceSection)
  if (a.op === 'touch') {
    if (!near) return approach()
    if (step === 'pin' && !p.lamp) return fail('打开潜水灯，照亮接触点。')
    switch (a.target) {
      case 'zero':
      case 'orient':
        return fail('在海床上选好落点，再固定尺端。')
      case 'woodHook':
      case 'rimHook': {
        const s = a.target === 'woodHook' ? timber : rim
        return save({
          tape: { site: s.id as SiteId, foot: tenth(onLine(w.baseline, s).along - 0.4) },
          end: undefined,
        })
      }
      case 'pin':
        return p.sideLight ? save({ pin: true }) : fail('把潜水灯移到侧面，照出金属和木板相接的阴影。')
      case 'frame':
      case 'scale':
        if (a.version === 2) return fail('先在海床上选好工具的落点。')
        return save({ [a.target]: true })
      case 'loose':
      case 'atB':
        return save({ [a.target]: true })
      case 'review':
        return save({ checked: true })
      case 'lift':
        return save({ recovery: 'lifted' })
      case 'pack':
        return save({ recovery: 'packed' })
      case 'basket':
        return save({ recovery: 'inBasket', compare: false })
      case 'send':
        return save({ recovery: 'sent' })
    }
  }
  if (a.op === 'slide') {
    if (step !== 'tray' || !near || !Number.isFinite(a.fraction)) return stale()
    const slide = clamp(a.fraction, 0, 1)
    return slide >= 0.88 ? save({ slide: 1, recovery: 'supported' }) : save({ slide })
  }
  if (a.op === 'foot' || a.op === 'read') {
    if (!w.tape) return stale()
    if (!near) return approach()
    const s = tapeSite(w),
      foot = w.tape.foot
    if (a.op === 'foot') {
      if (!Number.isFinite(a.foot) || a.foot < 0 || a.foot > 4 || Math.abs(foot - a.foot) > 1.15)
        return stale()
      const value = tenth(a.foot)
      return value === foot ? fail('') : save({ tape: { ...w.tape, foot: value } })
    }
    const local = onLine(w.baseline, s)
    const offset = tenth(bedDistance(s, fromLine(w.baseline, foot)))
    if (step !== 'repeatTape') {
      if (tapeAlignment(w, foot) !== 'aligned') return fail('尺带还斜着，沿黄尺往尺带变短的一边移。')
      const reading: Reading = { chainage: foot, offset, side: local.across > 0 ? '东' : '西' }
      return save({ tape: null, readings: { ...w.readings, [s.id]: reading } })
    }
    const first = w.readings.rim ?? old.readings.rim!
    const b = tenth(lineLength - foot),
      fromA = tenth(lineLength - b)
    const delta = Math.round(Math.hypot(fromA - first.chainage, offset - first.offset) * 100) / 100
    const repeat = { b, a: fromA, offset, delta, end: w.end! }
    return save(
      { tape: null, end: undefined, repeats: [...w.repeats, repeat] },
      delta > 0.1 || repeat.end !== 'rim' ? '原读数和这次读数都已保留。回看端点，找瓷沿靠黄尺的一端。' : '',
    )
  }
  if (a.op === 'line' || a.op === 'undo' || a.op === 'record') {
    if (step !== a.moment || !near) return approach()
    const lines = w.sketches[a.moment]
    if (a.op === 'undo')
      return lines.length ? save({ sketches: { ...w.sketches, [step]: lines.slice(0, -1) } }) : fail('')
    if (a.op === 'line') {
      if (!validLine(a.line) || lines.length >= 60) return fail('在方格纸上画一段可见的边缘。')
      return save({ sketches: { ...w.sketches, [step]: [...lines, a.line] } })
    }
    let record: RecordView
    if (a.method === 'photo') {
      if (!Number.isFinite(a.aspect) || a.aspect < 0.4 || a.aspect > 5) return stale()
      const hint = shotIssue(p, a.aspect, step === 'after' ? w.records.before : undefined, w.scaleAt)
      if (hint) return fail(hint)
      if (!a.image?.startsWith('data:image/jpeg;base64,') || a.image.length > 220000)
        return fail('画面没有保存成功，请重新取景。')
      record = { method: 'photo', image: a.image, pose: p }
    } else {
      if (lines.length < 2 || !drawnNear(lines, sketchPoint(rim)) || !drawnNear(lines, sketchPoint(loose)))
        return fail('参照方格位置，分别画出瓷沿和散落瓷片。模糊的边缘可画虚线。')
      if (step === 'after' && !drawnNear(lines, sketchPoint(wall)))
        return fail('再补上泥壁处可见的接触线，模糊处用虚线。')
      const anchors: ('loose' | 'rim')[] = []
      if (w.loose) anchors.push('loose')
      if (readingFor(w, old, 'rim')) anchors.push('rim')
      record = { method: 'sketch', lines: [...lines], pose: p, anchors }
    }
    return save({ records: { ...w.records, [step]: record } })
  }
  if (a.op === 'brush' || a.op === 'stop') {
    if (step !== 'clean' || !near) return stale()
    if (a.op === 'stop')
      return contactReady(w.cells)
        ? save({ stopped: true })
        : fail('沿瓷沿轻拨，再扫开紧靠保留泥壁的浮泥，让一段接触线连续露出。')
    if (p.silt > 0.65) return fail('浮泥遮住了瓷沿，悬停等它落下再拨。')
    const cells = [
      ...new Set([...w.cells, ...a.cells.filter((c) => Number.isInteger(c) && c >= 0 && c < 32)]),
    ]
    if (cells.length > w.cells.length) return save({ cells })
    return fail(a.cells.some((c) => c >= 32) ? '北边这一条原状泥壁留作对照。' : '这一笔经过的泥面已经清过了。沿瓷沿或壁脚找仍被浮泥覆盖的一段。')
  }
  if (a.op === 'undoTrace')
    return w.trace.length ? save({ trace: w.trace.slice(0, -1) }) : stale()
  if (a.op === 'trace' || a.op === 'observe') {
    if (step !== 'trace' || !near) return stale()
    const issue = traceIssue(p)
    if (issue) return fail(issue)
    if (a.op === 'trace') {
      if (w.trace.length >= 48) return fail('已画满 48 笔。点「撤回一笔」腾出位置，再补画实线。')
      if (!validLine(a.line)) return fail('这一笔太短。按住一个金点，沿砂粒上缘向另一个金点拖动。')
      if (!a.line.uncertain && a.line.points.some((q) => !exposed(w, q.u)))
        return fail('这段仍被浮泥遮住。两枚金点之间已经清开，在那里沿砂粒上缘画实线。')
      if (!a.line.uncertain && a.line.points.some((q) => !onContact(q)))
        return fail('这一笔偏离了层界。找两枚金点之间细泥和砂粒交接的弧线，沿它横着描。')
      return save({ trace: [...w.trace, a.line] })
    }
    const progress = traceProgress(w.trace)
    if (!progress.ready)
      return fail(progress.dashed && !progress.cm
        ? '虚线只标记待查处。选「实线 · 可见」，沿两枚金点之间的层界横着描。'
        : '实线横跨 ' + progress.cm + ' cm，沿砂粒上缘补到 ' + minTraceCm + ' cm 即可。')
    return grainEvidence.some((s) => s === a.evidence)
      ? save({ evidence: a.evidence })
      : fail('侧光会改变颜色，找一项颗粒或质地依据。')
  }
  if (a.op === 'sample') {
    if (step !== 'sample' || !near) return stale()
    if (!inUnit(a.point)) return fail('这里是拨出的散泥，请把取样管移回保留的泥壁。')
    if (!exposed(w, a.point.u)) return fail('这段泥壁还被遮住，把管口移到刚才清出的剖面。')
    const gap = a.point.v - boundary(a.point.u)
    if (Math.abs(gap) < sampleMargin) return fail('管口跨过两层的交界，会混入另一层的泥。向层内移一点。')
    const layer = gap < 0 ? '上层' : '下层'
    if (layer !== a.layer) return fail('管口在另一层，移回你要了解的' + a.layer + '。')
    if (w.tubes.some((t) => t.layer === layer)) return fail('这层已有样管，对照样应取自另一层。')
    return save({
      tubes: [...w.tubes, { layer, point: a.point, depth: Math.round(a.point.v * patch.depth * 1000) / 10 }],
      compare: false,
    })
  }
  if (a.op === 'label') {
    if (step !== 'label' || !near) return stale()
    const tube = w.tubes[w.tubes.length - 1]
    if (a.label !== sampleLabel(tube.layer)) return fail('管签的层位与管口取泥处不符。')
    if (!inUnit(a.point) || Math.hypot(a.point.u - tube.point.u, a.point.v - tube.point.v) > 0.13)
      return fail('标点偏离取样孔，把标记放回泥壁上的取样孔。')
    return save({ tubes: [...w.tubes.slice(0, -1), { ...tube, label: a.label, mark: a.point }] })
  }
  if (a.op === 'end') {
    if (step !== 'end') return stale()
    if (!reachable(p, a.end === 'rim' ? rim : farBreak)) return approach()
    const foot = a.version
      ? Math.min(lineLength, tenth(onLine(w.baseline, a.end === 'rim' ? rim : farBreak).along + 0.4))
      : 3.7
    return save({ end: a.end, tape: { site: 'repeat', foot } })
  }
  if (a.op === 'finish') {
    if (step !== 'finish') return stale()
    const known = a.known.trim().slice(0, 400),
      open = a.open.trim().slice(0, 400)
    return known && open
      ? save({ handover: { known, open } })
      : fail('各记一句可以确认的现象和仍待查的地方。')
  }
  return stale()
}
function validLine(l: Line) {
  if (
    !l ||
    !Array.isArray(l.points) ||
    l.points.length < 2 ||
    l.points.length > 256 ||
    !l.points.every(inUnit)
  )
    return false
  const first = l.points[0]
  return l.points.some((q) => Math.hypot(q.u - first.u, q.v - first.v) > 0.035)
}
export const readingFor = (w: Work, old: DiveLog, id: SiteId) => w.readings[id] ?? old.readings[id]
export const viewRange = (p: Pose) => clamp(visibility(p) * 1.28, 1.18, water.baselineLength)
