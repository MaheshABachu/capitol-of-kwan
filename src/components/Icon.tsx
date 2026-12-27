/** Material Symbols Rounded icon. `name` is the ligature, e.g. "menu_book". */
export default function Icon({ name, fill, size, className = '' }: { name: string; fill?: boolean; size?: 'sm'; className?: string }) {
  return (
    <span className={`icon ${fill ? 'fill' : ''} ${size ?? ''} ${className}`} aria-hidden>
      {name}
    </span>
  )
}
