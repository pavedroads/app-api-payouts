// What the desk reads. It never changes anything.
import { query } from '../platform/database.ts'

export type SeenFile = {
  name: string; day: string; count: number; sum: number
  takenAt: Date | null; refusedAt: Date | null; refusedWhy: string | null
  notBooked: number                           // how many of its payouts the ledger does not know yet
  paidLater: boolean                          // everybody in it stands in a later file that the bank has
}
export type SeenPayout = { payout: string; business: string; amount: number; name: string; state: 'sent' | 'waits' | 'refused' }
export type SeenRun = {
  startedAt: Date; endedAt: Date | null; tooSmall: number | null; trouble: string | null
  madeGood: boolean                           // another run has ended well since. Each one goes on from where the others stopped
}
export type SeenDay = { day: string; count: number; sum: number; waits: boolean }

const FILES = `
  select name, files.day::text, taken_at as "takenAt", refused_at as "refusedAt", refused_why as "refusedWhy",
    count(*)::integer as count, sum(amount) as sum, count(*) filter (where booked_at is null)::integer as "notBooked",
    bool_and(exists (
      select from payouts later join files its on its.number = later.file
      where later.business = payouts.business and later.file > payouts.file and its.taken_at is not null)) as "paidLater"
  from files join payouts on file = number`
const numbers = (rows: Record<string, any>[]): any[] => rows.map(row => ({ ...row, sum: Number(row.sum) }))

export const filesOf = async (day: string): Promise<SeenFile[]> => numbers(await query(`${FILES} where files.day = $1 group by number order by number`, [day]))

/** Files of other days that the bank or the ledger does not know completely yet. */
export const stillOpen = async (day: string): Promise<SeenFile[]> => numbers(await query(`${FILES}
  where files.day <> $1 and refused_at is null group by number having taken_at is null or bool_or(booked_at is null) order by number`, [day]))

export const payoutsOf = async (day: string): Promise<SeenPayout[]> => (await query(`
  select payout, business, amount, name, case when refused_at is not null then 'refused' when taken_at is not null then 'sent' else 'waits' end as state
  from payouts join files on file = number where files.day = $1 order by number, amount desc, business`, [day])).map(row => ({ ...row, amount: Number(row.amount) }) as SeenPayout)

/** The last run of one day, or the last one of all. */
export const lastRun = async (day?: string): Promise<SeenRun | undefined> => (await query(`
  select started_at as "startedAt", ended_at as "endedAt", too_small as "tooSmall", trouble,
    exists (select from runs others where others.ended_at > runs.started_at and others.trouble is null) as "madeGood"
  from runs where day = coalesce($1, day) order by run desc limit 1`, [day]))[0] as SeenRun | undefined

export const daysBefore = async (day: string): Promise<SeenDay[]> => numbers(await query(`
  select files.day::text, count(*) filter (where taken_at is not null)::integer as count, coalesce(sum(amount) filter (where taken_at is not null), 0) as sum,
    bool_or(taken_at is null and refused_at is null) as waits
  from files join payouts on file = number where files.day < $1 group by files.day order by files.day desc limit 10`, [day]))

export const textOfFile = async (name: string): Promise<string | undefined> => (await query('select text from files where name = $1', [name]))[0]?.text
