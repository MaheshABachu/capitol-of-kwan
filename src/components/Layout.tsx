import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { trackers } from '../data/trackers'
import { signOut, useAuth } from '../lib/auth'
import { useHidden } from '../lib/prefs'
import { useTheme } from '../lib/theme'
import Icon from './Icon'

export default function Layout() {
  const { session } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const dark = theme === 'dark'
  const { isShown } = useHidden()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  // On phones the nav is a sideways strip: keep the current page's tab in view.
  useEffect(() => {
    navRef.current?.querySelector('.nav-item.active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    window.scrollTo(0, 0) // a new page starts at its top
  }, [pathname])
  const ready = trackers.filter((t) => t.ready && (!session || isShown(`tracker:${t.slug}`)))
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

        <nav className="nav-list" ref={navRef} aria-label="Pages">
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
        {session && (
          <NavLink to="/settings" className={nav}>
            <Icon name="tune" /> Settings
          </NavLink>
        )}
        </nav>

        <div className="sidebar-foot">
          <button
            className="theme-switch"
            role="switch"
            aria-checked={dark}
            aria-label="Dark mode"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              toggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
            }}
          >
            <span className="theme-switch-label">Dark mode</span>
            <span className="theme-switch-track" aria-hidden>
              <span className="theme-switch-thumb">
                <Icon name={dark ? 'dark_mode' : 'light_mode'} size="sm" />
              </span>
            </span>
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
