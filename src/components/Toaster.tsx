import { hideToast, useToast } from '../lib/toast'
import Icon from './Icon'

export default function Toaster() {
  const t = useToast()
  if (!t) return null
  return (
    <div className="toast" role="status" key={t.id}>
      <span>{t.text}</span>
      {t.extra}
      {t.actions?.map((a) => (
        <button
          key={a.label}
          className="linkish"
          onClick={() => {
            a.run()
            hideToast()
          }}
        >
          {a.label}
        </button>
      ))}
      <button className="btn ghost sm icon" onClick={hideToast} aria-label="Dismiss">
        <Icon name="close" size="sm" />
      </button>
    </div>
  )
}
