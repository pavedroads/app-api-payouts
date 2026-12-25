# payouts

Pays each business on the next workday.

It belongs to the team settlement. The company, the businesses, the bank and the money are invented. The code and the platform below it are real. Who may use it stands in [app.yaml](app.yaml), and what it promises stands in [openspec/](openspec/).

## What it does

At 02:30 in London, from Monday to Friday, bank holidays included, the job `payout-file`

1. ends what an earlier run could not end,
2. asks `ledger` what we owe each business,
3. writes down who is paid, and makes one file for the bank,
4. keeps the file in `files`, and sends it to the bank,
5. tells `ledger` about each payout, and how much lies at the bank now.

| Component | What it is for | Code |
|---|---|---|
| `payout-file` | The job above | [src/payouts/](src/payouts/), and [run.ts](src/payouts/run.ts) first |
| `api` | merchant-app shows a business what it was paid, and what we owe it now: `GET /payouts?business=biz_…` | [src/api.ts](src/api.ts) |
| `desk` | The page for Settlement: what went out today, what did not, and why | [src/desk.ts](src/desk.ts), [src/desk/](src/desk/) |

## Why nobody is paid twice

The job may be switched off at any line, and two of them may run at once. Five things together keep the money right. Read them before you change `src/payouts/`.

- **It is written down before it happens.** The file and its payouts stand in the database before the bank hears of them.
- **The name of the file is its key at the bank.** So the bank takes `2026-12-28.json` once, however often we send it.
- **Old files end first.** The ledger says that we owe a payout until it is booked there. So we ask what we owe only when the bank and the ledger know every older file.
- **The database says no.** It takes one payout for a business and a day, and one file for each number. A second run can't write its own.
- **Only a sure no frees the money.** When the bank refuses the first try, nobody was paid and the next run makes a new file. In every other case the bank may have it, and we wait until that is clear.

## Try it

You need Node 26. The last two commands also need Docker and [`pave`](https://github.com/pavedroads/platform-pave/blob/main/docs/install.md).

```sh
npm ci
npm test
pave app run
pave app run --component payout-file
```

The last one runs the job once on your laptop. Its ledger and its bank are played from [tests/stand-ins/](tests/stand-ins/), so no money moves and nothing leaves your laptop.

How to run it: [docs/run.md](docs/run.md). When it fails: [docs/when-it-fails.md](docs/when-it-fails.md). What speaks with the platform: [src/platform/](src/platform/).
