// What the job writes down: each file, who is paid in it, and how far it is. Whoever reads this knows where to go on.
import { query, together } from '../platform/database.ts'
import { nameOf, newPayout, textOf, type Balance } from './file.ts'
import { Trouble } from './trouble.ts'

export type File = { number: number; name: string; text: string; count: number; takenAt: Date | null }
export type Payout = { payout: string; business: string; amount: number }

export const lastNumber = async (): Promise<number> => (await query('select coalesce(max(number), 0) as last from files'))[0].last

/** Files that the bank or the ledger does not know completely yet, the oldest first. */
export const openFiles = async () => await query(`
  select number, name, text, taken_at as "takenAt", (select count(*)::integer from payouts where file = number) as count
  from files where refused_at is null and (taken_at is null or exists (select from payouts where file = number and booked_at is null))
  order by number`) as File[]

export const paidOn = async (day: string): Promise<string[]> =>
  (await query('select business from payouts where day = $1 and not refused', [day])).map(one => one.business)

/** The file and its payouts stand there together, or not at all. If another run took this number, we lose, and nothing happened. */
export const makeFile = (number: number, day: string, due: Balance[]): Promise<File> => together(async query => {
  const [{ before }] = await query('select count(*)::integer as before from files where day = $1', [day])
  const name = nameOf(day, before), text = textOf(day, due)
  await query('insert into files (number, name, day, text) values ($1, $2, $3, $4)', [number, name, day, text])
  for (const { business, owed, currency } of due) {
    await query('insert into payouts (payout, file, day, business, amount, currency) values ($1, $2, $3, $4, $5, $6)', [newPayout(), number, day, business, owed, currency])
  }
  return { number, name, text, count: due.length, takenAt: null }
}).catch(error => {
  throw error.code === '23505' ? another('made a file') : error
})

const another = (what: string) => new Trouble(`Another run ${what} at the same moment. This one stopped, and nobody is paid twice.`)

/** Written down before each try, so that whoever comes later knows that the bank may have the file. */
export async function noteTry({ number }: File): Promise<void> {
  const open = await query('update files set tries = tries + 1 where number = $1 and refused_at is null returning number', [number])
  if (open.length === 0) throw another('gave this file up')
}

/** The moment stays the same, also when two runs note it. */
export const noteTaken = async ({ number }: File): Promise<Date> =>
  (await query('update files set taken_at = coalesce(taken_at, now()) where number = $1 returning taken_at', [number]))[0].taken_at

/**
 * The bank said no to the only try there ever was, so nobody in this file was paid. All of them may stand in another file, also today.
 * After more than one try this is false: an earlier one may have arrived although no answer came back.
 */
export const noteRefused = ({ number }: File, why: string): Promise<boolean> => together(async query => {
  const sure = await query('update files set refused_at = now(), refused_why = $2 where number = $1 and tries = 1 and taken_at is null returning number', [number, why])
  if (sure.length > 0) await query('update payouts set refused = true where file = $1', [number])
  return sure.length > 0
})

export const notBooked = async ({ number }: File): Promise<Payout[]> =>
  (await query('select payout, business, amount from payouts where file = $1 and booked_at is null order by payout', [number]))
    .map(({ payout, business, amount }) => ({ payout, business, amount: Number(amount) }))

export const noteBooked = ({ payout }: Payout) => query('update payouts set booked_at = now() where payout = $1', [payout])
