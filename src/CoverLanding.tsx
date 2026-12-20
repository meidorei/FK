import { coverConfig } from './coverConfig'
import { useCoverDust } from './useCoverDust'
import './cover-landing.css'

export function CoverLanding({ onEnter }: { onEnter: () => void }) {
  const dustRef = useCoverDust()

  return (
    <section className="cover-landing" aria-label="封面">
      <div className="cover-layer cover-l0" aria-hidden="true" />
      <div className="cover-layer cover-survey" aria-hidden="true" />
      <svg className="cover-compass" aria-hidden="true" viewBox="-50 -50 100 100" fill="none" stroke="currentColor">
        <circle r="36" strokeDasharray="1 3.712" strokeWidth="4" />
        <circle r="32" />
        <circle r="24" strokeOpacity=".6" />
        <path d="M0-48 6-6 40 0 6 6 0 48-6 6-40 0-6-6Z" />
        <path d="M0-48 6-6 0 0-6 6 0 48ZM-40 0-6-6 0 0 6 6 40 0Z" fill="currentColor" stroke="none" />
      </svg>
      <svg className="cover-layer cover-grain" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <filter id="cover-paper">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.05" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect width="100" height="100" filter="url(#cover-paper)" />
      </svg>
      <canvas ref={dustRef} className="cover-layer cover-dust" aria-hidden="true" />
      <div className="cover-frame" aria-hidden="true" />

      <div className="cover-content">
        <p className="cover-eyebrow">{coverConfig.eyebrow}</p>
        <h1 className="cover-title">{coverConfig.title}</h1>
        <div className="cover-quotes">
          <p className="cover-quote">
            <span className="cover-quote-text">{coverConfig.probe.text}</span>
            <span className="cover-quote-gloss">{coverConfig.probe.gloss}</span>
          </p>
          <p className="cover-quote">
            <span className="cover-quote-text">{coverConfig.square.text}</span>
            <span className="cover-quote-gloss">{coverConfig.square.gloss}</span>
          </p>
        </div>
        <button type="button" className="cover-seal" aria-label="进入探方首页" onClick={onEnter}>
          <span className="cover-seal-face" aria-hidden="true">
            <span className="cover-seal-text">
              <span>{coverConfig.enter[0]}</span>
              <span>{coverConfig.enter[1]}</span>
            </span>
          </span>
          <span className="cover-seal-hint" aria-hidden="true">轻按印章 · 进入探方</span>
        </button>
      </div>
    </section>
  )
}