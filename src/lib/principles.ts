/** Lines to live by (one is shown on the Overview each day) and free-form notes such as goals or a prayer. */
export type Principles = { lines: string[]; notes: { id: string; title: string; text: string }[] }
export const PRINCIPLES_DEFAULT: Principles = { lines: [], notes: [] }

/** The line for today: the same all day, the next one tomorrow. */
export const lineForToday = (lines: string[]) => {
  if (!lines.length) return undefined
  const i = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000) % lines.length
  return { text: lines[i], number: i + 1 }
}
