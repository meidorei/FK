import './style.css'
import { createRoot } from 'react-dom/client'
import App from './App'
import { loadOpenCases, type CaseId } from './caseCatalog'
import { CoverLanding } from './CoverLanding'
import { hasEntered, isDeepLink, markEntered } from './coverSession'

const root = createRoot(document.getElementById('root')!)

function showPage(cases: CaseId[], onShowCover: () => void) {
  const url = new URL(location.href)
  const requested = url.searchParams.get('case')
  let active = cases.find((id) => id === requested)
  if (!active) {
    const workPage = ['#field', '#lab', '#archive'].includes(url.hash)
    const legacySection = url.searchParams.get('view') === 'section'
    if (requested === null && workPage && (!legacySection || cases.includes('h690'))) {
      active = legacySection ? 'h690' : cases[0]
      url.searchParams.set('case', active)
    } else if (requested !== null || legacySection || url.searchParams.has('spot')) {
      for (const key of ['case', 'spot', 'view']) url.searchParams.delete(key)
      url.hash = 'home'
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }
  root.render(<App cases={cases} active={active} onShowCover={onShowCover} />)
}

async function openSite() {
  root.render(<main className="wrap loading">正在打开探方…</main>)
  try {
    const cases = await loadOpenCases()
    if (!cases.length) {
      root.render(<main className="wrap loading">当前没有开放的探方。</main>)
      return
    }
    const showCover = () => {
      root.render(<CoverLanding onEnter={() => {
        markEntered()
        showPage(cases, showCover)
      }} />)
      window.scrollTo(0, 0)
    }
    const linked = isDeepLink(new URL(location.href), cases)
    if (!linked && !hasEntered()) {
      showCover()
    } else {
      // 从书签进入也算到访，点站点标志或刷新旧链接时直接回目录。
      if (linked) markEntered()
      showPage(cases, showCover)
    }
    window.addEventListener('hashchange', () => showPage(cases, showCover))
  } catch {
    root.render(
      <main className="wrap loading" role="alert">
        <p>探方目录未能载入。</p>
        <button className="btn secondary" onClick={openSite}>重新读取</button>
      </main>,
    )
  }
}

void openSite()
