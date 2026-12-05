import type { ReactNode } from 'react'
import { atlas, type Feature, type Locus } from './landscape'
import { catalog } from './plan'

const publications = new Map(catalog.sources.map((source) => [source.id, source]))

export function SourceLink({ id, children }: { id: string; children: ReactNode }) {
  const source = publications.get(id)
  if (!source) throw new Error('大嘴子资料缺少出处 ' + id)
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  )
}

export function FindSources({ locus, feature }: { locus: Locus; feature: Feature }) {
  const notes = catalog.findReferences.filter((ref) => ref.finds.includes(locus.id + '/' + feature.key))
  const grain = feature.key === 'grain'
  const inAtlas = feature.source === atlas.map || feature.source.startsWith(atlas.recordBase)
  let detailLabel = '遗迹图录 · ' + locus.id + ' 发掘记录'
  if (grain) detailLabel = '样本测量 · 研究表 1'
  else if (feature.source === atlas.map) detailLabel = '发掘总图 · 遗迹位置'
  else if (feature.source !== locus.source) detailLabel = '器物图录 · ' + locus.id + ' 出土记录'
  return (
    <div className="dz-find-sources" role="group" aria-label="资料出处">
      <h4>资料出处</h4>
      {notes.map((ref) => (
        <div key={ref.source}>
          <SourceLink id={ref.source}>{ref.label}</SourceLink>
          <small>{ref.note}</small>
        </div>
      ))}
      {!notes.length && <SourceLink id="report-1987">大连市文物考古研究所 · 原报告书目</SourceLink>}
      <div>
        <a href={grain ? catalog.riceStudy.sourceUrl : feature.source} target="_blank" rel="noreferrer">
          {detailLabel} ↗
        </a>
        {inAtlas && <small>韩国东北亚历史财团据大连发掘报告编录。</small>}
      </div>
    </div>
  )
}
