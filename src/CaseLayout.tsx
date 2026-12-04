import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './icons'
import { routes, type Page } from './ui'
import type { CaseId } from './caseCatalog'
import { SiteBrand } from './SiteBrand'

export function locationPage(): Page {
  const key = location.hash.slice(1)
  return Object.hasOwn(routes, key) ? (key as Page) : 'home'
}
export function CaseLayout({
  id,
  page,
  onManual,
  onCredit,
  children,
}: {
  id: CaseId
  page: Page
  onManual: () => void
  onCredit: () => void
  children: ReactNode
}) {
  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [page])
  return (
    <div className={'app page-' + page + (id === 'majiayao' ? ' mj-app' : '')}>
      <a
        className="skip"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        跳到主要内容
      </a>
      <header className="topbar">
        <div className="wrap nav-wrap">
          <SiteBrand />
          <nav className={menu ? 'nav open' : 'nav'} aria-label="主导航">
            {(Object.keys(routes) as Page[]).map((p) => (
              <a
                key={p}
                href={'#' + p}
                className={page === p ? 'active' : ''}
                aria-current={page === p ? 'page' : undefined}
                onClick={() => setMenu(false)}
              >
                {id === 'dazuizi' ? {home:'探方概览',field:'房址调查',lab:'样品观察',archive:'调查案卷'}[p] : routes[p]}
              </a>
            ))}
          </nav>
          <button className="guide-link" onClick={onManual}>
            <Icon name="book" size={17} />
            <span>操作手册</span>
          </button>
          <button
            className="mobile-menu icon-btn"
            aria-label="页面导航"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>{children}</div>
      <footer className="site-footer">
        <div className="wrap">
          <span>探方 · 数字考古教学实验</span>
          <button onClick={onCredit}>数据来源与署名</button>
        </div>
      </footer>
    </div>
  )
}
