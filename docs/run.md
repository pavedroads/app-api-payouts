# How to run payouts

## On your laptop

| Command | What it does |
|---|---|
| `npm ci` | Fetches the packages, exactly as they stand in `package-lock.json` |
| `npm test` | Checks the types and runs every test. It takes seconds and needs nothing else |
| `npm run build` | Puts everything the image needs into `build/` |
| `pave app run` | Starts `api` and `desk` with a small database of their own and invented payouts |
| `pave app run --component payout-file` | Runs the job once, with a ledger and a bank that are played from `tests/stand-ins/` |
| `pave app check` | The same checks as on a pull request, and a plan of what would change |

**The desk on your laptop** knows you: `pave app run` says who sits there, as our door does in the environments. It shows two invented days.

## In our environments

A merge into `main` runs in development by itself, and then in staging. For production somebody asks, and an approver says yes: `pave release promote payouts`.

| Environment | When the job runs | What the bank is |
|---|---|---|
| development | Twice for each new version | There is none. The file waits, and the run says so and ends well |
| staging | Twice for each new version | A pretend one. The second run has to change nothing |
| production | At 02:30 in London, Monday to Friday, bank holidays included | The bank |

| What you want to know | Where |
|---|---|
| Did the money go out today? | The desk, for people of Settlement: http://desk-payouts.staff.production.pavedroads.localhost:7080 |
| Does it run, and which version? | `pave app status payouts` |
| What does it print? | `pave app logs payouts` |

**To start the job by hand**, at any hour:

```sh
pave app start payouts/payout-file --reason "the bank was silent at half past two"
```

It is always safe. Whoever was paid today is not paid again, and what waits goes out first. A payout counts for the day in London on which it goes out, so a run on a Saturday takes nothing away from Monday.

## How it starts and stops

The platform starts the image with the name of a component from `app.yaml`. The program makes the tables that are missing. `api` and `desk` answer `/health` and print `ready`. The job works, and then it ends: well, or badly when something could not go out.

When the bank or the ledger does not answer, the job asks again for about ten minutes. Then it ends badly, and the next run goes on from there.

Settings and secrets stand in `app.yaml`. The program reads them with `setting('NAME')`. `BANK_KEY` is our key at the bank.
