// The ledger knows what we owe each business. We ask it before we pay, and tell it afterwards.
import { randomUUID } from 'node:crypto'
import { call } from '../platform/calls.ts'
import { readBalances, type Balance } from './file.ts'
import { patiently, Trouble } from './trouble.ts'

export async function balances(): Promise<Balance[]> {
  const { status, body } = await patiently('The ledger', () => call('ledger', 'GET /balances', { within: 10_000 }))
  if (status !== 200) throw new Trouble('The ledger did not say what we owe.', body?.message)
  return readBalances(body)
}

/** The money left the bank, and we owe it no more. `at` never changes for one payout, because the ledger compares the whole entry. */
export async function book({ payout, business, amount }: { payout: string; business: string; amount: number }, at: string): Promise<void> {
  const entry = `payout:${payout}`
  await tell('POST /entries', entry, { entry, at, lines: [{ account: 'bank', amount: -amount }, { account: business, amount }] })
}

/** What the bank says lies there after the payouts of this day. The ledger compares it with its own books each morning. */
export const figure = (day: string, balance: number) => tell('POST /bank-figures', randomUUID(), { day, balance })

async function tell(what: string, key: string, body: object): Promise<void> {
  const { status, body: said } = await patiently('The ledger', () => call('ledger', what, { body, key, within: 10_000 }))
  if (status !== 200 && status !== 201) throw new Trouble('The ledger did not take what we told it.', said?.message)
}
