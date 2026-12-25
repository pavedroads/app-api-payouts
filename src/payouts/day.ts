// Days and times as people in London know them. The bank and the clock that starts the job use the same ones.
const LONDON = 'Europe/London'

/** The workday that a run pays for, such as 2026-12-28: today, or the next Monday when it is weekend. */
export function payoutDay(now = Temporal.Now.instant()): string {
  const today = now.toZonedDateTimeISO(LONDON).toPlainDate()
  const weekend = today.dayOfWeek > 5
  return today.add({ days: weekend ? 8 - today.dayOfWeek : 0 }).toString()
}

/** Is this a day as we write it: 2026-12-28, and not 2026-02-31? */
export function isDay(text: string): boolean {
  try {
    return /^2\d{3}-\d\d-\d\d$/.test(text) && Temporal.PlainDate.from(text).toString() === text
  } catch {
    return false
  }
}

/** 2026-12-28 as "Monday, 28 December 2026". */
export const longDay = (day: string) => {
  const date = Temporal.PlainDate.from(day)
  return `${date.toLocaleString('en-GB', { weekday: 'long' })}, ${date.toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
}

/** A moment as "02:31", in London. */
export const clock = (moment: Date) => moment.toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' })

/** A moment as our calls write it: 2026-12-28T02:31:00Z. */
export const utc = (moment: Date) => moment.toISOString().replace(/\.\d+Z$/, 'Z')
