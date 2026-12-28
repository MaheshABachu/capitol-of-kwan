// A small "done!" animation: the control pops and a ring of sparks bursts from it.
// One delegated listener covers every completion control in the app. It runs in the
// capture phase, before React updates, so it can tell "marking done" from "undoing".

const SELECTOR = '.check, .habit-day, .habit-name, .cell, .fast-day, .star, input[type="checkbox"], [data-celebrate]'
const COLORS = ['var(--good)', 'var(--accent)', 'var(--accent-ink)', 'var(--good)']

/** Whether the control is already in its done state (so this click undoes it). */
function isOn(el: Element) {
  if (el instanceof HTMLInputElement) return el.checked
  if (el.classList.contains('star')) return el.getAttribute('aria-checked') === 'true'
  return el.classList.contains('on') || el.classList.contains('fasted') || el.classList.contains('missed') || el.getAttribute('aria-pressed') === 'true'
}

export function celebrate(el: HTMLElement) {
  const target = el instanceof HTMLInputElement ? (el.closest('label') ?? el) : el
  target.classList.remove('celebrate-pop')
  void target.offsetWidth // restart the animation if clicked again quickly
  target.classList.add('celebrate-pop')
  target.addEventListener('animationend', () => target.classList.remove('celebrate-pop'), { once: true })

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = (el instanceof HTMLInputElement ? el : target).getBoundingClientRect()
  const burst = document.createElement('span')
  burst.className = 'celebrate-burst'
  burst.setAttribute('aria-hidden', 'true')
  burst.style.left = `${r.left + r.width / 2}px`
  burst.style.top = `${r.top + r.height / 2}px`
  const n = 10
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i')
    const angle = (i / n) * Math.PI * 2 + Math.random() * 0.4
    const dist = 18 + Math.random() * 14
    s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`)
    s.style.setProperty('--dy', `${Math.sin(angle) * dist}px`)
    s.style.background = COLORS[i % COLORS.length]
    burst.appendChild(s)
  }
  document.body.appendChild(burst)
  setTimeout(() => burst.remove(), 700)
}

export function installCelebrate() {
  window.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null
      if (!el || (el as HTMLButtonElement).disabled) return
      // A click on a <label> also fires one on its checkbox; react to the checkbox's only.
      if (el.tagName === 'LABEL') return
      if (!isOn(el)) celebrate(el)
    },
    true,
  )
  // Status dropdowns: choosing "done" celebrates too.
  window.addEventListener(
    'change',
    (e) => {
      const el = e.target
      if (el instanceof HTMLSelectElement && el.value === 'done') celebrate(el)
    },
    true,
  )
}
