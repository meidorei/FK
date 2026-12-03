import { useEffect, useMemo, useState } from 'react'
import type { CaseData, Layer } from '../case'
import type { Result } from '../investigation'
import { getPhotoStudy, type Study } from '../model/photoStudy'
import { buildModel } from './terrain'

export function useTrenchModel(data: CaseData, result: Result, layer: Layer) {
  const [studies, setStudies] = useState<ReadonlyMap<string, Study>>(new Map())
  const showing = data.specimens
    .filter((s) => s.spot.layer === layer && result.finds[s.id].progress > 0 && !result.finds[s.id].taken)
    .map((s) => s.id)
    .join('/')
  useEffect(() => {
    let active = true
    const ids = new Set(showing.split('/'))
    const specimens = data.specimens.filter((s) => ids.has(s.id))
    void Promise.allSettled(specimens.map(async (s) => [s.id, await getPhotoStudy(s)] as const)).then(
      (parts) => {
        if (active) setStudies(new Map(parts.flatMap((p) => (p.status === 'fulfilled' ? [p.value] : []))))
      },
    )
    return () => {
      active = false
    }
  }, [showing, data])
  return useMemo(() => buildModel(data, result, layer, studies), [data, result, layer, studies])
}
