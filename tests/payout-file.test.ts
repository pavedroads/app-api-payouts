// The promises in openspec/specs/payout-file/spec.md. Each scenario there has a test of the same name here.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { after, beforeEach, test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { startDatabase } from './database.ts'
import { startWorld } from './world.ts'

process.env.DB_URL = await startDatabase({ after })
const { ledger, bank, files, forget } = await startWorld({ after })
const { closeDatabase, makeTables, query } = await import('../src/platform/database.ts')
const { payoutDay } = await import('../src/payouts/day.ts')
const { payOut } = await import('../src/payouts/run.ts')
const { patience } = await import('../src/payouts/trouble.ts')
await makeTables()
after(closeDatabase)

const MONDAY = '2026-12-28', TUESDAY = '2026-12-29'
const CAFE = 'biz_cornercafe000001', FLOWERS = 'biz_flowershop000002', BAKERY = 'biz_bakery0000000003'
const lastRun = async () => (await query('select trouble, too_small, ended_at from runs order by run desc limit 1'))[0]
const everything = async () => [await query('select * from files order by number'), await query('select * from payouts order by payout')]

beforeEach(async () => {
  forget()
  patience.pauses = []
  await query('truncate files, payouts, runs restart identity cascade')
})

test('Two businesses on a Monday', async () => {
  ledger.owe(CAFE, 1230)
  ledger.owe(FLOWERS, 98_000)
  await payOut(MONDAY)

  const wanted = JSON.stringify({ day: MONDAY, payouts: [
    { 'business-name': CAFE, account: CAFE, amount: 1230 }, { 'business-name': FLOWERS, account: FLOWERS, amount: 98_000 }
  ] })
  assert.equal(bank.taken.get('2026-12-28.json')?.text, wanted)
  assert.equal(files.kept.get('2026-12-28.json'), wanted)
  const [name, entry] = [...ledger.entries].find(([name, { lines }]) => name.startsWith('payout:') && lines.some(line => line.account === CAFE))!
  assert.match(name, /^payout:out_[a-z0-9]{16}$/)
  assert.deepEqual(entry.lines, [{ account: 'bank', amount: -1230 }, { account: CAFE, amount: 1230 }])
  assert.deepEqual([ledger.owed(CAFE), ledger.owed(FLOWERS)], [0, 0])
})

test('Ninety-nine pence', async () => {
  ledger.owe(CAFE, 99)
  ledger.owe(FLOWERS, 100)
  await payOut(MONDAY)
  assert.deepEqual([bank.paid(CAFE), bank.paid(FLOWERS)], [0, 100])
  assert.equal((await lastRun()).too_small, 1)

  ledger.owe(CAFE, 1)
  await payOut(TUESDAY)
  assert.equal(bank.paid(CAFE), 100)
})

test('Money of the weekend', async () => {
  const day = (moment: string) => payoutDay(Temporal.Instant.from(moment))
  assert.equal(day('2026-12-28T02:30:00Z'), MONDAY)
  assert.equal(day('2026-07-13T23:30:00Z'), '2026-07-14', 'in London a summer day begins an hour earlier than in UTC')

  ledger.owe(CAFE, 1230)
  await payOut(day('2026-12-26T12:00:00Z'))
  ledger.owe(CAFE, 500)
  await payOut(MONDAY)
  assert.equal(bank.paid(CAFE), 1730)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-26.json', '2026-12-28.json'])
})

test('The ledger says something strange', async () => {
  ledger.owe(CAFE, 1230)
  for (const balances of [undefined, [{ business: CAFE, owed: 12.5, currency: 'GBP' }], [{ business: CAFE, owed: 1230, currency: 'EUR' }], Array(2).fill({ business: CAFE, owed: 1230, currency: 'GBP' })]) {
    ledger.accidents = [{ on: '/balances', status: 200, body: { balances } }]
    await assert.rejects(payOut(MONDAY), /nobody was paid/)
  }
  assert.equal(bank.asked, 0)
})

test('It runs twice on one day', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(MONDAY)
  const before = await everything()
  await payOut(MONDAY)
  assert.deepEqual(await everything(), before)
  assert.equal(bank.paid(CAFE), 1230)
  await assert.rejects(query("insert into payouts select 'out_twice', file, day, business, amount, currency from payouts"), /paid_once_a_day/, 'the database says no too')
})

