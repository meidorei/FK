import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { caseCards, caseLabels, type CaseId } from './caseCatalog'
import { coverConfig } from './coverConfig'
import { Icon } from './icons'
import { SiteBrand } from './SiteBrand'
import './site-home.css'

const motionPreference = '(prefers-reduced-motion: reduce)'
const overview = (id: CaseId) => '?case=' + id + ('introTarget' in caseCards[id] ? '#intro' : '#home')
const number = (value: number) => String(value).padStart(2, '0')
function hideBrokenImage(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true
}

export function SiteHome({ cases, onShowCover }: { cases: readonly CaseId[]; onShowCover?: () => void }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia(motionPreference).matches)
  const [visible, setVisible] = useState(() => !document.hidden)
  const nextButton = useRef<HTMLButtonElement>(null)
  const multiple = cases.length > 1

  useEffect(() => {
    const media = window.matchMedia(motionPreference)
    const motion = () => { if (media.matches) setPlaying(false) }
    const visibility = () => setVisible(!document.hidden)
    media.addEventListener('change', motion)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      media.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  useEffect(() => {
    if (!multiple || !playing || !visible) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % cases.length), 7000)
    return () => window.clearInterval(timer)
  }, [multiple, playing, visible, cases.length])

  function step(delta: number) {
    setPlaying(false)
    setIndex((current) => (current + cases.length + delta) % cases.length)
  }

  return (
    <div className="portal">
      <a className="skip" href="#portal-cases">跳到探方入口</a>
      <header className="portal-header">
        <div className="wrap">
          <SiteBrand />
          {onShowCover && (
            <button type="button" className="guide-link" onClick={onShowCover}>
              <Icon name="arrow" size={17} style={{ transform: 'rotate(180deg)' }} />
              {coverConfig.backToCover}
            </button>
          )}
        </div>
      </header>
      <main className="portal-main">
        <section className="portal-gallery" aria-label="探方封面" aria-roledescription="轮播"
          onFocusCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget) && e.target.matches(':focus-visible')) setPlaying(false)
          }}
          onKeyDown={(e) => {
            if (!multiple || e.altKey || e.ctrlKey || e.metaKey) return
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              if ((e.target as HTMLElement).closest('article')) nextButton.current?.focus({ preventScroll: true })
              step(e.key === 'ArrowLeft' ? -1 : 1)
            }
          }}
        >
          {cases.map((id, i) => {
            const entry = caseCards[id]
            const current = i === index
            return (
              <article key={id} data-case={id} className={'portal-slide' + (current ? ' current' : '')}
                aria-hidden={!current} inert={!current} aria-label={entry.headline}>
                <img className="portal-plate" src={entry.cover} alt={entry.alt}
                  fetchPriority={i === 0 ? 'high' : 'low'} onError={hideBrokenImage} />
                <div className="portal-shade" />
                <div className="wrap portal-copy">
                  <p className="portal-context">{entry.context}</p>
                  <h1>{entry.headline}</h1>
                  <p className="portal-question">{entry.question}</p>
                  <a className="btn primary portal-visit" href={overview(id)}>
                    {'visit' in entry ? entry.visit : '查看探方概览'} <Icon name="arrow" size={19} />
                  </a>
                </div>
                <p className="portal-credit">{entry.caption}</p>
              </article>
            )
          })}
          {multiple && (
            <div className="portal-controls" role="group" aria-label="轮播控制">
              <span className="portal-counter" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
                <b>{number(index + 1)}</b><span>/</span>{number(cases.length)}
              </span>
              <button aria-label="上一张" onClick={() => step(-1)}>
                <Icon name="chevron" size={16} style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button ref={nextButton} aria-label="下一张" onClick={() => step(1)}><Icon name="chevron" size={16} /></button>
              <button aria-label={playing ? '暂停轮播' : '播放轮播'} onClick={() => setPlaying((v) => !v)}>
                <Icon name={playing ? 'pause' : 'play'} size={16} />
              </button>
            </div>
          )}
        </section>
        <nav className="portal-directory" aria-labelledby="portal-cases">
          <div className="wrap">
            <h2 id="portal-cases" tabIndex={-1}>选择探方</h2>
            <div className="portal-links">
              {cases.map((id, i) => {
                const entry = caseCards[id]
                return (
                  <a key={id} className="portal-entry" href={overview(id)} data-case={id}
                    aria-current={i === index ? 'true' : undefined}
                    aria-labelledby={'entry-site-' + id + ' entry-title-' + id}
                    aria-describedby={'entry-summary-' + id}>
                    <span className="portal-thumb">
                      <Icon name="layers" size={22} />
                      <img src={entry.cover} alt="" onError={hideBrokenImage} />
                    </span>
                    <span className="portal-entry-copy">
                      <small id={'entry-site-' + id}>{caseLabels[i]} · {entry.site}</small>
                      <strong id={'entry-title-' + id}>{entry.title}</strong>
                      <span id={'entry-summary-' + id} className="portal-entry-summary">{entry.summary}</span>
                    </span>
                    <span className="portal-entry-arrow"><Icon name="arrow" size={18} /></span>
                  </a>
                )
              })}
            </div>
          </div>
        </nav>
      </main>
    </div>
  )
}
