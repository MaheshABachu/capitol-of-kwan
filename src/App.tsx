import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import AddSection from './pages/AddSection'
import { AuthProvider, useAuth } from './lib/auth'
import Books from './pages/Books'
import CustomList from './pages/CustomList'
import Dashboard from './pages/Dashboard'
import Guitar from './pages/Guitar'
import Habits from './pages/Habits'
import Health from './pages/Health'
import Home from './pages/Home'
import Movies from './pages/Movies'
import Music from './pages/Music'
import OAuthConsent from './pages/OAuthConsent'
import Principles from './pages/Principles'
import Religious from './pages/Religious'
import Settings from './pages/Settings'
import SignIn from './pages/SignIn'
import TrackerPlaceholder from './pages/TrackerPlaceholder'
import Trips from './pages/Trips'

const guard = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>

/** Signed in: the dashboard. Signed out: the landing page. */
function Root() {
  const { session, loading } = useAuth()
  if (loading) return null
  return session ? guard(<Dashboard />) : <Home />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Root />} />
            <Route path="signin" element={<SignIn />} />
            <Route path="oauth/consent" element={guard(<OAuthConsent />)} />
            <Route path="books" element={guard(<Books />)} />
            <Route path="movies" element={guard(<Movies />)} />
            <Route path="music" element={guard(<Music />)} />
            <Route path="guitar" element={guard(<Guitar />)} />
            <Route path="events" element={guard(<Trips />)} />
            <Route path="trips" element={<Navigate to="/events" replace />} />
            <Route path="religious" element={guard(<Religious />)} />
            <Route path="health" element={guard(<Health />)} />
            <Route path="principles" element={guard(<Principles />)} />
            <Route path="add" element={guard(<AddSection />)} />
            <Route path="list/:id" element={guard(<CustomList />)} />
            <Route path="settings" element={guard(<Settings />)} />
            <Route path="habits" element={guard(<Habits />)} />
            <Route path="faith" element={<Navigate to="/religious" replace />} />
            <Route path=":slug" element={<TrackerPlaceholder />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
