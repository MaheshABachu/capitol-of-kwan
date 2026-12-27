import type { ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import SignIn from '../pages/SignIn'

/** Renders children only for a signed-in user; otherwise shows the sign-in form in place. */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return <p className="empty page">Loading…</p>
  if (!session) return <SignIn />
  // key on user id so switching accounts remounts and refetches everything
  return <div key={session.user.id}>{children}</div>
}
