import { useEffect, useRef } from 'react'

interface Dust {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  phase: number
  sway: number
  alpha: number
  twinkle: number
}

export function useCoverDust() {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let width = 0
    let height = 0
    let dust: Dust[] = []
    let raf = 0
    let running = false
    let idleTimer = 0

    function resize() {
      const rect = canvas!.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas!.width = Math.round(width * dpr)
      canvas!.height = Math.round(height * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(90, Math.min(170, Math.round(width / 10)))
      dust = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.5 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.18,
        vy: 0.12 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        sway: 6 + Math.random() * 10,
        alpha: 0.16 + Math.random() * 0.44,
        twinkle: Math.random() * Math.PI * 2,
      }))
    }

    function paint() {
      ctx!.clearRect(0, 0, width, height)
      ctx!.shadowColor = 'rgba(232, 188, 136, 0.55)'
      for (const p of dust) {
        const pulse = 0.55 + 0.45 * Math.sin(p.phase * 2.1 + p.twinkle)
        ctx!.beginPath()
        ctx!.arc(p.x + Math.sin(p.phase) * p.sway, p.y, p.r, 0, Math.PI * 2)
        ctx!.fillStyle = `rgba(224, 183, 132, ${(p.alpha * pulse).toFixed(3)})`
        ctx!.shadowBlur = p.r > 1.6 ? 6 : 0
        ctx!.fill()
      }
      ctx!.shadowBlur = 0
    }

    function step() {
      for (const p of dust) {
        p.x += p.vx
        p.y += p.vy
        p.phase += 0.014
        if (p.y > height + 4) {
          p.y = -4
          p.x = Math.random() * width
        }
        if (p.x < -8) p.x = width + 8
        else if (p.x > width + 8) p.x = -8
      }
      paint()
      raf = requestAnimationFrame(step)
    }

    function start() {
      if (running || motion.matches || document.hidden) return
      running = true
      raf = requestAnimationFrame(step)
    }

    function stop() {
      running = false
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    function sync() {
      if (motion.matches || document.hidden) {
        stop()
        if (!document.hidden) paint()
      } else {
        start()
      }
    }

    resize()
    paint()

    idleTimer = window.setTimeout(start, 600)

    const onResize = () => {
      resize()
      if (!running) paint()
    }
    const onMotion = () => sync()
    const onVisibility = () => sync()

    window.addEventListener('resize', onResize)
    motion.addEventListener('change', onMotion)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stop()
      window.clearTimeout(idleTimer)
      window.removeEventListener('resize', onResize)
      motion.removeEventListener('change', onMotion)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return ref
}