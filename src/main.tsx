import { createRoot } from 'react-dom/client'
import App from './App'
import { loadOpenCases, type CaseId } from './caseCatalog'
import './style.css'

const root = createRoot(document.getElementById('root')!)

function showPage(cases: CaseId[]) {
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
  root.render(<App cases={cases} active={active} />)
}

async function openSite() {
  root.render(<main className="wrap loading">正在打开探方…</main>)
  try {
    const cases = await loadOpenCases()
    if (!cases.length) {
      root.render(<main className="wrap loading">当前没有开放的探方。</main>)
      return
    }
    showPage(cases)
    window.addEventListener('hashchange', () => showPage(cases))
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
