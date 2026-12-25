// The ledger knows what we owe each business. We ask it before we pay, and tell it afterwards.
import { randomUUID } from 'node:crypto'
import { call } from '../platform/calls.ts'
import { print } from '../platform/lines.ts'
import { readBalances, type Balance } from './file.ts'
import { patiently, Trouble } from './trouble.ts'

export async function balances(): Promise<Balance[]> {
  const { status, body } = await patiently('The ledger', () => call('ledger', 'GET /balances', { within: 10_000 }))
  if (status !== 200) throw new Trouble('The ledger did not say what we owe.', body?.message)
  return readBalances(body)
}

/** What we owe one business now, after our fee. Nothing when the ledger does not say it soon: whoever asks gets the payouts all the same. */
export async function owedTo(business: string): Promise<number | undefined> {
  try {
    const { status, body } = await call('ledger', `GET /balances/${business}`, { within: 500 })
    if (status === 200 && Number.isSafeInteger(body?.owed) && body.currency === 'GBP') return body.owed
    throw new Error(`ledger says ${status}, and no sum that we can read.`)
  } catch (error) {
    print(`We can't say what we owe a business: ${(error as Error).message}`, { level: 'warning' })
    return undefined
  }
}

/** The money left the bank, and we owe it no more. `at` never changes for one payout, because the ledger compares the whole entry. */
export async function book({ payout, business, amount }: { payout: string; business: string; amount: number }, at: string): Promise<void> {
  const entry = `payout:${payout}`
  await tell('POST /entries', entry, { entry, at, lines: [{ account: 'bank', amount: -amount }, { account: business, amount }] })
}

/** What the bank says lies there after the payouts of this day, and when it said so. The ledger compares it with its own books each morning. */
export const figure = (day: string, { balance, at }: { balance: number; at?: string }) => tell('POST /bank-figures', randomUUID(), { day, balance, at })

async function tell(what: string, key: string, body: object): Promise<void> {
  const { status, body: said } = await patiently('The ledger', () => call('ledger', what, { body, key, within: 10_000 }))
  if (status !== 200 && status !== 201) throw new Trouble('The ledger did not take what we told it.', said?.message)
}
