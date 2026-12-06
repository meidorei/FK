import manifest from '../../public/cases/nanhai/case.json' with { type: 'json' }

export const water = manifest.dive
export const datum = { id: 'datum', code: 'A', name: '基线零点', east: 0, north: 0, height: 0.17 }
export type Station = typeof datum
export type SiteId = 'timber' | 'rim'
export const siteFor = (id: string) => water.sites.find((s) => s.id === id)
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
export const degrees = (radians: number) => (Math.round((radians * 180) / Math.PI) + 360) % 360
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const tenth = (n: number) => Math.round(n * 10) / 10

// x is east, z is local north, h is metres above the reference bed. Pitch is positive up.
export interface Pose {
  x: number
  z: number
  h: number
  yaw: number
  pitch: number
  silt: number
  lamp: boolean
  sideLight?: boolean
  turbid?: boolean
}
export const entryPose: Pose = {
  x: -0.5,
  z: -1.15,
  h: 0.95,
  yaw: 0.38,
  pitch: -0.44,
  silt: 0,
  lamp: true,
}
export function validPose(p: Pose | undefined): p is Pose {
  return (
    !!p &&
    [p.x, p.z, p.h, p.yaw, p.pitch, p.silt].every(Number.isFinite) &&
    Math.abs(p.x) <= 2.5 &&
    p.z >= -2 &&
    p.z <= 5.5 &&
    p.h >= 0.4 &&
    p.h <= 4.5 &&
    Math.abs(p.yaw) <= Math.PI &&
    p.pitch >= -1.49 &&
    p.pitch <= 0.5 &&
    p.silt >= 0 &&
    p.silt <= 1 &&
    typeof p.lamp === 'boolean' &&
    (p.sideLight === undefined || typeof p.sideLight === 'boolean') &&
    (p.turbid === undefined || typeof p.turbid === 'boolean')
  )
}
export function sight(p: Pose, s: Station) {
  const east = s.east - p.x,
    north = s.north - p.z
  return {
    range: Math.hypot(east, north, p.h - s.height),
    yaw: Math.atan2(east, north),
    pitch: Math.atan2(s.height - p.h, Math.hypot(east, north)),
  }
}
export function face(p: Pose, s: Station): Pose {
  const aim = sight(p, s)
  return { ...p, yaw: aim.yaw, pitch: clamp(aim.pitch, -1.49, 0.5) }
}
export const visibility = (p: Pose) => (p.turbid ? 0.85 - 0.45 * p.silt : 3.15 - 2.45 * p.silt)
export function swim(p: Pose, forward: number, right: number, rise: number, dt: number): Pose {
  const normal = Math.max(1, Math.hypot(forward, right, rise))
  const distance = (dt * 1.05) / normal
  const h = clamp(p.h + rise * distance * 0.68, 0.4, 4.5)
  const x = clamp(p.x + (Math.sin(p.yaw) * forward + Math.cos(p.yaw) * right) * distance, -2.5, 2.5)
  const z = clamp(p.z + (Math.cos(p.yaw) * forward - Math.sin(p.yaw) * right) * distance, -2, 5.5)
  const kicking = Math.hypot(x - p.x, z - p.z) + Math.max(0, p.h - h)
  const silt = clamp(p.silt + kicking * clamp((0.86 - h) / 0.46, 0, 1) * 1.8 - dt * 0.12, 0, 1)
  return { ...p, x, z, h, silt }
}
export function atWork(p: Pose, s: Station) {
  const aim = sight(p, s)
  return (
    aim.range <= (p.turbid ? 1.12 : 1.65) &&
    Math.abs(wrap(aim.yaw - p.yaw)) < 0.46 &&
    Math.abs(aim.pitch - p.pitch) < 0.38
  )
}

export type WorldPoint = readonly [east: number, height: number, north: number]
export function camera(p: Pose) {
  const cy = Math.cos(p.yaw),
    sy = Math.sin(p.yaw),
    cp = Math.cos(p.pitch),
    sp = Math.sin(p.pitch)
  return (point: WorldPoint) => {
    const x = point[0] - p.x,
      y = point[1] - p.h,
      z = point[2] - p.z
    const along = sy * x + cy * z
    return { across: cy * x - sy * z, up: cp * y - sp * along, depth: sp * y + cp * along }
  }
}
export const focalRatio = 0.94
// Station coordinates identify the measured break, never the centre of a missing vessel.
export const bodyCentre = (s: Station): Station =>
  s.id === 'timber'
    ? { ...s, east: s.east + 0.34, north: s.north + 0.0036 }
    : { ...s, east: s.east - 0.199 }
