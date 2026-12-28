import { useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup' | 'link'

/** Plain-language versions of the sign-in errors people actually hit. */
function friendly(msg: string) {
  if (/invalid login credentials/i.test(msg)) return 'That email and password don’t match. Check them and try again, or use “Email me a sign-in link” below.'
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first: open the link we sent you, then sign in.'
  if (/already registered/i.test(msg)) return 'There’s already an account with that email. Sign in instead.'
  if (/rate limit|too many/i.test(msg)) return 'Too many tries in a short time. Wait a minute and try again.'
  return msg
}

export default function SignIn() {
  const { session } = useAuth()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin')
  const [showPw, setShowPw] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const redirect = window.location.href
    let error: { message: string } | null = null
    if (mode === 'signin') {
      ;({ error } = await supabase.auth.signInWithPassword({ email, password }))
    } else if (mode === 'signup') {
      const res = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      error = res.error
      if (!error && !res.data.session) setMessage({ kind: 'ok', text: 'Check your email to confirm your account, then come back and sign in.' })
    } else {
      ;({ error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } }))
      if (!error) setMessage({ kind: 'ok', text: 'Sign-in link sent. Open it on this device.' })
    }
    if (error) setMessage({ kind: 'err', text: friendly(error.message) })
    setBusy(false)
  }

  if (session && pathname === '/signin') return <Navigate to="/" replace />

  return (
    <div className="page">
    <section className="signin">
      <div className="card">
      <h1>{mode === 'signup' ? 'Create an account' : 'Sign in'}</h1>
      <p className="hint">Your trackers are private to your account.</p>

      <form className="signin-form" onSubmit={submit}>
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== 'link' && (
          <label className="field">
            <span>Password</span>
            <span className="pw-wrap">
            <input
              className="input"
              type={showPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="btn ghost sm" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}>
              {showPw ? 'Hide' : 'Show'}
            </button>
            </span>
          </label>
        )}
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Email me a link'}
        </button>
        {message && <p className={`form-msg ${message.kind}`} role="status">{message.text}</p>}
      </form>

      <div className="signin-switch">
        {mode !== 'signin' && <button className="linkish" onClick={() => setMode('signin')}>Sign in with password</button>}
        {mode !== 'signup' && <button className="linkish" onClick={() => setMode('signup')}>Create an account</button>}
        {mode !== 'link' && <button className="linkish" onClick={() => setMode('link')}>Email me a sign-in link</button>}
      </div>
      </div>
    </section>
    </div>
  )
}
