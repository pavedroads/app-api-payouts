// The promises in openspec/specs/api/spec.md. Each scenario there has a test of the same name here.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { startDatabase } from './database.ts'
import { CALLER_KEYS, passOf } from './passes.ts'
import { start } from './start.ts'
import { startWorld } from './world.ts'

process.env.DB_URL = await startDatabase({ after })
const { ledger, bank } = await startWorld({ after })
const { closeDatabase, makeTables } = await import('../src/platform/database.ts')
const { payOut } = await import('../src/payouts/run.ts')
const { patience } = await import('../src/payouts/trouble.ts')
await makeTables()
after(closeDatabase)

const CAFE = 'biz_cornercafe000001', FLOWERS = 'biz_flowershop000002'
const { address } = await start({ after } as Parameters<typeof start>[0], 'api', { CALLER_KEYS })
const ask = async (path: string, app = 'merchant-app') => {
  const answer = await fetch(address + path, { headers: { authorization: passOf(app) } })
  return { status: answer.status, body: await answer.json() as any }
}

test('Corner Café looks at its payouts', async () => {
  ledger.owe(CAFE, 1230)
  ledger.owe(FLOWERS, 98_000)
  await payOut('2026-12-28')
  ledger.owe(CAFE, 700)
  await payOut('2026-12-29')

  const { status, body } = await ask(`/payouts?business=${CAFE}`)
  assert.equal(status, 200)
  assert.deepEqual(body.payouts.map((one: any) => [one.day, one.amount, one.currency, one.state]), [['2026-12-29', 700, 'GBP', 'sent'], ['2026-12-28', 1230, 'GBP', 'sent']])
  assert.match(body.payouts[0].payout, /^out_[a-z0-9]{16}$/)
  assert.match(body.payouts[0].at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
})

test('A payout that the bank does not have yet', async () => {
  patience.pauses = []
  ledger.owe('biz_bakery0000000003', 500)
  bank.accidents = [{ status: 503 }]
  await assert.rejects(payOut('2026-12-30'))
  assert.deepEqual(await ask('/payouts?business=biz_bakery0000000003'), { status: 200, body: { payouts: [] } })
})

test('A business that nobody knows', async () => {
  assert.deepEqual(await ask('/payouts?business=biz_nobody0000000000'), { status: 200, body: { payouts: [] } })
  for (const path of ['/payouts', '/payouts?business=', "/payouts?business=biz_' or true"]) {
    const { status, body } = await ask(path)
    assert.equal(status, 400)
    assert.match(body.message, /Name one business/)
    assert.match(body.page, /^https:/)
  }
})

test('Refunds is curious', async () => {
  const { status, body } = await ask(`/payouts?business=${CAFE}`, 'refunds')
  assert.equal(status, 403)
  assert.match(body.message, /openTo: \{refunds: \[read\]\}/)
  assert.equal((await fetch(`${address}/payouts?business=${CAFE}`)).status, 403, 'without a pass')
})
