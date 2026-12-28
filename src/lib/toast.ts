// One message bar for the whole app ("Added …", "Removed … · Undo"). A new message replaces the old one.
import { useSyncExternalStore, type ReactNode } from 'react'

export type ToastAction = { label: string; run: () => void }
export type Toast = { id: number; text: string; actions?: ToastAction[]; extra?: ReactNode; ms?: number }

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())

export function showToast(t: Omit<Toast, 'id'>) {
  clearTimeout(timer)
  current = { ...t, id: Date.now() + Math.random() }
  timer = setTimeout(hideToast, t.ms ?? 6000)
  emit()
}

export function hideToast() {
  clearTimeout(timer)
  current = null
  emit()
}

export function useToast() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => current,
  )
}
