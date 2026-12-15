import { findStudy, type StudyId } from './studies'

export const studyLocation: Record<StudyId, string> = {
  houses: 'F34',
  fishing: 'F11',
  walls: 'WA',
  region: 'site',
}
export const studyLink = (id: StudyId) => '#settlement/' + studyLocation[id] + '/reference'
export function siteRoute(hash: string) {
  const [first, loc, panel, arg, extra] = hash.replace(/^#/, '').split('/')
  const previous = findStudy(loc)
  const redirect =
    first === 'field'
      ? '#settlement/F3'
      : first === 'settlement' && previous
        ? studyLink(previous.id)
        : undefined
  if (redirect) return { ...parse(redirect.slice(1).split('/')), redirect }
  return { ...parse([first, loc, panel, arg, extra]), redirect }
}
function parse([first, place, panel, arg, extra]: (string | undefined)[]) {
  const page = first === 'intro' || first === 'settlement' || first === 'lab' || first === 'archive' ? first : ('home' as const)
  const collection = page === 'lab' && (place === 'reference' || place === 'finds') ? place : undefined
  const study =
    page === 'settlement' && panel === 'reference'
      ? findStudy(Object.entries(studyLocation).find(([, p]) => p === place)?.[0] ?? '')
      : undefined
  return {
    page,
    place: collection ? panel : place,
    panel: collection ? arg : panel,
    arg: collection ? extra : arg,
    collection,
    study,
  } as const
}
