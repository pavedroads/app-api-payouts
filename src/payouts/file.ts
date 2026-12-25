// Who is paid today, and what the bank reads about it.
import { randomInt } from 'node:crypto'
import { Trouble } from './trouble.ts'

export type Balance = { business: string; owed: number; currency: string }

/** In pence. Below this a payout costs more than it brings, so the money waits until it is more. */
const SMALLEST = 100

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'
export const newPayout = () => `out_${Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`

/** Nobody is paid on a guess: one balance that we can't read stops the whole file. */
export function readBalances(said: unknown): Balance[] {
  const balances = (said as { balances?: Balance[] } | undefined)?.balances
  if (!Array.isArray(balances)) throw new Trouble('The ledger did not say what we owe, so nobody was paid.')
  const seen = new Set<string>()
  for (const [index, one] of balances.entries()) {
    const isGood = /^biz_[a-z0-9]{16}$/.test(one?.business) && Number.isSafeInteger(one.owed) && one.currency === 'GBP'
    if (!isGood || seen.has(one.business)) throw new Trouble(`The ledger sent ${balances.length} balances, and we can't read number ${index + 1}. So nobody was paid.`)
    seen.add(one.business)
  }
  return balances
}

/** Everybody whom we owe enough and who is not paid yet on this day. The others wait. */
export function share(balances: Balance[], paidAlready: string[]) {
  const waiting = balances.filter(one => one.owed > 0 && !paidAlready.includes(one.business))
  return { due: waiting.filter(one => one.owed >= SMALLEST), tooSmall: waiting.filter(one => one.owed < SMALLEST).length }
}

/** The first file of a day has the day as its name. Another one follows only when somebody came too late for the first. */
export const nameOf = (day: string, before: number) => before === 0 ? `${day}.json` : `${day}-${before + 1}.json`

/**
 * What the bank reads. The same balances always give the same letters, whoever makes the file and when.
 * The ledger knows a business by its number only, and nobody tells us more. So the number stands for the name and for the account.
 */
export const textOf = (day: string, due: Balance[]) => JSON.stringify({
  day,
  payouts: due.toSorted((a, b) => a.business < b.business ? -1 : 1).map(({ business, owed }) => ({ 'business-name': business, account: business, amount: owed }))
})
