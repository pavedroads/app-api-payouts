// The pages of the desk: one for each day, one for an address that leads nowhere, and one for whoever did not sign in.
import { clockOn, longDay } from '../payouts/day.ts'
import { pounds } from '../payouts/money.ts'
import { html } from '../platform/page.ts'
import type { SeenDay, SeenFile, SeenPayout } from './seen.ts'
import { businesses, type Headline, type NotOut } from './words.ts'

type Day = { person: string; day: string; headline: Headline; files: SeenFile[]; notOut: NotOut[]; payouts: SeenPayout[]; before: SeenDay[] }

const START = 'pave app start payouts/payout-file --reason "why"'
const STATE = { sent: 'Paid', waits: 'Waits', refused: 'Refused' }

export const dayPage = ({ person, day, headline, files, notOut, payouts, before }: Day) => frame(longDay(day), person, html`
  <p class="day">${longDay(day)}</p>
  <h1 class="${headline.tone}">${headline.title}</h1>
  <p class="text">${headline.text}</p>
  ${files.map(file => html`<div class="card">
    <p><strong>${file.name}</strong><br><span class="soft">${pounds(file.sum)} for ${businesses(file.count)}. ${stateOf(file)}</span></p>
    <a class="button" href="/files/${file.name}" aria-label="Download the file ${file.name}" download>Download the file</a>
  </div>`)}

  <h2>What did not go out, and why</h2>
  ${notOut.length === 0 ? html`<p class="soft">Nothing is left behind.</p>` : html`<ul>${notOut.map(one => html`
    <li class="card stripe waits"><p><strong>${one.what}</strong></p><p>${one.why}</p><p class="soft">${one.next}</p></li>`)}</ul>`}
  ${notOut.some(one => one.runHelps) ? html`<p class="soft">The clock starts the next run. To start it now: <code>${START}</code></p>` : ''}

  <h2>Every payout</h2>
  ${payouts.length === 0 ? html`<p class="soft">There is none on this day.</p>` : html`<div class="table"><table>
    <thead><tr><th scope="col">Business</th><th scope="col" class="number">Amount</th><th scope="col">State</th><th scope="col">Payout</th></tr></thead>
    <tbody>${payouts.map(one => html`
      <tr><th scope="row"><code>${one.business}</code></th><td class="number">${pounds(one.amount)}</td><td>${STATE[one.state]}</td><td><code>${one.payout}</code></td></tr>`)}
    </tbody></table></div>`}

  <h2>Earlier days</h2>
  ${before.length === 0 ? html`<p class="soft">There is no earlier day.</p>` : html`<div class="table"><table>
    <thead><tr><th scope="col">Day</th><th scope="col" class="number">Amount</th><th scope="col">Paid</th></tr></thead>
    <tbody>${before.map(one => html`
      <tr><th scope="row"><a href="/days/${one.day}">${longDay(one.day)}</a></th><td class="number">${pounds(one.sum)}</td><td>${businesses(one.count)}${one.waits ? ', more wait' : ''}</td></tr>`)}
    </tbody></table></div>`}`)

export const nothingPage = (person: string, text: string) => frame('Nothing is here', person, html`
  <h1 class="quiet">Nothing is here</h1>
  <p class="text">${text} <a href="/">Go to today.</a></p>`)

export const nobodyPage = () => frame('Nobody is signed in', undefined, html`
  <h1 class="quiet">Nobody is signed in</h1>
  <p class="text">This page is for the team Settlement. Open it at the address that the portal shows for payouts. It asks you to sign in.</p>`)

function stateOf(file: SeenFile): string {
  if (file.refusedAt) return `The bank refused it ${clockOn(file.day, file.refusedAt)}.`
  return file.takenAt ? `The bank took it ${clockOn(file.day, file.takenAt)}.` : 'The bank does not have it yet.'
}

/** chloe-dubois as "Chloe Dubois". */
const fullName = (person: string) => person.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(' ')

const frame = (title: string, person: string | undefined, content: unknown): string => html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Payouts</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header><a href="/">Payouts</a>${person && html`<p>Signed in as ${fullName(person)}</p>`}</header>
<main>${content}</main>
<footer>All times are London time. The company, the businesses and the bank are invented.</footer>
</body>
</html>`.text
