import { useEffect, useRef, type FocusEvent, type PointerEvent as ReactPointerEvent } from 'react'

type Pointer<T> = ReactPointerEvent<T>

// A stroke belongs to its surface. Leaving it commits only the last point reached inside.
export function useSurfaceDrag<T extends HTMLElement>(
  start: (event: Pointer<T>) => boolean,
  move: (event: Pointer<T>) => void,
  end: (releasedInside: boolean) => void,
  accepts?: (target: Element) => boolean,
  buttons = 1,
) {
  const active = useRef<{ id: number; node: T; button: number } | null>(null)
  const lastEnd = useRef(end)
  lastEnd.current = end
  function finish(inside: boolean, id?: number) {
    const gesture = active.current
    if (!gesture || (id !== undefined && id !== gesture.id)) return
    active.current = null
    if (gesture.node.hasPointerCapture(gesture.id)) gesture.node.releasePointerCapture(gesture.id)
    lastEnd.current(inside)
  }
  useEffect(() => {
    const cancel = () => finish(false)
    const hidden = () => {
      if (document.hidden) cancel()
    }
    // After a release on the surface, the React handler has already finished the gesture.
    const outsideUp = (event: PointerEvent) => finish(false, event.pointerId)
    window.addEventListener('pointerup', outsideUp)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('pointerup', outsideUp)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hidden)
      cancel()
    }
  }, [])
  function inside(e: Pointer<T>) {
    // Touch can have implicit pointer capture. Hit-test the actual point, including overlaid controls.
    const hit = document.elementFromPoint(e.clientX, e.clientY)
    return !!hit && e.currentTarget.contains(hit) && (!accepts || accepts(hit))
  }
  return {
    onPointerDown(e: Pointer<T>) {
      const button = e.button === 0 ? 1 : e.button === 2 ? 2 : 0
      if (active.current || !e.isPrimary || !(button & buttons) || !inside(e) || !start(e)) return
      active.current = { id: e.pointerId, node: e.currentTarget, button }
    },
    onPointerMove(e: Pointer<T>) {
      if (active.current?.id !== e.pointerId) return
      if (!(e.buttons & active.current.button) || !inside(e)) finish(false, e.pointerId)
      else move(e)
    },
    onPointerUp(e: Pointer<T>) {
      finish(inside(e), e.pointerId)
    },
    onPointerLeave(e: Pointer<T>) {
      finish(false, e.pointerId)
    },
    onPointerCancel(e: Pointer<T>) {
      finish(false, e.pointerId)
    },
    onLostPointerCapture(e: Pointer<T>) {
      finish(false, e.pointerId)
    },
    onBlur(e: FocusEvent<T>) {
      if (!e.currentTarget.contains(e.relatedTarget)) finish(false)
    },
  }
}
