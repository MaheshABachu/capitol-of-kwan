import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { PageHeader } from '../components/ui'
import { trackers } from '../data/trackers'
import { useHidden } from '../lib/prefs'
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
        <h2 className="card-title">Faith sections</h2>
        <Toggle icon="dark_mode" label="Ramadan" hint="Fasting log for the month of Ramadan" on={isShown('faith:ramadan')} onChange={(on) => setShown('faith:ramadan', on)} />
        <Toggle icon="local_florist" label="Our Lady of Guadalupe" hint="The December 12 feast" on={isShown('faith:guadalupe')} onChange={(on) => setShown('faith:guadalupe', on)} />
      </section>
    </div>
  )
}
