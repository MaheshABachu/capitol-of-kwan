import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { trackers } from '../data/trackers'
import { signOut, useAuth } from '../lib/auth'
import { useSidebar } from '../lib/prefs'
import { useTheme } from '../lib/theme'
import Icon from './Icon'
import Toaster from './Toaster'

export default function Layout() {
  const { session } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const dark = theme === 'dark'
  const { items, move, loading: prefsLoading } = useSidebar()
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  // On phones the nav is a sideways strip: keep the current page's tab in view.
  useEffect(() => {
    navRef.current?.querySelector('.nav-item.active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    window.scrollTo(0, 0) // a new page starts at its top
  }, [pathname])
  // Signed out: show every section as a preview. Signed in: only the ones added (once known).
  const ready = session
    ? prefsLoading ? [] : items
    : trackers.filter((t) => t.ready).map((t) => ({ id: t.slug, name: t.name, icon: t.icon, to: `/${t.slug}` }))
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

        <div className="nav-section">{session ? 'Your sections' : 'Sections'}</div>
        {ready.map((t) => (
          <NavLink
            key={t.id}
            to={t.to}
            className={({ isActive }) => `${nav({ isActive })} ${dragging === t.id ? 'dragging' : ''} ${over === t.id && dragging !== t.id ? 'drop' : ''}`}
            title={session ? 'Drag to reorder' : undefined}
            draggable={!!session}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move'
              setDragging(t.id)
            }}
            onDragOver={(e) => {
              if (!dragging) return
              e.preventDefault()
              setOver(t.id)
            }}
            onDrop={(e) => {
              if (!dragging) return
              e.preventDefault()
              move(dragging, t.id)
            }}
            onDragEnd={() => {
              setDragging(null)
              setOver(null)
            }}
          >
            <Icon name={t.icon} /> {t.name}
          </NavLink>
        ))}
        {soon.map((t) => (
          <NavLink key={t.slug} to={`/${t.slug}`} className={({ isActive }) => `nav-item soon ${isActive ? 'active' : ''}`}>
            <Icon name={t.icon} /> {t.name} <span className="soon-tag">Soon</span>
          </NavLink>
        ))}
        {session && (
          <NavLink to="/add" className={({ isActive }) => `nav-item add-section ${isActive ? 'active' : ''}`}>
            <Icon name="add_circle" /> Add a section
          </NavLink>
        )}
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
      <Toaster />
    </div>
  )
}
