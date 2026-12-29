import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import { STARTER_SECTIONS, trackers } from '../data/trackers'

const STEPS = [
  { n: 'I', title: 'Start small', text: 'Every account opens with Books, Movies and Music. Search a title and its cover comes with it.' },
  { n: 'II', title: 'Add what you need', text: 'Guitar, events and trips, faith, habits, health, principles, or a list you make yourself: restaurants, shows, gift ideas.' },
  { n: 'III', title: 'Tick it off', text: 'Mark things done in one tap, rate them, keep a streak. Undo is always one tap away.' },
]

export default function Home() {
  const starters = trackers.filter((t) => STARTER_SECTIONS.includes(t.slug))
  const extras = trackers.filter((t) => t.ready && !STARTER_SECTIONS.includes(t.slug))
  return (
    <div className="landing">
      <section className="hero">
        <p className="eyebrow">A calm place to keep track</p>
        <h1 className="title">
          Capitol <em>of</em> Kwan
        </h1>
        <p className="pitch">
          Keep the books you read, films you watch and albums you love in one place, then add whatever else you want to follow: habits, meals, workouts, concerts and trips, songs to learn, or lists of your own.
        </p>
        <div className="hero-cta">
          <Link to="/signin?mode=signup" className="cta-primary">Create a free account</Link>
          <Link to="/signin" className="cta-secondary">Sign in</Link>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">How it works</h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.n} className="step">
              <span className="principle-num">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <h2 className="section-title">Sections</h2>
        <ul className="feature-grid">
          {starters.map((t) => (
            <li key={t.slug} className="feature">
              <Icon name={t.icon} />
              <b>{t.name} <span className="feature-tag">Included</span></b>
              <span>{t.blurb}</span>
            </li>
          ))}
          {extras.map((t) => (
            <li key={t.slug} className="feature">
              <Icon name={t.icon} />
              <b>{t.name} <span className="feature-tag add">Add it</span></b>
              <span>{t.blurb}</span>
            </li>
          ))}
          <li className="feature">
            <Icon name="add_circle" />
            <b>Your own lists <span className="feature-tag add">Add it</span></b>
            <span>Name it, pick an icon, and start ticking things off.</span>
          </li>
        </ul>
      </section>

      <section className="cta">
        <p>Private to your account. Free. Works on your phone.</p>
        <Link to="/signin?mode=signup">Create your account</Link>
      </section>
    </div>
  )
}
