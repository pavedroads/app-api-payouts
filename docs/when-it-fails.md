# When payouts fails at 3 am

Nobody loses money while you read this. What could not go out waits, and the next run sends it. **Never pay a business by hand** while a file waits: the bank would pay it twice.

1. **Open the desk.** It says what did not go out, and why. No desk? `pave app logs payouts` has the same sentences.

   | You read | It means | Do this |
   |---|---|---|
   | `Nothing has gone out yet`, long after 02:30 | The job did not start, or it still runs | `pave app status payouts`. If it did not start, start it yourself |
   | `The bank did not answer.` | We asked for ten minutes | Start the job again once the bank is back. The same file goes out, once |
   | `The ledger did not …` | It was silent, or it said no: then its words stand on the desk. We don't know what we owe, or it has not heard of a payout yet | Call the team that has `ledger`. Then start the job again |
   | `The bank does not let us in.` | Our key has run out, or the way to the bank is closed. Its words stand on the desk. The file waits as it is | Get a new key from the bank and give it to the app: `pave secret set payouts/BANK_KEY`. Then start the job again |
   | `The bank refused ….json. Nobody in it was paid.` | The bank did not like the file, and said so at the first try. Its words stand on the desk | Mend what they say, such as an account that they don't know. Then start the job again: it makes a new file |
   | `The bank may have ….json, but does not say so.` | We sent it, and don't know whether it arrived. **Until that is clear, nobody is paid** | Ask the bank, see below |
   | `The ledger sent … balances, and we can't read number ….` | We don't pay on a guess | Call the team that has `ledger` |
   | `Another run made a file at the same moment.` | Two runs at once. This one stopped, as it should | Nothing. Look whether the other one ended well |
   | `Our store for files did not answer.` | We can't keep the file, so the bank does not get it | Start the job again later. If it stays, call Platform |
   | `The bank did not say how much lies there.` | Every payout is out. Only the figure for the ledger is missing | Start the job again later |
   | `There is no way to the bank from here` | You look at development | Nothing |
   | `Something went wrong that nobody thought of.` | A mistake in our code. The line `failed` in `pave app logs payouts` names the file and the line of the code | Go back, if there was a release: `pave release rollback payouts --reason "what you saw"` |
   | No page at all, only `Something that we need gives no answer right now` | The database is away. No money moves, and nothing is lost | `pave app status payouts` shows it. After ten minutes call Platform |
   | `We can't say what we owe a business: …` in the lines | The ledger does not answer `api`. merchant-app counts by itself then, and says that it is before our fee. The payouts go out all the same | Nothing, if it is over soon. Else call the team that has `ledger` |
   | `a call failed` in the lines, with `at` | A mistake in the desk or in what merchant-app reads. `at` names the file and the line. The payouts go out all the same | Go back, if it is new. Else it can wait until the morning |

2. **Start the job again.** It is safe at any hour, and as often as you like:

   ```sh
   pave app start payouts/payout-file --reason "what you mended"
   ```
3. **It can wait until the morning**, if you can't mend it. The businesses get their money one day later. Write down what you saw.
4. **It does something wrong with money?** Stop the job. One person is enough for that. The desk goes on, and `resume` in the place of `pause` takes it back:

   ```sh
   pave app pause payouts/payout-file --reason "what you saw"
   ```

## The bank may have a file, but does not say so

First start the job once more. It sends the same file with the same key. If the bank has it, the bank says so now, and all is well.

If it still says no, call the bank and ask: **do you have a file with the key `2026-12-28.json`?** Then write a step for the database, as the next number in `tables/`. Two people read it before it goes out.

- **They have it.** The next run tells the ledger and goes on:

  ```sql
  update files set taken_at = '2026-12-28T02:31:00Z' where name = '2026-12-28.json' and taken_at is null;
  ```
- **They don't have it, and never will.** Ask them to block that key. The next run puts the money into a new file:

  ```sql
  update payouts set refused = true where file = (select number from files where name = '2026-12-28.json' and taken_at is null);
  update files set refused_at = now(), refused_why = 'The bank told us that it never came.' where name = '2026-12-28.json' and taken_at is null;
  ```

In the morning the team reads what you wrote, and adds a line to the table above.
