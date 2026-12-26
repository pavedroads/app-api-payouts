// The drawings of the README, held against what is in this repository. The shared check looks more closely: at each arrow, and whether a picture was made from its drawing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

type Component = { openTo?: string[] | Record<string, string[]>, calls?: string[] }
const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const app = parse(read('app.yaml')) as { components: Record<string, Component>, resources?: Record<string, unknown> }
/** Every word that somebody can read in a drawing. The names of its boxes are among them. */
const words = (name: string) => [...read(`docs/drawings/${name}.drawio`).matchAll(/ (?:value|label)="([^"]*)"/g)].flatMap(([, text]) => text!.replace(/&lt;.*?&gt;/g, ' ').split(/\s+/))
/** The picture stands in the README below this line, with words for everybody who can't see it. */
const shows = (name: string, below: string) => assert.match(read('README.md').split(below)[1]!.split('\n## ')[0]!, new RegExp(`!\\[[^\\]]{40,}\\]\\(docs/drawings/${name}\\.png\\)`))

test('The whole app is in the drawing', () => {
  const neighbours = Object.values(app.components).flatMap(({ openTo = [], calls = [] }) => [...(Array.isArray(openTo) ? openTo : Object.keys(openTo)), ...calls])
  // public, agents, team/settlement and partner/bank stand in the drawing in other words. The shared check knows them.
  const apps = neighbours.filter(name => !/^(public|agents)$|\//.test(name)), names = [...Object.keys(app.components), ...Object.keys(app.resources ?? {}), ...apps]
  assert.deepEqual(names.filter(name => !words('payouts').includes(name)), [], 'docs/drawings/payouts.drawio does not name them')
  shows('payouts', '# payouts\n')
})

test('Ravi reads why the same file went twice', () => {
  shows('nobody-paid-twice', '\n## Why nobody is paid twice\n')
  const steps = read('README.md').split('\n## What it does\n')[1]!.split('\n## ')[0]!.match(/^\d\. /gm)!, drawing = read('docs/drawings/nobody-paid-twice.drawio')
  assert.equal(steps.length, 5)
  for (const step of steps) assert.ok(drawing.includes(`value="${step[0]}"`), `step ${step} is not in the drawing`)
})
