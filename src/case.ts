import type { Surface } from './excavation/brush'
export type Layer = 1 | 2 | 3
export type Spot = { layer: Layer; grid: string; x: number; z: number }
export type Specimen = {
  id: string
  part: string
  vessel: string
  archiveLayer: number
  exterior: string
  interior: string
  spot: Spot
}
export type CaseData = {
  id: string
  version: number
  mainPair: string[]
  surfaces: Record<string, Surface>
  source: { title: string; doi: string; authors: string[]; license: string; licenseUrl: string }
  specimens: Specimen[]
  pairs: { ids: string[]; sourceRow: number }[]
}
export const CASE_ROOT = './cases/h690/'
export const layers: Layer[] = [1, 2, 3]
export const layerNames = ['表层黄褐土', '中层红褐土', '下层灰褐土']
export function partName(part: string) {
  const names: Record<string, string> = {
    Body_Sherd: '器身片',
    Rim: '口沿片',
    Dang_Section: '裆部片',
    Vessel_Base: '器底片',
    Ring_Foot: '圈足片',
    Foot: '足部片',
  }
  return names[part] || '陶片'
}
export async function loadCase(): Promise<CaseData> {
  const [res, map] = await Promise.all(
    ['case.json', 'surface-map.json'].map((file) => fetch(CASE_ROOT + file)),
  )
  if (!res.ok || !map.ok) throw Error('案卷资料暂时无法读取，请刷新重试。')
  const [data, surfaces] = await Promise.all([res.json(), map.json()])
  return { ...data, surfaces }
}
