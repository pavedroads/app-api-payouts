// Everybody around payouts, for the tests: a ledger, a bank and a store for files. They keep the rules of our contract and remember what happened.
// const { ledger, bank, files } = await startWorld({ after })
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'

type Line = { account: string; amount: number }
type Said = { status: number; body?: unknown }
type Asked = { method: string; path: string; key: string; text: string; body: any; headers: IncomingMessage['headers'] }

/**
 * Something that goes wrong with the next call, or with the next one to `on`.
 * With a status this is the answer, and nothing is done. `isLost`: the work is done, and nobody hears the answer.
 * `meanwhile` happens after the work and before the answer.
 */
export type Accident = { on?: string; status?: number; body?: unknown; isLost?: boolean; meanwhile?: () => unknown }

export async function startWorld(t: { after: (work: () => void) => void }) {
  const ledger = new Ledger(), bank = new Bank(), files = new Files()
  Object.assign(process.env, {
    LEDGER_URL: await listen(t, ledger), BANK_URL: await listen(t, bank), BANK_KEY: bank.key,
    FILES_URL: (await listen(t, files)).replace('http://', 'http://payouts-payout-file:a-made-up-word@') + '/files'
  })
  return { ledger, bank, files, forget: () => { ledger.forget(); bank.forget(); files.forget() } }
}

class Ledger {
  entries = new Map<string, { text: string; lines: Line[] }>()
  figures: { day: string; balance: number; at?: string }[] = []
  accidents: Accident[] = []
  forget() { this.entries.clear(); this.figures = []; this.accidents = [] }

  /** A customer paid this much for the business, so we owe it. */
  owe(business: string, amount: number) {
    const lines = [{ account: 'bank', amount }, { account: business, amount: -amount }]
    this.entries.set(`payment:${this.entries.size}`, { text: '', lines })
  }
  of(account: string): number {
    return [...this.entries.values()].flatMap(entry => entry.lines).filter(line => line.account === account).reduce((sum, line) => sum + line.amount, 0)
  }
  owed(business: string): number { return 0 - this.of(business) }

  answer({ method, path, text, body }: Asked): Said {
    if (method === 'GET' && path === '/balances') {
      const everybody = new Set([...this.entries.values()].flatMap(entry => entry.lines).map(line => line.account).filter(name => name.startsWith('biz_')))
      return { status: 200, body: { balances: [...everybody].map(business => ({ business, owed: this.owed(business), currency: 'GBP' })).filter(one => one.owed > 0) } }
    }
    if (method === 'GET' && path.startsWith('/balances/')) {
      const business = path.split('/')[2]
      return { status: 200, body: { business, owed: this.owed(business), currency: 'GBP' } }
    }
    if (method === 'POST' && path === '/entries') {
      const before = this.entries.get(body.entry)
      if (before) return { status: before.text === text ? 200 : 409, body: { message: 'Another entry has this name.' } }
      if (body.lines.reduce((sum: number, line: Line) => sum + line.amount, 0) !== 0) return { status: 422, body: { message: 'The lines do not add up to nought.' } }
      this.entries.set(body.entry, { text, lines: body.lines })
      return { status: 201, body: { entry: body.entry } }
    }
    if (method === 'POST' && path === '/bank-figures') {
      this.figures.push(body)
      return { status: 201, body }
    }
    return { status: 404 }
  }
}

class Bank {
  key = 'a-made-up-key'
  taken = new Map<string, { text: string; answer: unknown }>()
  accidents: Accident[] = []
  asked = 0
  start = 1_000_000
  forget() { this.taken.clear(); this.accidents = []; this.asked = 0 }

  payouts(): { account: string; amount: number }[] { return [...this.taken.values()].flatMap(file => JSON.parse(file.text).payouts) }
  paid(account: string): number { return this.payouts().filter(one => one.account === account).reduce((sum, one) => sum + one.amount, 0) }

  answer({ method, path, key, text, body, headers }: Asked): Said {
    if (headers.authorization !== `Bearer ${this.key}`) return { status: 401, body: { message: 'We do not know this key.' } }
    if (method === 'GET' && path === '/balance') {
      return { status: 200, body: { balance: this.start - this.payouts().reduce((sum, one) => sum + one.amount, 0), currency: 'GBP', at: new Date().toISOString() } }
    }
    if (method !== 'POST' || path !== '/payout-files') return { status: 404 }
    this.asked++
    const before = this.taken.get(key)
    if (before) return before.text === text ? { status: 200, body: before.answer } : { status: 409, body: { message: 'This key was used for another file.' } }
    this.taken.set(key, { text, answer: { taken: body.payouts.length } })
    return { status: 202, body: { taken: body.payouts.length } }
  }
}

class Files {
  kept = new Map<string, string>()
  accidents: Accident[] = []
  forget() { this.kept.clear(); this.accidents = [] }
  answer({ method, path, text }: Asked): Said {
    if (method === 'PUT') this.kept.set(path.replace('/files/', ''), text)
    return { status: 200 }
  }
}

async function listen(t: { after: (work: () => void) => void }, who: { accidents: Accident[]; answer: (asked: Asked) => Said }): Promise<string> {
  const server = createServer(async (request: IncomingMessage, reply: ServerResponse) => {
    const text = Buffer.concat(await request.toArray()).toString()
    const asked = { method: request.method!, path: request.url!, key: String(request.headers['idempotency-key'] ?? ''), text, body: text.startsWith('{') ? JSON.parse(text) : undefined, headers: request.headers }
    const now = who.accidents.findIndex(one => !one.on || one.on === asked.path)
    const [accident] = now < 0 ? [] : who.accidents.splice(now, 1)
    const { status, body } = accident?.status ? accident as Said : who.answer(asked)
    await accident?.meanwhile?.()
    if (accident?.isLost) return request.socket.destroy()
    reply.writeHead(status, { 'content-type': 'application/json' }).end(body === undefined ? undefined : JSON.stringify(body))
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
