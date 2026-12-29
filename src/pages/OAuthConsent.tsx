import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { OAuthAuthorizationDetails } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

/**
 * Supabase Auth sends people here (Site URL + /oauth/consent) when an app such as Claude
 * asks to connect to their account. Shown only once signed in (see App routes).
 */
export default function OAuthConsent() {
  const [params] = useSearchParams()
  const id = params.get('authorization_id')
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null)
  const [error, setError] = useState<string | null>(id ? null : 'This link is missing its authorization request. Start again from the app that sent you here.')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error || !data) return setError(error?.message ?? 'This request has expired. Start again from the app that sent you here.')
      // Already approved before: Supabase hands back the redirect straight away.
      if ('redirect_url' in data && !('authorization_id' in data)) return window.location.assign(data.redirect_url)
      setDetails(data as OAuthAuthorizationDetails)
    })
  }, [id])

  const decide = async (allow: boolean) => {
    if (!id) return
    setBusy(true)
    const { data, error } = allow
      ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true })
    if (error || !data) {
      setError(error?.message ?? 'Something went wrong. Try again.')
      setBusy(false)
      return
    }
    window.location.assign(data.redirect_url)
  }

  const host = (u?: string) => {
    try {
      return u ? new URL(u).host : undefined
    } catch {
      return undefined
    }
  }

  return (
    <div className="page">
      <section className="signin">
        <div className="card consent">
          {error ? (
            <>
              <h1>Can't connect</h1>
              <p className="form-msg err" role="alert">{error}</p>
            </>
          ) : !details ? (
            <p className="empty">Loading…</p>
          ) : (
            <>
              {details.client.logo_uri && <img className="consent-logo" src={details.client.logo_uri} alt="" width={48} height={48} />}
              <h1>Connect {details.client.name || 'this app'}?</h1>
              <p className="hint">
                Signed in as <strong>{details.user.email}</strong>
              </p>
              <p>
                <strong>{details.client.name || 'This app'}</strong> wants to use your Capitol of Kwan account. It will be able to:
              </p>
              <ul className="consent-list">
                <li>See your books, movies, albums, guitar songs, habits, meals, workouts and races</li>
                <li>Add to your lists, update status, ratings and notes, check off habits, and log meals and workouts</li>
              </ul>
              <p className="hint">It can't delete anything. You'll go back to {host(details.redirect_uri) ?? 'the app'} after you choose.</p>
              <div className="consent-actions">
                <button className="btn" onClick={() => decide(false)} disabled={busy}>
                  Deny
                </button>
                <button className="btn primary" onClick={() => decide(true)} disabled={busy}>
                  {busy ? 'One moment…' : 'Allow'}
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
