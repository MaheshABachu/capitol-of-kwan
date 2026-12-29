// When a list changes order, its rows glide from their old places to their new ones.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const glide = (el: HTMLElement, x: number, y: number) =>
  el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { id: 'slide', duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })

/** Rows are the elements inside `box` with a data-slide id. `order` is the current ids, joined. */
export function useSlide(box: RefObject<HTMLElement | null>, order: string) {
  const places = useRef(new Map<string, { x: number; y: number }>())
  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, { x: number; y: number }>()
    for (const el of box.current?.querySelectorAll<HTMLElement>('[data-slide]') ?? []) {
      const id = el.dataset.slide!
      // offsetLeft/Top ignore scrolling and any slide still under way.
      const now = { x: el.offsetLeft, y: el.offsetTop }
      next.set(id, now)
      const was = places.current.get(id)
      if (!was || calm || 'held' in el.dataset || (was.x === now.x && was.y === now.y)) continue
      // Interrupted mid-slide: carry on from where the row is on screen, not from where it was going.
      const at = new DOMMatrix(getComputedStyle(el).transform)
      el.getAnimations().filter((a) => a.id === 'slide').forEach((a) => a.cancel())
      glide(el, was.x - now.x + at.e, was.y - now.y + at.f)
    }
    places.current = next
  }, [box, order])
}

/** Where a row's place is on screen, leaving out any slide or drag moving it. */
const placeTop = (el: HTMLElement) => el.getBoundingClientRect().top - new DOMMatrix(getComputedStyle(el).transform).f

type Held = { id: string; el: HTMLElement; top: number; startY: number; y: number; order: string[]; moved: boolean }

/**
 * Reorder a vertical list with the mouse: the row follows the pointer and the others make room.
 * Uses pointer events, not the browser's drag and drop, which can refuse a drop when rows move
 * under the pointer. `onDrop` gets the row and the one whose saved place it was dropped on; Escape cancels.
 */
export function useDragSort(box: RefObject<HTMLElement | null>, saved: string[], onDrop: (id: string, target: string) => void) {
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null)
  const held = useRef<Held | null>(null)
  const stop = useRef<() => void>(() => {})
  const follow = () => {
    const h = held.current
    if (h?.moved) h.el.style.transform = `translateY(${h.top + h.y - h.startY - placeTop(h.el)}px)`
  }
  // After the rows change places, keep the held one under the pointer.
  useLayoutEffect(follow, [drag])
  useEffect(() => () => stop.current(), [])

  const start = (e: React.PointerEvent<HTMLElement>, id: string) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return
    stop.current()
    const el = e.currentTarget
    const h: Held = { id, el, top: placeTop(el), startY: e.clientY, y: e.clientY, order: saved, moved: false }
    held.current = h

    const onMove = (ev: PointerEvent) => {
      h.y = ev.clientY
      const rows = [...(box.current?.querySelectorAll<HTMLElement>('[data-slide]') ?? [])]
      if (!h.moved) {
        if (Math.abs(h.y - h.startY) < 5) return
        // On narrow windows the list is a sideways strip; Settings has the arrows for that.
        if (rows.length > 1 && rows[0].offsetTop === rows[1].offsetTop) return finish(false)
        h.moved = true
        el.dataset.held = ''
        setDrag({ id, order: h.order })
      }
      const top = h.top + h.y - h.startY
      const distance = (r: HTMLElement) => Math.abs(placeTop(r) - top)
      const nearest = rows.reduce((a, b) => (distance(b) < distance(a) ? b : a)).dataset.slide!
      if (nearest !== id) {
        const to = h.order.indexOf(nearest)
        h.order = h.order.filter((x) => x !== id)
        h.order.splice(to, 0, id)
        setDrag({ id, order: h.order })
      }
      follow()
    }
    const finish = (drop: boolean) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('blur', onCancel)
      window.removeEventListener('keydown', onKey)
      held.current = null
      stop.current = () => {}
      if (!h.moved) return
      const y = new DOMMatrix(getComputedStyle(el).transform).f
      delete el.dataset.held
      el.style.transform = ''
      if (y && !matchMedia('(prefers-reduced-motion: reduce)').matches) glide(el, 0, y)
      const target = saved[h.order.indexOf(id)]
      if (drop && target !== id) onDrop(id, target)
      setDrag(null)
      // Letting go of a link counts as a click; a drag shouldn't open the page.
      const noClick = (ev: MouseEvent) => {
        ev.preventDefault()
        ev.stopPropagation()
      }
      window.addEventListener('click', noClick, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', noClick, true), 0)
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    const onKey = (ev: KeyboardEvent) => ev.key === 'Escape' && finish(false)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('blur', onCancel)
    window.addEventListener('keydown', onKey)
    stop.current = onCancel
  }

  return { dragging: drag?.id, order: drag?.order, start }
}
