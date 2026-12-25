// The job `payout-file`: pays each business what we owe it, once for each workday.
import { payoutDay } from './payouts/day.ts'
import { payOut } from './payouts/run.ts'
import { run } from './platform/job.ts'

export const start = () => run(() => payOut(payoutDay()))
