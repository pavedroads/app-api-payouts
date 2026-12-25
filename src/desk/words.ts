// What a day looked like, in sentences for somebody who looks after money.
import { app } from '../platform/app.ts'
import { clock, longDay } from '../payouts/day.ts'
import { pounds } from '../payouts/money.ts'
import type { SeenFile, SeenRun } from './seen.ts'

export type Headline = { tone: 'good' | 'quiet' | 'waits' | 'bad'; title: string; text: string }
export type NotOut = { what: string; why: string; next: string; runHelps: boolean }

const many = (count: number, one: string, more: string) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : more}`
export const businesses = (count: number) => many(count, 'business', 'businesses')

const isDone = (file: SeenFile) => file.takenAt !== null && file.notBooked === 0
const isOpen = (file: SeenFile) => !isDone(file) && !(file.refusedAt && file.paidLater)
const total = (files: SeenFile[], what: 'count' | 'sum') => files.reduce((sum, file) => sum + file[what], 0)

/** The one sentence at the top of a day. */
export function headline(files: SeenFile[], run: SeenRun | undefined): Headline {
  const sent = files.filter(file => file.takenAt), open = files.some(isOpen)
  if (sent.length > 0) {
    const title = `${pounds(total(sent, 'sum'))} went out to ${businesses(total(sent, 'count'))}`
    if (!open && (!run?.trouble || run.madeGood)) return { tone: 'good', title, text: 'The bank has it, and the ledger knows every payout.' }
    return { tone: 'waits', title, text: 'Not everything is done yet. You read why below.' }
  }
  const title = 'Nothing has gone out yet'
  if (!run) return { tone: 'quiet', title, text: `The payouts go out ${schedule()}.` }
  if (run.madeGood && !open && (run.trouble || !run.endedAt)) return { tone: 'quiet', title: 'Nothing went out', text: `The run at ${clock(run.startedAt)} did not finish. Another one did its work.` }
  if (!run.endedAt) return { tone: 'quiet', title, text: `A run began at ${clock(run.startedAt)}. It has not said yet how it ended.` }
  if (run.trouble) return { tone: 'bad', title: 'Nothing went out', text: `The run at ${clock(run.startedAt)} could not finish. You read why below.` }
  return { tone: 'quiet', title: 'Nobody had to be paid', text: `The run at ${clock(run.startedAt)} found nobody whom we owe £1 or more.` }
}

/** Everything that did not go out, why, and what happens to it. `latest` is the last run of all, for files of earlier days that still wait. */
export function notOut(files: SeenFile[], run: SeenRun | undefined, older: SeenFile[] = [], latest = run): NotOut[] {
  const out = [
    ...older.map(file => about(file, latest?.trouble, ` (from ${longDay(file.day)})`)),
    ...files.filter(file => !isDone(file)).map(file => about(file, run?.trouble))
  ]
  if (run?.trouble && !run.madeGood && out.length === 0) out.push({ what: `The run at ${clock(run.startedAt)} did not finish`, why: run.trouble, next: 'The next run goes on from there.', runHelps: true })
  if (run?.tooSmall) out.push({ what: `${businesses(run.tooSmall)}: too little to pay out`, why: 'A payout starts at £1.', next: 'The money waits until it is enough.', runHelps: false })
  return out
}

function about(file: SeenFile, trouble: string | null | undefined, from = ''): NotOut {
  const what = `${file.name}, ${pounds(file.sum)} for ${businesses(file.count)}${from}`, why = trouble ?? 'The last run ended before it came to this.'
  if (file.refusedAt) {
    const next = file.paidLater ? 'Everybody in it was paid in a later file.' : 'Nobody in it was paid. The next run puts the money into a new file.'
    return { what: `Refused: ${what}`, why: `The bank said: "${file.refusedWhy}"`, next, runHelps: !file.paidLater }
  }
  if (!file.takenAt) return { what: `Waits: ${what}`, why, next: 'The next run sends the same file again. The bank takes a file once, so nobody is paid twice.', runHelps: true }
  return { what: `Out, but not in the ledger yet: ${many(file.notBooked, 'payout', 'payouts')} of ${what}`, why, next: 'The next run tells the ledger, before anybody else is paid.', runHelps: true }
}

/** "at 02:30, Monday to Friday", from the line in app.yaml. Any other schedule stands there as it is. */
function schedule({ schedule = '' } = app.components['payout-file'] as { schedule?: string }): string {
  const [, minute, hour] = /^(\d+) (\d+) \* \* 1-5$/.exec(schedule) ?? []
  return hour ? `at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}, Monday to Friday` : `by the clock: ${schedule}`
}
