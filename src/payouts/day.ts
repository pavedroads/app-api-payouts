// Days and times as people in London know them. The bank and the clock that starts the job use the same ones.
const LONDON = 'Europe/London'

/** The day that a run pays for, such as 2026-12-28: today. A business is paid once a day, so a run by hand on a Saturday takes nothing away from Monday. */
export const payoutDay = (now = Temporal.Now.instant()): string => now.toZonedDateTimeISO(LONDON).toPlainDate().toString()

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

/** The same behind a day: "at 02:31", or "on Tuesday, 29 December 2026, at 02:31" when it was another day. */
export const clockOn = (day: string, moment: Date) => {
  const its = payoutDay(moment.toTemporalInstant())
  return its === day ? `at ${clock(moment)}` : `on ${longDay(its)}, at ${clock(moment)}`
}

/** The moment that somebody else wrote. Nothing when we can't read it. */
export function momentIn(text: unknown): string | undefined {
  try {
    return typeof text === 'string' ? Temporal.Instant.from(text).toString() : undefined
  } catch {
    return undefined
  }
}

/** A moment as our calls write it: 2026-12-28T02:31:00Z. */
export const utc = (moment: Date) => moment.toISOString().replace(/\.\d+Z$/, 'Z')
