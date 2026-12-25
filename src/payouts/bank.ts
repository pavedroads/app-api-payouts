// The bank is another company. It hears only the words that Security agreed to: business-name, account, amount.
import { call } from '../platform/calls.ts'
import { setting } from '../platform/settings.ts'
import { momentIn } from './day.ts'
import { NoBank, NotLetIn, patiently, Trouble } from './trouble.ts'

/** Answers that surely mean: we did not take it. After any other one the file may lie there, so we never make a new one. */
const CLEAR_NO = [400, 413, 422]

/** The name of the file is its key at the bank. So the bank takes a file once, however often we send it. */
export async function send(name: string, text: string): Promise<{ taken?: number; isNo: boolean; words: string }> {
  const { status, body } = await ask('POST /payout-files', { body: JSON.parse(text), key: name })
  return { taken: status < 300 ? body?.taken : undefined, isNo: CLEAR_NO.includes(status), words: body?.message ?? `The bank answered ${status}` }
}

/** What lies at the bank for our customers, in pence, and when it said so. */
export async function balance(): Promise<{ balance: number; at?: string }> {
  const { status, body } = await patiently('The bank', () => ask('GET /balance'))
  if (status !== 200 || !Number.isSafeInteger(body?.balance)) throw new Trouble('The bank did not say how much lies there.', body?.message)
  return { balance: body.balance, at: momentIn(body.at) }
}

async function ask(what: string, more: { body?: unknown; key?: string } = {}) {
  if (!process.env.BANK_URL) throw new NoBank('There is no way to the bank from here, so nothing goes out.')
  const { status, body } = await call('bank', what, { ...more, within: 30_000, secret: setting('BANK_KEY') })
  // This no is about us and not about the file. So the file stays as it is, and goes out once they let us in.
  if (status === 401 || status === 403) throw new NotLetIn(`bank says ${status}.`, body?.message)
  return { status, body }
}
