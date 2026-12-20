import { lazy, Suspense } from 'react'
import { OpenCases, type CaseId } from './caseCatalog'
import { SiteHome } from './SiteHome'

const scenes = {
  h690: lazy(() => import('./H690')),
  majiayao: lazy(() => import('./majiayao/Majiayao')),
  dazuizi: lazy(() => import('./dazuizi/Dazuizi')),
  nanhai: lazy(() => import('./nanhai/Nanhai')),
  liangzhu: lazy(() => import('./liangzhu/Liangzhu')),
  'blue-white-vase': lazy(() => import('./blue-white-vase/BlueWhiteVase')),
  'bronze-mirror': lazy(() => import('./bronze-mirror/Mirror')),
  bianzhong: lazy(() => import('./study/Study').then((m) => ({ default: m.Bianzhong }))),
  dunhuang: lazy(() => import('./study/Study').then((m) => ({ default: m.Dunhuang }))),
  juyan: lazy(() => import('./study/Study').then((m) => ({ default: m.Juyan }))),
  'bronze-jue': lazy(() => import('./bronze-jue/BronzeJue')),
}

export default function App({ cases, active, onShowCover }: {
  cases: CaseId[]
  active?: CaseId
  onShowCover?: () => void
}) {
  if (!active) return <SiteHome cases={cases} onShowCover={onShowCover} />
  const Scene = scenes[active]
  return (
    <OpenCases.Provider value={cases}>
      <Suspense fallback={<main className="wrap loading">正在打开探方…</main>}>
        <Scene />
      </Suspense>
    </OpenCases.Provider>
  )
}