export const scalePoint = (s: Station, end: number): WorldPoint => [
  bodyCentre(s).east + end * 0.25,
  0.045,
  s.north - 0.26,
]
export function canPhotograph(p: Pose, s: Station, aspect: number) {
  if (
    !Number.isFinite(aspect) ||
    aspect < 0.5 ||
    aspect > 4 ||
    !p.lamp ||
    p.pitch > -0.48 ||
    p.silt > 0.48 ||
    sight(p, s).range > Math.min(1.95, visibility(p) - 0.25)
  )
    return false
  const project = camera(p)
  const margin = s.id === 'timber' ? 0.46 : 0.23
  const centre = bodyCentre(s)
  const points: WorldPoint[] = [scalePoint(s, -1), scalePoint(s, 1)]
  for (const x of [-margin, margin])
    for (const z of [-0.2, 0.22]) points.push([centre.east + x, s.height, centre.north + z])
  return points.every((point) => {
    const v = project(point)
    return (
      v.depth > 0.12 &&
      Math.abs(v.across / v.depth) * focalRatio < aspect * 0.46 &&
      Math.abs(v.up / v.depth) * focalRatio < 0.46
    )
  })
}
export const tapeLength = (s: Station, foot: number) => Math.hypot(s.east, foot - s.north)
export interface Reading {
  chainage: number
  offset: number
  side: '东' | '西'
}
interface Observation {
  depth: number
  bearing: number
  visibility: number
}
export interface DiveSheet extends Observation {
  method: 'photo' | 'sketch'
  image?: string
  earlierSketch?: Observation
}
export interface DiveLog {
  datum: boolean
  readings: Partial<Record<SiteId, Reading>>
  scales: Partial<Record<SiteId, boolean>>
  sheets: Partial<Record<SiteId, DiveSheet>>
}
export const blankDive = (): DiveLog => ({ datum: false, readings: {}, scales: {}, sheets: {} })
export const diveDone = (log: DiveLog) => water.sites.every((s) => log.sheets[s.id as SiteId])
export type DiveAction =
  | { type: 'diveDatum'; pose: Pose }
  | { type: 'diveMeasure'; site: SiteId; foot: number; pose: Pose }
  | { type: 'diveScale'; site: SiteId; pose: Pose }
  | { type: 'divePhoto'; site: SiteId; pose: Pose; aspect: number; image: string }
  | { type: 'diveSketch'; site: SiteId; pose: Pose }
export function reduceDive(log: DiveLog, a: DiveAction): DiveLog {
  if (!validPose(a.pose)) return log
  if (a.type === 'diveDatum') return log.datum || !atWork(a.pose, datum) ? log : { ...log, datum: true }
  const site = siteFor(a.site)
  if (!log.datum || !site) return log
  if (a.type === 'diveMeasure') {
    if (
      log.readings[a.site] ||
      !atWork(a.pose, site) ||
      !Number.isFinite(a.foot) ||
      Math.abs(a.foot - site.north) > 0.051
    )
      return log
    const reading: Reading = {
      chainage: tenth(a.foot),
      offset: tenth(tapeLength(site, a.foot)),
      side: site.east > 0 ? '东' : '西',
    }
    return { ...log, readings: { ...log.readings, [a.site]: reading } }
  }
  if (!log.readings[a.site]) return log
  if (a.type === 'diveScale')
    return log.scales[a.site] || !atWork(a.pose, site)
      ? log
      : { ...log, scales: { ...log.scales, [a.site]: true } }
  let sheet: DiveSheet = {
    method: 'sketch',
    depth: tenth(water.bedDepth - a.pose.h),
    bearing: degrees(a.pose.yaw),
    visibility: tenth(visibility(a.pose)),
  }
  if (a.type === 'divePhoto') {
    if (
      log.sheets[a.site]?.method === 'photo' ||
      !log.scales[a.site] ||
      !canPhotograph(a.pose, site, a.aspect) ||
      !a.image?.startsWith('data:image/jpeg;base64,') ||
      a.image.length > 120000
    )
      return log
    const prior = log.sheets[a.site]
    sheet = { ...sheet, method: 'photo', image: a.image }
    if (prior?.method === 'sketch') {
      sheet.earlierSketch = { depth: prior.depth, bearing: prior.bearing, visibility: prior.visibility }
    }
  } else if (log.sheets[a.site] || !atWork(a.pose, site)) return log
  return { ...log, sheets: { ...log.sheets, [a.site]: sheet } }
}
