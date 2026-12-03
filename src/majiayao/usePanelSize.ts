import { useLayoutEffect, useState, type RefObject } from 'react'

export function usePanelSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 1, h: 1 })
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (w && h) setSize((old) => (old.w === w && old.h === h ? old : { w, h }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return size
}
