import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons'
import { routes, type Page } from './ui'
import { caseCards, type CaseId } from './caseCatalog'
import { SiteBrand } from './SiteBrand'
import './caseOverview.css'

export type CasePage = Page | 'intro' | 'settlement' | 'dive' | 'knowledge'
const dazuiziRoutes = { home: '遗址全景', lab: '文物观察', archive: '调查案卷' }
const caseRoutes = {
  dazuizi: dazuiziRoutes,
  nanhai: { dive: '海底调查', archive: '潜水案卷' },
  h690: routes,
  majiayao: routes,
  liangzhu: { home: '玉璧概览', lab: '磨璧观察', knowledge: '文物知识', archive: '观察案卷' },
  'blue-white-vase': { home: '瓷盘概览', lab: '绘青花', knowledge: '文物知识', archive: '观察案卷' },
  'bronze-mirror': { home: '铜镜概览', lab: '磨镜观察', knowledge: '文物知识', archive: '观察案卷' },
  'bronze-jue': { home: '青铜爵概览', lab: '部位观察', knowledge: '文物知识', archive: '观察案卷' },
  bianzhong: { home: '编钟听辨', archive: '听辨案卷' },
  dunhuang: { home: '藻井复原', archive: '复原案卷' },
  juyan: { home: '简牍编联', archive: '编联案卷' },
}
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
  page: CasePage
  onManual: () => void
  onCredit: () => void
  children: ReactNode
}) {
  const [menu, setMenu] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  useEffect(() => setMenu(false), [page])
  useEffect(() => {
    if (menu) nav.current?.querySelector('a')?.focus()
  }, [menu])
  const activePage = page === 'settlement' ? 'home' : page
  const pages = 'introTarget' in caseCards[id] ? { intro: routes.home, ...caseRoutes[id] } : caseRoutes[id]
  const extra = (id === 'majiayao' ? ' mj-app' : '') + ('knowledge' in caseRoutes[id] ? ' lz-app' : '')
  return (
    <div className={'app page-' + page + extra} data-case={id}>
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
          <nav
            id="case-nav"
            ref={nav}
            className={menu ? 'nav open' : 'nav'}
            aria-label="主导航"
            onBlur={(e) => {
              if (e.relatedTarget !== menuButton.current && !e.currentTarget.contains(e.relatedTarget)) setMenu(false)
            }}
            onKeyDown={(e) => {
              if (menu && e.key === 'Escape') {
                setMenu(false)
                menuButton.current?.focus()
              }
            }}
          >
            {Object.entries(pages).map(([p, name]) => (
              <a
                key={p}
                href={'#' + p}
                className={activePage === p ? 'active' : ''}
                aria-current={activePage === p ? 'page' : undefined}
                onClick={() => setMenu(false)}
              >
                {name}
              </a>
            ))}
          </nav>
          <button className="guide-link" onClick={onManual}>
            <Icon name="book" size={17} />
            <span>操作手册</span>
          </button>
          <button
            ref={menuButton}
            className="mobile-menu icon-btn"
            aria-controls="case-nav"
            aria-label="页面导航"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Icon name={menu ? 'close' : 'menu'} />
          </button>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>{children}</div>
      <footer className="site-footer">
        <div className="wrap">
          {page === 'archive' && (id === 'majiayao' || id === 'dazuizi' || id === 'nanhai') ? (
            <a className="link" href="./">返回探方列表</a>
          ) : <span>探方</span>}
          <button onClick={onCredit}>数据来源与署名</button>
        </div>
      </footer>
    </div>
  )
}
