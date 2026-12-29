import { useRef } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { PageHeader } from '../components/ui'
import { trackers } from '../data/trackers'
import { useHidden, useSidebar } from '../lib/prefs'
import { useSlide } from '../lib/slide'
import { useTextSize, useTheme } from '../lib/theme'

/** One on/off row. */
function Toggle({ label, hint, on, onChange, icon }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void; icon?: string }) {
  return (
    <label className="setting-row">
      {icon && <Icon name={icon} />}
      <span className="setting-text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" className="switch" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export default function Settings() {
  const { isShown, setShown } = useHidden()
  const { items, move } = useSidebar()
  const orderRef = useRef<HTMLUListElement>(null)
  useSlide(orderRef, items.map((i) => i.id).join())
  const [theme, toggleTheme] = useTheme()
  const [size, setSize] = useTextSize()

  return (
    <div className="page">
      <PageHeader icon="tune" title="Settings" sub="Choose what you see. A section you turn off keeps its data and comes back when you turn it on." />

      <section className="card settings-card">
        <h2 className="card-title">Look</h2>
        <Toggle icon="dark_mode" label="Dark mode" on={theme === 'dark'} onChange={() => toggleTheme()} />
        <Toggle icon="format_size" label="Larger text" hint="Bigger text and buttons on this device" on={size === 'large'} onChange={(on) => setSize(on ? 'large' : 'normal')} />
      </section>

      <section className="card settings-card">
        <h2 className="card-title">Sections</h2>
        {trackers
          .filter((t) => t.ready)
          .map((t) => (
            <Toggle key={t.slug} icon={t.icon} label={t.name} hint={t.blurb} on={isShown(`tracker:${t.slug}`)} onChange={(on) => setShown(`tracker:${t.slug}`, on)} />
          ))}
        <Link to="/add" className="btn sm" style={{ marginTop: 10 }}><Icon name="add_circle" size="sm" /> Make your own list</Link>
      </section>

      <section className="card settings-card">
        <h2 className="card-title">Sidebar order</h2>
        <p className="hint">Move sections up or down here. With a mouse, you can also drag them in the sidebar.</p>
        <ul className="mini-list" ref={orderRef}>
          {items.map((s, i) => (
            <li key={s.id} data-slide={s.id} className="mini-row">
              <Icon name={s.icon} size="sm" />
              <span className="mini-title">{s.name}</span>
              <button className="btn ghost sm icon" disabled={i === 0} onClick={() => move(s.id, items[i - 1].id)} aria-label={`Move ${s.name} up`}><Icon name="arrow_upward" size="sm" /></button>
              <button className="btn ghost sm icon" disabled={i === items.length - 1} onClick={() => move(s.id, items[i + 1].id)} aria-label={`Move ${s.name} down`}><Icon name="arrow_downward" size="sm" /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card settings-card">
        <h2 className="card-title">Faith sections</h2>
        <Toggle icon="dark_mode" label="Ramadan" hint="Fasting log for the month of Ramadan" on={isShown('faith:ramadan')} onChange={(on) => setShown('faith:ramadan', on)} />
        <Toggle icon="local_florist" label="Our Lady of Guadalupe" hint="The December 12 feast" on={isShown('faith:guadalupe')} onChange={(on) => setShown('faith:guadalupe', on)} />
      </section>
    </div>
  )
}
