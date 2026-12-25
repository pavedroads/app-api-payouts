// The component `api`: merchant-app asks what was paid to a business.
import { utc } from './payouts/day.ts'
import { Refused } from './platform/callers.ts'
import { query } from './platform/database.ts'
import { serve } from './platform/serve.ts'

export const start = () => serve({
  'GET /payouts': { action: 'read', answer: async call => ({ body: { payouts: await paidTo(call.query.get('business')) } }) }
})

/**
 * The newest first, and only what the bank has: money in a file that still waits is on its way, and nobody should read that it came.
 * `at` is when we asked what we owe. Whatever a customer paid later is not in this payout.
 */
async function paidTo(business: string | null) {
  if (!/^biz_[a-z0-9]{16}$/.test(business ?? '')) throw new Refused(400, 'Whose payouts? Name one business: GET /payouts?business=biz_ and its 16 letters or digits.')
  const rows = await query(`
    select payout, files.day::text, made_at, amount, currency from payouts join files on file = number
    where business = $1 and taken_at is not null order by number desc`, [business])
  return rows.map(({ payout, day, made_at, amount, currency }) => ({ payout, day, at: utc(made_at), amount: Number(amount), currency, state: 'sent' }))
}
