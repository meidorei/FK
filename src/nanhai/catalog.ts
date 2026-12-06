import manifest from '../../public/cases/nanhai/case.json' with { type: 'json' }

export const { finds, stations, sources, images, provenance } = manifest
export type Find = (typeof finds)[number]
export const assetRoot = './cases/nanhai/'
export const cargoFinds = finds.filter((f) => f.station === 'c8' || f.station === 'c11')
export const stationFor = (find: Find) => stations.find((s) => s.id === find.station)!
export const findFor = (id: string | null) => finds.find((f) => f.id === id)
export const sourceFor = (id: string) => sources.find((s) => s.id === id)!

export const stages = [
  { id: 'voyage', title: '南宋装船', detail: '货舱内原位码放的船货' },
  { id: 'burial', title: '沉后淤积', detail: '海泥与后来的海上活动' },
  { id: 'survey', title: '现代水下调查', detail: '整体打捞前的作业痕迹' },
] as const
export type Stage = (typeof stages)[number]['id']
export const dating = [
  { find: 'pin', stage: 'survey', note: '研究者记下了打捞前使用的钢钎，发现时仍插在左舷板上。' },
  {
    find: 'weight',
    stage: 'burial',
    note: '这条记录描述网坠进入海泥的环境。仅凭层位，还无法确定它是哪一年使用的。',
  },
  { find: 'bowls11', stage: 'voyage', note: '舱内瓷器仍成摞码放，提供了原先装载状态的证据。' },
] as const
