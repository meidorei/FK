import type { CaseId } from './caseCatalog'

export const COVER_SEEN_KEY = 'tanfang.cover.seen.v1'

export function hasEntered(): boolean {
  try {
    return sessionStorage.getItem(COVER_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markEntered(): void {
  try {
    sessionStorage.setItem(COVER_SEEN_KEY, '1')
  } catch {
    return
  }
}

export function isDeepLink(url: URL, cases: readonly CaseId[]): boolean {
  const requested = url.searchParams.get('case')
  if (requested !== null && cases.includes(requested as CaseId)) return true
  if (url.searchParams.has('spot')) return true
  if (url.searchParams.get('view') === 'section') return true
  if (requested === null && ['#field', '#lab', '#archive'].includes(url.hash)) return true
  return false
}