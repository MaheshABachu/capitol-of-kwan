import { NavLink, Outlet } from 'react-router-dom'
import { trackers } from '../data/trackers'
import { signOut, useAuth } from '../lib/auth'
import { useTheme, type ThemePref } from '../lib/theme'
import Icon from './Icon'

const NEXT: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' }
const THEME_LABEL: Record<ThemePref, { icon: string; text: string }> = {
  system: { icon: 'contrast', text: 'Theme: system' },
  light: { icon: 'light_mode', text: 'Theme: light' },
  dark: { icon: 'dark_mode', text: 'Theme: dark' },
}

export default function Layout() {
  const { session } = useAuth()
  const [theme, setTheme] = useTheme()
  const ready = trackers.filter((t) => t.ready)
  const soon = trackers.filter((t) => !t.ready)
  const nav = ({ isActive }: { isActive: boolean }) => `nav-item ${isActive ? 'active' : ''}`

  return (
    <div className="app">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Capitol of Kwan home">
          <span className="brand-mark">K</span>
          <span className="brand-text">
            Capitol <em>of</em> Kwan
          </span>
        </NavLink>

        <NavLink to="/" end className={nav}>
          <Icon name="space_dashboard" /> {session ? 'Overview' : 'Home'}
        </NavLink>

        <div className="nav-section">Trackers</div>
        {ready.map((t) => (
          <NavLink key={t.slug} to={`/${t.slug}`} className={nav}>
            <Icon name={t.icon} /> {t.name}
          </NavLink>
        ))}
        {soon.map((t) => (
          <NavLink key={t.slug} to={`/${t.slug}`} className={({ isActive }) => `nav-item soon ${isActive ? 'active' : ''}`}>
            <Icon name={t.icon} /> {t.name} <span className="soon-tag">Soon</span>
          </NavLink>
        ))}

        <div className="sidebar-foot">
          <button className="btn ghost sm theme-toggle" onClick={() => setTheme(NEXT[theme])} title="Switch theme: system, light, dark">
            <Icon name={THEME_LABEL[theme].icon} size="sm" /> <span className="theme-text">{THEME_LABEL[theme].text}</span>
          </button>
          {session ? (
            <div className="account">
              <span className="account-email" title={session.user.email}>{session.user.email}</span>
              <button className="btn ghost sm" onClick={signOut}>
                <Icon name="logout" size="sm" /> Sign out
              </button>
            </div>
          ) : (
            <NavLink to="/signin" className="btn primary sm">Sign in</NavLink>
          )}
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
