import { useEffect, useState } from 'react'

/** Text input / textarea that edits locally and saves on blur, so typing doesn't write on every keystroke. */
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
}) {
  const [draft, setDraft] = useState(value ?? '')
  useEffect(() => setDraft(value ?? ''), [value])
  const commit = () => {
    const next = draft.trim() || undefined
    if (next !== (value || undefined)) onSave(next)
  }
  return multiline ? (
    <textarea className="input" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} {...rest} />
  ) : (
    <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} {...rest} />
  )
}
