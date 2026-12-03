import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './icons'
import { routes, type Page } from './ui'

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
  id: 'h690' | 'majiayao' | 'dazuizi'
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
          <a href="#home" className="brand" aria-label="探方首页">
            <span className="brand-emblem">
              <Icon name="layers" size={28} />
            </span>
            <span>
              <strong>探方</strong>
              <small>FIELD ATLAS</small>
            </span>
          </a>
          <nav className={menu ? 'nav open' : 'nav'} aria-label="主导航">
            {(Object.keys(routes) as Page[]).map((p) => (
              <a
                key={p}
                href={'#' + p}
                className={page === p ? 'active' : ''}
                aria-current={page === p ? 'page' : undefined}
                onClick={() => setMenu(false)}
              >
                {id === 'dazuizi' ? {home:'探方概览',field:'房址调查',lab:'样品观察',archive:'调查案卷'}[p] : id === 'majiayao' && p === 'home' ? '探方概览' : routes[p]}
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
      <div id="main-content" tabIndex={-1}>
        {page === 'home' && (
          <nav className="case-switch" aria-label="选择教学探方">
            <div className="wrap">
              <a
                className={id === 'h690' ? 'chosen' : ''}
                href="?#home"
                aria-current={id === 'h690' ? 'page' : undefined}
              >
                <span className="case-thumb case-one" />
                <span>
                  <small>第一探方 · 大辛庄</small>
                  <b>H690 灰坑调查</b>
                </span>
                <Icon name="chevron" size={16} />
              </a>
              <a
                className={id === 'majiayao' ? 'chosen' : ''}
                href="?case=majiayao#home"
                aria-current={id === 'majiayao' ? 'page' : undefined}
              >
                <span className="case-thumb case-two" />
                <span>
                  <small>第二探方 · 马家窑</small>
                  <b>半山彩陶壶复原</b>
                </span>
                <Icon name="chevron" size={16} />
              </a>
              <a className={id === 'dazuizi' ? 'chosen' : ''} href="?case=dazuizi#home" aria-current={id === 'dazuizi' ? 'page' : undefined}>
                <span className="case-thumb case-three"><Icon name="layers" size={21}/></span>
                <span><small>第三探方 · 大连大嘴子</small><b>一间房，六罐粮</b></span>
                <Icon name="chevron" size={16}/>
              </a>
            </div>
          </nav>
        )}
        {children}
      </div>
      <footer className="site-footer">
        <div className="wrap">
          <span>探方 · 数字考古教学实验</span>
          <button onClick={onCredit}>数据来源与署名</button>
        </div>
      </footer>
    </div>
  )
}
