import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { trackers } from '../data/trackers'

export default function TrackerPlaceholder() {
  const { slug } = useParams()
  const tracker = trackers.find((t) => t.slug === slug)
  return (
    <div className="page placeholder">
      <Icon name={tracker?.icon ?? 'help'} />
      <h1>{tracker ? `${tracker.name} is coming soon` : 'Nothing here'}</h1>
      <p>{tracker ? tracker.blurb : 'No tracker lives at this address.'}</p>
      <Link to="/" className="btn">Back to overview</Link>
    </div>
  )
}
