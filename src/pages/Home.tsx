import { Link } from 'react-router-dom'
import { aims, goals, prayer, scrolls, scrollsTitle } from '../data/principles'

const toRoman = (n: number) =>
  ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] ?? String(n)

export default function Home() {
  return (
    <div className="landing">
      <section className="hero">
        <p className="eyebrow">A life of resolve</p>
        <h1 className="title">
          Capitol <em>of</em> Kwan
        </h1>
        <p className="motto">
          The Whole Package: Love, Respect, Community, and the Dollars that go with it
        </p>
        <p className="pitch">
          One calm place to keep track of the books you read, films you watch, albums you love, songs you’re learning, daily habits, workouts and trips.
        </p>
        <div className="hero-cta">
          <Link to="/signin?mode=signup" className="cta-primary">Create a free account</Link>
          <Link to="/signin" className="cta-secondary">Sign in</Link>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Guiding Principles</h2>
        <div className="principles">
          <article className="principle">
            <header className="principle-head">
              <span className="principle-num">I</span>
              <h3>{scrollsTitle}</h3>
            </header>
            <ol className="scrolls">
              {scrolls.map((s) => (
                <li key={s.number} className="scroll">
                  <span className="scroll-num">{toRoman(s.number)}</span>
                  <span className="scroll-text">{s.text}</span>
                </li>
              ))}
            </ol>
          </article>

          <article className="principle">
            <header className="principle-head">
              <span className="principle-num">II</span>
              <h3>{prayer.title}</h3>
            </header>
            <blockquote className="prayer">
              {prayer.stanzas.map((stanza, i) => (
                <p key={i}>
                  {stanza.map((line, j) => (
                    <span key={j} className="line">
                      {line}
                    </span>
                  ))}
                </p>
              ))}
              <p className="amen">{prayer.closing}</p>
            </blockquote>
          </article>

          <article className="principle">
            <header className="principle-head">
              <span className="principle-num">III</span>
              <h3>{aims.title}</h3>
            </header>
            <dl className="aims">
              {aims.items.map((a) => (
                <div key={a.name} className="aim">
                  <dt>
                    {a.name} <span className="aim-gloss">{a.gloss}</span>
                  </dt>
                  <dd>{a.text}</dd>
                </div>
              ))}
            </dl>
          </article>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Goals</h2>
        <dl className="goals">
          {goals.map((g) => (
            <div key={g.pillar} className="pillar">
              <dt>{g.pillar}</dt>
              {g.items.map((item) => (
                <dd key={item}>{item}</dd>
              ))}
            </div>
          ))}
        </dl>
      </section>

      <section className="cta">
        <p>Track books, films, music, guitar, trips, faith and health, for good.</p>
        <Link to="/signin">Sign in to start</Link>
      </section>
    </div>
  )
}
