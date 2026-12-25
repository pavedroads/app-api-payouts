// The promises in openspec/specs/desk/spec.md. Each scenario there has a test of the same name here.
import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { startDatabase } from './database.ts'
import { CALLER_KEYS, passOf } from './passes.ts'
import { start } from './start.ts'
import { startWorld } from './world.ts'

process.env.DB_URL = await startDatabase({ after })
const { ledger, bank, forget } = await startWorld({ after })
const { closeDatabase, makeTables, query } = await import('../src/platform/database.ts')
const { payoutDay } = await import('../src/payouts/day.ts')
const { payOut } = await import('../src/payouts/run.ts')
const { patience } = await import('../src/payouts/trouble.ts')
await makeTables()
after(closeDatabase)
patience.pauses = []

const CAFE = 'biz_cornercafe000001', FLOWERS = 'biz_flowershop000002', BAKERY = 'biz_bakery0000000003'
const TODAY = payoutDay(), BEFORE = Temporal.PlainDate.from(TODAY).subtract({ days: 7 }).toString()
const { address } = await start({ after } as Parameters<typeof start>[0], 'desk', { CALLER_KEYS })

async function open(path = '/', person = 'chloe-dubois') {
  const answer = await fetch(address + path, { headers: person ? { 'x-pavedroads-person': person } : {} })
  const page = await answer.text()
  const main = page.slice(page.indexOf('<main>'), page.indexOf('</main>'))
  assert.doesNotMatch(main, /undefined|false|null|NaN/, 'a value that nobody thought of stands on the page')
  return { status: answer.status, headers: answer.headers, page, words: main.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ') }
}

beforeEach(async () => {
  forget()
  await query('truncate files, payouts, runs restart identity cascade')
})

test('Chloe looks in the morning', async () => {
  ledger.owe(CAFE, 1230)
  ledger.owe(FLOWERS, 98_000)
  ledger.owe(BAKERY, 45)
  await payOut(TODAY)
  const { status, page, words, headers } = await open()
  assert.equal(status, 200)
  assert.match(page, /Signed in as Chloe Dubois</, 'only the name: the door does not say which team somebody is in')
  assert.match(words, /£992\.30 went out to 2 businesses/)
  assert.match(words, /biz_flowershop000002 £980\.00 Paid out_[a-z0-9]{16}/)
  assert.match(words, /1 business: too little to pay out/)
  assert.doesNotMatch(words, /pave app start/, 'a new run would change nothing')
  assert.equal(headers.get('cache-control'), 'no-store')
})

test('Before the first run of the day', async () => {
  const { words } = await open()
  assert.match(words, /Nothing has gone out yet The payouts go out at 02:30, Monday to Friday\./)
  assert.match(words, /Nothing is left behind/)
})

test('Nobody had to be paid', async () => {
  await payOut(TODAY)
  assert.match((await open()).words, /Nobody had to be paid The run at \d\d:\d\d found nobody whom we owe £1 or more/)
})

test('The bank was silent', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 503 }]
  await assert.rejects(payOut(TODAY))
  const { words } = await open()
  assert.match(words, /Nothing went out The run at \d\d:\d\d could not finish/)
  assert.match(words, new RegExp(`Waits: ${TODAY}\\.json, £12\\.30 for 1 business The bank did not answer\\. The next run sends the same file again`))
  assert.match(words, /To start it now: pave app start payouts\/payout-file/)

  await payOut(TODAY)
  assert.match((await open()).words, /£12\.30 went out to 1 business .* Nothing is left behind/)
})

test('A file of last week still waits', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 503 }]
  await assert.rejects(payOut(BEFORE))
  assert.match((await open()).words, new RegExp(`Waits: ${BEFORE}\\.json, £12\\.30 for 1 business \\(from .+\\) The bank did not answer`))
})

test('The bank said no', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 422, body: { message: 'We <b>closed</b> this account.' } }]
  await assert.rejects(payOut(TODAY))
  const { page, words } = await open()
  assert.match(words, /Refused: .+\.json, £12\.30 for 1 business The bank said: "We &lt;b&gt;closed&lt;\/b&gt; this account\." Nobody in it was paid/)
  assert.ok(!page.includes('<b>closed'))
})

