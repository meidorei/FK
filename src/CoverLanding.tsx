import { useEffect, useRef } from 'react'
import { coverConfig } from './coverConfig'
import { useCoverDust } from './useCoverDust'
import './cover-landing.css'

export function CoverLanding({ onEnter }: { onEnter: () => void }) {
  const dustRef = useCoverDust()
  const rootRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return
    let raf = 0
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    const onMove = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth - 0.5) * 2
      targetY = (event.clientY / window.innerHeight - 0.5) * 2
    }
    const step = () => {
      currentX += (targetX - currentX) * 0.06
      currentY += (targetY - currentY) * 0.06
      root.style.setProperty('--px', currentX.toFixed(4))
      root.style.setProperty('--py', currentY.toFixed(4))
      raf = requestAnimationFrame(step)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    raf = requestAnimationFrame(step)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <section ref={rootRef} className="cover-landing" aria-label="封面">
      <div className="cover-layer cover-l0" aria-hidden="true" />
      <div className="cover-layer cover-stars" aria-hidden="true" />
      <svg className="cover-layer cover-l1" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="cover-ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#33341f" />
            <stop offset="100%" stopColor="#191a10" />
          </linearGradient>
        </defs>
        <path
          d="M0 614 L86 598 L176 608 L264 586 L354 604 L450 580 L548 600 L650 578 L758 602 L866 582 L970 604 L1074 586 L1182 606 L1290 590 L1394 608 L1440 600 L1440 900 L0 900 Z"
          fill="url(#cover-ridge)"
          opacity="0.92"
        />
        <path
          d="M0 650 L122 636 L250 648 L374 630 L500 646 L622 628 L746 644 L870 628 L994 646 L1118 632 L1242 648 L1364 636 L1440 646 L1440 900 L0 900 Z"
          fill="#121310"
          opacity="0.94"
        />
      </svg>
      <svg className="cover-layer cover-l2" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cover-grid-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000000" />
            <stop offset="68%" stopColor="#000000" />
            <stop offset="77%" stopColor="#d9a868" />
            <stop offset="100%" stopColor="#d9a868" />
          </linearGradient>
          <mask id="cover-grid-mask">
            <rect width="1440" height="900" fill="url(#cover-grid-fade)" />
          </mask>
        </defs>
        <g mask="url(#cover-grid-mask)" stroke="#d9a868" strokeOpacity="0.32" strokeWidth="1">
          <line x1="-120" y1="636" x2="1560" y2="636" />
          <line x1="-120" y1="652" x2="1560" y2="652" />
          <line x1="-120" y1="672" x2="1560" y2="672" />
          <line x1="-120" y1="698" x2="1560" y2="698" />
          <line x1="-120" y1="730" x2="1560" y2="730" />
          <line x1="-120" y1="770" x2="1560" y2="770" />
          <line x1="-120" y1="818" x2="1560" y2="818" />
          <line x1="-120" y1="874" x2="1560" y2="874" />
          <line x1="720" y1="552" x2="-480" y2="900" />
          <line x1="720" y1="552" x2="-160" y2="900" />
          <line x1="720" y1="552" x2="160" y2="900" />
          <line x1="720" y1="552" x2="440" y2="900" />
          <line x1="720" y1="552" x2="720" y2="900" />
          <line x1="720" y1="552" x2="1000" y2="900" />
          <line x1="720" y1="552" x2="1280" y2="900" />
          <line x1="720" y1="552" x2="1600" y2="900" />
          <line x1="720" y1="552" x2="1920" y2="900" />
        </g>
        <g fill="#d9a868" opacity="0.2" fontFamily="Consolas, monospace" fontSize="11">
          <text x="196" y="806">T0501</text>
          <text x="1004" y="762">T0502</text>
          <text x="452" y="862">T0401</text>
          <text x="1116" y="868">T0402</text>
        </g>
        <g fill="none">
          <path d="M300 900 L545 618 L895 618 L1140 900 Z" fill="#0a0906" fillOpacity="0.18" />
          <path d="M300 900 L545 618 L895 618 L1140 900" stroke="#d9a868" strokeOpacity="0.32" strokeWidth="1.5" />
          <path d="M390 900 L590 618 M1050 900 L850 618" stroke="#d9a868" strokeOpacity="0.16" />
        </g>
        <g stroke="#d9a868" strokeOpacity="0.3" fill="#d9a868" fillOpacity="0.3" fontFamily="Consolas, monospace" fontSize="10">
          <line x1="430" y1="846" x2="1010" y2="846" />
          <line x1="430" y1="840" x2="430" y2="852" />
          <line x1="1010" y1="840" x2="1010" y2="852" />
          <text x="720" y="836" textAnchor="middle" stroke="none">5 M</text>
        </g>
      </svg>
      <div className="cover-layer cover-scan" aria-hidden="true" />
      <svg className="cover-layer cover-relics" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <g stroke="#c79e68" strokeWidth="1.3" fill="none" opacity="0.34">
          <path d="M100 512 C 96 512 94 516 94 522 L 94 532 C 70 546 58 574 60 604 C 62 638 78 664 102 672 L 158 672 C 182 664 198 638 200 604 C 202 574 190 546 166 532 L 166 522 C 166 516 164 512 160 512 Z" />
          <path d="M94 532 C 112 538 148 538 166 532" strokeOpacity="0.8" />
          <path d="M70 566 C 112 576 148 576 190 566" strokeOpacity="0.7" />
          <path d="M64 596 C 110 606 150 606 196 596" strokeOpacity="0.55" />
          <path d="M94 540 C 78 548 74 570 84 586" strokeOpacity="0.8" />
          <path d="M166 540 C 182 548 186 570 176 586" strokeOpacity="0.8" />
          <circle cx="1332" cy="566" r="92" />
          <circle cx="1332" cy="566" r="70" strokeOpacity="0.7" />
          <circle cx="1332" cy="566" r="30" strokeOpacity="0.7" />
          <circle cx="1332" cy="566" r="8" strokeOpacity="0.9" />
          <circle cx="1332" cy="500" r="6" strokeOpacity="0.5" />
          <circle cx="1398" cy="566" r="6" strokeOpacity="0.5" />
          <circle cx="1332" cy="632" r="6" strokeOpacity="0.5" />
          <circle cx="1266" cy="566" r="6" strokeOpacity="0.5" />
        </g>
      </svg>
      <svg className="cover-layer cover-l3" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <pattern id="cover-meander" width="56" height="28" patternUnits="userSpaceOnUse">
            <path d="M7 25h11V11h13V5H17v4h8v6H7z" fill="none" stroke="#dbad79" strokeWidth="1.1" />
          </pattern>
          <pattern id="cover-ruler" width="12" height="26" patternUnits="userSpaceOnUse">
            <rect width="12" height="26" fill="#d9c9a8" />
            <rect width="12" height="13" fill="#241d14" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1440" height="28" fill="url(#cover-meander)" opacity="0.16" />
        <rect x="0" y="872" width="1440" height="28" fill="url(#cover-meander)" opacity="0.14" />
        <g stroke="#9c7a52" fill="none">
          <path d="M0 852 C 180 846 360 858 540 850 S 900 856 1080 848 S 1320 856 1440 850" strokeOpacity="0.42" />
          <path d="M0 872 C 180 866 360 878 540 870 S 900 876 1080 868 S 1320 876 1440 870" strokeOpacity="0.3" />
          <path d="M0 892 C 180 886 360 898 540 890 S 900 896 1080 888 S 1320 896 1440 890" strokeOpacity="0.22" />
        </g>
        <rect className="cover-ruler" x="66" y="596" width="12" height="304" fill="url(#cover-ruler)" opacity="0.24" />
        <rect className="cover-ruler" x="1362" y="596" width="12" height="304" fill="url(#cover-ruler)" opacity="0.24" />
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
      <canvas ref={dustRef} className="cover-layer cover-l4" aria-hidden="true" />
      <div className="cover-layer cover-l5" aria-hidden="true" />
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