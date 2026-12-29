import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * Text input / textarea that edits locally and saves shortly after typing stops, on blur, and when
 * it goes away (closing a panel, leaving the page), so nothing typed is lost. Multi-line fields
 * show a small "Saved" note.
 */
export default function DraftField({
  value,
  onSave,
  multiline,
  ...rest
}: {
  value?: string
  onSave: (v: string | undefined) => void
  multiline?: boolean
  placeholder?: string
  rows?: number
  inputMode?: 'numeric' | 'decimal'
}) {
  const [draft, setDraft] = useState(value ?? '')
  const [state, setState] = useState<'idle' | 'typing' | 'saved'>('idle')
  const latest = useRef({ draft, value, onSave })
  useLayoutEffect(() => {
    latest.current = { draft, value, onSave }
  })
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => setDraft(value ?? ''), [value])

  const commit = () => {
    clearTimeout(timer.current)
    const { draft, value, onSave } = latest.current
    const next = draft.trim() || undefined
    if (next !== (value || undefined)) {
      onSave(next)
      setState('saved')
    } else if (state === 'typing') setState('idle')
  }

  // Save whatever is pending if the field unmounts (panel closed, page changed).
  useEffect(() => {
    const flush = () => {
      const { draft, value, onSave } = latest.current
      const next = draft.trim() || undefined
      if (next !== (value || undefined)) onSave(next)
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      clearTimeout(timer.current)
      flush()
    }
  }, [])

  const change = (v: string) => {
    setDraft(v)
    setState('typing')
    clearTimeout(timer.current)
    timer.current = setTimeout(commit, 900)
  }

  if (!multiline) return <input className="input" value={draft} onChange={(e) => change(e.target.value)} onBlur={commit} {...rest} />
  return (
    <>
      <textarea className="input" value={draft} onChange={(e) => change(e.target.value)} onBlur={commit} {...rest} />
      <span className={`save-note ${state}`} aria-live="polite">
        {state === 'typing' ? 'Saving…' : state === 'saved' ? '✓ Saved' : ''}
      </span>
    </>
  )
}