test('More money on the same day', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(MONDAY)
  ledger.owe(CAFE, 500)
  await payOut(MONDAY)
  assert.equal(bank.paid(CAFE), 1230)
  await payOut(TUESDAY)
  assert.equal(bank.paid(CAFE), 1730)
})

test('A business comes too late for the first file', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(MONDAY)
  ledger.owe(BAKERY, 700)
  await payOut(MONDAY)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-28.json', '2026-12-28-2.json'])
  assert.deepEqual([bank.paid(CAFE), bank.paid(BAKERY)], [1230, 700])
})

test('It is switched off after the bank has taken the file', async t => {
  ledger.owe(CAFE, 1230)
  let job: ChildProcess
  const run = async () => {
    job = spawn(process.execPath, ['src/main.ts', 'payout-file'], { stdio: 'ignore' })
    t.after(() => job.kill('SIGKILL'))
    return once(job, 'exit')
  }
  bank.accidents = [{ meanwhile: () => job.kill('SIGKILL') }]
  assert.deepEqual(await run(), [null, 'SIGKILL'])
  assert.equal(bank.paid(CAFE), 1230)
  assert.equal(ledger.owed(CAFE), 1230, 'the ledger has not heard of it, so it still says that we owe the money')

  assert.deepEqual(await run(), [0, null])
  assert.equal(bank.paid(CAFE), 1230)
  assert.equal(ledger.owed(CAFE), 0)
})

test('The next day comes before the ledger knows', async () => {
  for (const accident of [{ status: 503 }, { isLost: true }]) {   // the ledger did nothing, or it did it and we never heard
    forget()
    await query('truncate files, payouts, runs restart identity cascade')
    ledger.owe(CAFE, 1230)
    ledger.accidents = [{ on: '/entries', ...accident }]
    await assert.rejects(payOut(MONDAY), /The ledger did not answer/)
    await wait(1100)                                                         // our moments have whole seconds, and the entry has to stay the same
    await payOut(TUESDAY)
    assert.equal(bank.paid(CAFE), 1230)
    assert.equal(ledger.owed(CAFE), 0)
  }
})

test('The answer of the bank gets lost', async () => {
  patience.pauses = [0]
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ isLost: true }]
  await payOut(MONDAY)
  assert.equal(bank.asked, 2)
  assert.equal(bank.paid(CAFE), 1230)
})

test('A no after an answer that got lost', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ isLost: true }, { status: 422, body: { message: 'We have something like this already.' } }]
  await assert.rejects(payOut(MONDAY), /The bank did not answer/)
  await assert.rejects(payOut(MONDAY), /The bank may have 2026-12-28.json/)
  await payOut(MONDAY)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-28.json'])
  assert.equal(bank.paid(CAFE), 1230)
})

test('Two runs at the same moment', async () => {
  for (const day of [MONDAY, TUESDAY]) {
    forget()
    await query('truncate files, payouts, runs restart identity cascade')
    ledger.owe(CAFE, 1230)
    // The worst moment: the ledger tells the slow run what we owe, and the quick one pays it before the slow one hears that.
    ledger.accidents = [{ on: '/balances', meanwhile: () => payOut(MONDAY) }]
    if (day === MONDAY) await payOut(day)
    else await assert.rejects(payOut(day), /Another run made a file at the same moment/)
    assert.equal(bank.paid(CAFE), 1230)
    await payOut(TUESDAY)
    assert.equal(bank.paid(CAFE), 1230)
    assert.equal(ledger.owed(CAFE), 0)
  }
})

test('The bank does not answer', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 503 }]
  await assert.rejects(payOut(MONDAY), /The bank did not answer/)
  assert.equal(ledger.owed(CAFE), 1230)
  assert.equal((await lastRun()).trouble, 'The bank did not answer.')

  ledger.owe(BAKERY, 700)
  await payOut(MONDAY)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-28.json', '2026-12-28-2.json'], 'first the file that waited, then a new one')
  assert.deepEqual([bank.paid(CAFE), bank.paid(BAKERY)], [1230, 700])
})

test('The bank says no', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 422, body: { message: 'account: we do not know it.' } }]
  await assert.rejects(payOut(MONDAY), /The bank refused 2026-12-28.json. Nobody in it was paid./)
  assert.match((await lastRun()).trouble, /account: we do not know it/)
  await payOut(MONDAY)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-28-2.json'])
  assert.equal(bank.paid(CAFE), 1230)
})

