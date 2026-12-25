// One run of the job. It may be switched off at any line: the next run reads what is written down, and goes on from there.
import { putFile } from '../platform/files.ts'
import { print } from '../platform/lines.ts'
import * as bank from './bank.ts'
import { utc } from './day.ts'
import { share } from './file.ts'
import { lastNumber, makeFile, notBooked, noteBooked, noteRefused, noteTaken, noteTry, openFiles, paidOn, type File } from './kept.ts'
import * as ledger from './ledger.ts'
import { beginRun, endRun, noteTooSmall } from './runs.ts'
import { NoBank, patiently, Trouble } from './trouble.ts'

export async function payOut(day: string): Promise<void> {
  const run = await beginRun(day)
  try {
    // The order is the promise. The ledger says that we owe a payout until it is booked, so every older file ends before we ask what we owe.
    // The number comes first of all: if another run makes a file while we look, ours can't have the same number, and nobody is paid twice.
    const number = await lastNumber() + 1
    for (const file of await openFiles()) await finish(file)
    const { due, tooSmall } = share(await ledger.balances(), await paidOn(day))
    await noteTooSmall(run, tooSmall)
    if (due.length > 0) await finish(await makeFile(number, day, due))
    await ledger.figure(day, await bank.balance())
    await endRun(run)
    print('every payout is out')
  } catch (error) {
    await endRun(run, wordsOf(error))
    if (error instanceof Trouble) print(error.message, { level: error instanceof NoBank ? 'info' : 'error' })
    if (!(error instanceof NoBank)) throw error
  }
}

async function finish(file: File): Promise<void> {
  const takenAt = file.takenAt ?? await bring(file)
  for (const payout of await notBooked(file)) {
    await ledger.book(payout, utc(takenAt))
    await noteBooked(payout)
  }
  print('the bank and the ledger know this file', { key: file.name, count: file.count })
}

/** Brings one file to the bank. It is kept first, so we can always show what we sent. */
async function bring(file: File): Promise<Date> {
  await patiently('Our store for files', () => putFile(file.name, file.text))
  const { taken, isNo, words } = await patiently('The bank', () => bank.send(file.name, file.text), () => noteTry(file))
  if (taken === file.count) return noteTaken(file)
  if (isNo && await noteRefused(file, words)) throw new Trouble(`The bank refused ${file.name}. Nobody in it was paid.`, words)
  throw new Trouble(`The bank may have ${file.name}, but does not say so. Ask the bank. Until it is clear, nobody is paid.`, words)
}

const wordsOf = (error: unknown): string => error instanceof Trouble
  ? error.message + (error.theirWords ? ` It said: "${error.theirWords}"` : '')
  : 'Something went wrong that nobody thought of. The lines of this run say where.'
