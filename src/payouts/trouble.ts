// What to do when something outside does not answer: ask again for a while, and then say it in one sentence.
import { setTimeout as wait } from 'node:timers/promises'
import { NoAnswer } from '../platform/calls.ts'
import { print } from '../platform/lines.ts'

/** Something went wrong that a person can understand. Our sentence goes to the desk and into a line. */
export class Trouble extends Error {
  override name = 'Trouble'
  /** What the other side wrote. We don't know what is in it, so only the desk shows it. */
  theirWords?: string
  constructor(message: string, theirWords?: string) {
    super(message)
    this.theirWords = theirWords
  }
}

/** There is no way to the bank in development. Nothing goes out there, and that is right. */
export class NoBank extends Trouble {}

/** They don't let us in: our key has run out, or the way to them is not open yet. What we sent is still good, so asking again later may help. */
export class NotLetIn extends NoAnswer {
  theirWords?: string
  constructor(message: string, theirWords?: string) {
    super(message)
    this.theirWords = theirWords
  }
}

/** Seconds between two tries. At night nobody is there to start the job again, so it is patient for about ten minutes. */
export const patience = { pauses: [1, 2, 5, 10, 30, 60, 120, 300] }

/**
 * Every call of ours may be repeated: it only reads, or its key makes sure that the work is done once.
 * `before` runs ahead of each try.
 */
export async function patiently<T>(who: string, ask: () => Promise<T>, before = async () => {}): Promise<T> {
  for (let tries = 0; ; tries++) {
    await before()
    try {
      return await ask()
    } catch (error) {
      if (!(error instanceof NoAnswer)) throw error
      print(`${who} is not ready for us: ${error.message}`, { level: 'warning' })
      if (tries === patience.pauses.length) throw error instanceof NotLetIn ? new Trouble(`${who} does not let us in.`, error.theirWords) : new Trouble(`${who} did not answer.`)
      await wait(patience.pauses[tries] * 1000)
    }
  }
}