test('The bank does not say how many it took', async () => {
  ledger.owe(CAFE, 1230)
  for (const accident of [{ status: 202, body: {} }, { status: 202, body: { taken: 2 } }, { status: 409, body: { message: 'This key was used for another file.' } }]) {
    bank.accidents = [accident]
    await assert.rejects(payOut(MONDAY), /The bank may have 2026-12-28.json, .+ Until it is clear, nobody is paid/)
  }
  assert.equal(ledger.owed(CAFE), 1230)
  assert.equal((await query('select count(*)::integer as count from files'))[0].count, 1)
})

test('Somebody asked the bank', async () => {
  const [itHasIt, itNeverCame] = [...readFileSync('docs/when-it-fails.md', 'utf8').matchAll(/```sql\n(.+?)```/gs)].map(found => found[1])
  for (const [firstTry, step, wanted] of [[{ isLost: true }, itHasIt, '2026-12-28.json'], [{ status: 503 }, itNeverCame, '2026-12-28-2.json']] as const) {
    forget()
    await query('truncate files, payouts, runs restart identity cascade')
    ledger.owe(CAFE, 1230)
    bank.accidents = [firstTry, { status: 422, body: {} }]
    await assert.rejects(payOut(MONDAY), /did not answer/)
    await assert.rejects(payOut(MONDAY), /The bank may have/)
    await query(step)
    await payOut(MONDAY)
    assert.deepEqual([...bank.taken.keys()], [wanted])
    assert.deepEqual([bank.paid(CAFE), ledger.owed(CAFE)], [1230, 0])
  }
})

test('Our key at the bank has run out', async t => {
  t.after(() => { process.env.BANK_KEY = bank.key })
  process.env.BANK_KEY = 'an-old-key'
  ledger.owe(CAFE, 1230)
  await assert.rejects(payOut(MONDAY), /The bank does not let us in/)
  assert.match((await lastRun()).trouble, /We do not know this key/)

  process.env.BANK_KEY = bank.key
  await payOut(MONDAY)
  assert.deepEqual([...bank.taken.keys()], ['2026-12-28.json'])
  assert.equal(bank.paid(CAFE), 1230)
})

test('Our store for files is new', async () => {
  patience.pauses = [0]
  ledger.owe(CAFE, 1230)
  files.accidents = [{ status: 403 }]
  await payOut(MONDAY)
  assert.deepEqual([...files.kept.keys()], ['2026-12-28.json'])
  assert.equal(bank.paid(CAFE), 1230)
})

test('Our store for files does not answer', async () => {
  ledger.owe(CAFE, 1230)
  files.accidents = [{ status: 503 }]
  await assert.rejects(payOut(MONDAY), /Our store for files did not answer/)
  assert.equal(bank.asked, 0)
})

test('There is no way to the bank', async t => {
  const { BANK_URL } = process.env
  t.after(() => { process.env.BANK_URL = BANK_URL })
  delete process.env.BANK_URL
  ledger.owe(CAFE, 1230)
  await payOut(MONDAY)
  await payOut(MONDAY)
  assert.equal(ledger.owed(CAFE), 1230)
  assert.equal((await query('select count(*)::integer as count from files'))[0].count, 1)
  assert.match((await lastRun()).trouble, /There is no way to the bank from here/)
})

test('The figure of the day', async () => {
  await payOut(MONDAY)
  assert.deepEqual(ledger.figures.map(({ day, balance }) => ({ day, balance })), [{ day: MONDAY, balance: 1_000_000 }], 'also when nobody had to be paid')
  assert.ok(Math.abs(Date.now() - Date.parse(ledger.figures[0].at!)) < 60_000, 'when the bank said it')
  ledger.owe(CAFE, 1230)
  await payOut(TUESDAY)
  assert.equal(ledger.figures.at(-1)!.balance, 998_770)
})

test('The bank names no moment', async () => {
  for (const at of [undefined, 'just now', 1782]) {
    bank.accidents = [{ on: '/balance', status: 200, body: { balance: 5, currency: 'GBP', at } }]
    await payOut(MONDAY)
    assert.deepEqual(ledger.figures.at(-1), { day: MONDAY, balance: 5 })
  }
})