test('A new file took the place of the refused one', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 422, body: { message: 'We do not know this account yet.' } }]
  await assert.rejects(payOut(TODAY))
  await payOut(TODAY)
  const { words } = await open()
  assert.match(words, /£12\.30 went out to 1 business The bank has it, and the ledger knows every payout\./)
  assert.match(words, /Refused: .+ The bank said: "We do not know this account yet\." Everybody in it was paid in a later file\./)
  assert.doesNotMatch(words, /Nobody in it was paid|pave app start/, 'or somebody pays them once more by hand')
})

test('The bank has it, the ledger does not', async () => {
  ledger.owe(CAFE, 1230)
  ledger.accidents = [{ on: '/entries', status: 503 }]
  await assert.rejects(payOut(TODAY))
  assert.match((await open()).words, /£12\.30 went out to 1 business .* not in the ledger yet: 1 payout of .+ The ledger did not answer\. The next run tells the ledger/)
})

test('The file went out a day later', async () => {
  ledger.owe(CAFE, 1230)
  bank.accidents = [{ status: 503 }]
  await assert.rejects(payOut(BEFORE))
  assert.match((await open(`/days/${BEFORE}`)).words, /Nothing went out The run at \d\d:\d\d could not finish\. You read why below\./)

  await payOut(TODAY)
  const { words } = await open(`/days/${BEFORE}`)
  assert.match(words, /£12\.30 went out to 1 business The bank has it, and the ledger knows every payout\./)
  assert.match(words, /The bank took it on [A-Z][a-z]+, \d+ [A-Z][a-z]+ \d{4}, at \d\d:\d\d\..+ Nothing is left behind/)
  assert.match((await open()).words, /Nobody had to be paid/)
})

test('One of two runs stopped', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(TODAY)
  const stopped = "insert into runs (day, started_at, ended_at, trouble) select $1, started_at, ended_at + interval '1 second', 'Another run made a file at the same moment.' from runs limit 1"
  await query(stopped, [TODAY])
  const { words } = await open()
  assert.match(words, /The bank has it, and the ledger knows every payout\..+ Nothing is left behind/)
  assert.doesNotMatch(words, /pave app start/)

  // It left something behind after the other one had ended: the file says so.
  await query('update payouts set booked_at = null')
  assert.match((await open()).words, /Not everything is done yet.+ not in the ledger yet: 1 payout of/)
  await query('update payouts set booked_at = now()')

  // The same on a day without a payout. And a trouble that nobody has mended yet stays.
  await query(stopped, [BEFORE])
  assert.match((await open(`/days/${BEFORE}`)).words, /Nothing went out The run at \d\d:\d\d did not finish\. Another one did its work\./)
  await query("insert into runs (day, started_at, ended_at, trouble) values ($1, now() + interval '1 minute', now() + interval '2 minutes', 'The ledger did not answer.')", [TODAY])
  assert.match((await open()).words, /Not everything is done yet.+ did not finish The ledger did not answer\. The next run goes on from there\./)
})

test('Chloe wants the file', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(TODAY)
  const link = /href="(\/files\/[^"]+)" [^>]*download>Download the file</.exec((await open()).page)![1]
  const { page, headers } = await open(link)
  assert.equal(page, bank.taken.get(`${TODAY}.json`)!.text)
  assert.equal(headers.get('content-disposition'), `attachment; filename="${TODAY}.json"`)
  assert.equal((await open('/files/2020-01-01.json')).status, 404)
})

test('Chloe looks at another day', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(BEFORE)
  const { page } = await open()
  assert.ok(page.includes(`href="/days/${BEFORE}"`))
  assert.match((await open(`/days/${BEFORE}`)).words, /£12\.30 went out to 1 business/)
  for (const day of ['yesterday', '2026-02-31', '2026-12-28T00:00']) {
    const { status, words } = await open(`/days/${day}`)
    assert.equal(status, 404)
    assert.match(words, /Nothing is here There is no such day/)
  }
})

test('Somebody comes another way', async () => {
  ledger.owe(CAFE, 1230)
  await payOut(TODAY)
  for (const path of ['/', `/days/${TODAY}`, `/files/${TODAY}.json`]) for (const person of ['', 'Chloe <script>']) {
    const { status, page } = await open(path, person)
    assert.equal(status, 401)
    assert.match(page, /Nobody is signed in/)
    assert.ok(!page.includes(CAFE))
  }
  // An app of ours that writes the name of a person into its call is still an app.
  const answer = await fetch(address, { headers: { authorization: passOf('merchant-app'), 'x-pavedroads-person': 'chloe-dubois' } })
  assert.equal(answer.status, 401)
  assert.ok(!(await answer.text()).includes(CAFE))
})
