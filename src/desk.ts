// The component `desk`: a page for Settlement. What went out today, what did not, and why.
import { readFileSync } from 'node:fs'
import { dayPage, nobodyPage, nothingPage } from './desk/page.ts'
import { daysBefore, filesOf, lastRun, payoutsOf, stillOpen, textOfFile } from './desk/seen.ts'
import { headline, notOut } from './desk/words.ts'
import { isDay, payoutDay } from './payouts/day.ts'
import { personOf } from './platform/person.ts'
import { serve, type Answer, type Call } from './platform/serve.ts'

const style = readFileSync(`${import.meta.dirname}/desk/style.css`, 'utf8')
const PRIVATE = { 'cache-control': 'no-store' }          // nobody else at this computer finds it later

export const start = () => serve({
  'GET /': forPeople(person => showDay(person, payoutDay())),
  'GET /days/:day': forPeople((person, { path }) => showDay(person, path.day)),
  'GET /files/:name': forPeople(async (person, { path }) => {
    const text = await textOfFile(path.name)
    if (text === undefined) return { status: 404, page: nothingPage(person, 'There is no file with this name. The page of its day shows the right one.') }
    return { body: JSON.parse(text), headers: { ...PRIVATE, 'content-disposition': `attachment; filename="${path.name}"` } }
  }),
  'GET /style.css': { action: 'anybody', answer: () => ({ page: style, headers: { 'content-type': 'text/css; charset=utf-8' } }) }
})

/** The door of the platform lets only Settlement in, and says who it is. Without a name the call came another way, so it gets a page that says so, and sees nothing. */
function forPeople(answer: (person: string, call: Call) => Promise<Answer>) {
  return {
    action: 'anybody',
    answer: async (call: Call): Promise<Answer> => {
      const person = personOf(call)
      return person ? answer(person, call) : { status: 401, page: nobodyPage() }
    }
  }
}

async function showDay(person: string, day: string): Promise<Answer> {
  if (!isDay(day)) return { status: 404, page: nothingPage(person, 'There is no such day. An address with a day looks like this: /days/2026-12-28.') }
  const [files, payouts, run, before] = await Promise.all([filesOf(day), payoutsOf(day), lastRun(day), daysBefore(day)])
  const left = day === payoutDay() ? notOut(files, run, await stillOpen(day), run ?? await lastRun()) : notOut(files, run)
  return { page: dayPage({ person, day, headline: headline(files, run), files, notOut: left, payouts, before }), headers: PRIVATE }
}
