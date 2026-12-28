// Deleting with Undo: the row disappears at once, but the real delete waits until the message
// goes away. Undo puts it back untouched (with its history, e.g. a habit's check-ins).
// Pending deletes are sent when the page is closed, so nothing is left half-done.
import { showToast } from './toast'

const pending = new Map<string, { commit: () => void; timer: ReturnType<typeof setTimeout> }>()

/** True while a row is waiting to be deleted: loads skip it so it doesn't flash back. */
export const isPendingDelete = (id: string) => pending.has(id)

export function deleteWithUndo(opts: { id: string; text: string; hide: () => void; restore: () => void; commit: () => void }) {
  const { id, text, hide, restore, commit } = opts
  pending.get(id)?.commit()
  hide()
  const run = () => {
    const p = pending.get(id)
    if (!p) return
    clearTimeout(p.timer)
    pending.delete(id)
    commit()
  }
  pending.set(id, { commit: run, timer: setTimeout(run, 6500) })
  showToast({
    text,
    actions: [
      {
        label: 'Undo',
        run: () => {
          const p = pending.get(id)
          if (!p) return
          clearTimeout(p.timer)
          pending.delete(id)
          restore()
        },
      },
    ],
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => [...pending.values()].forEach((p) => p.commit()))
}
