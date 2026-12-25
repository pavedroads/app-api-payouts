// Each run says how it went. The desk reads it in the morning.
import { query } from '../platform/database.ts'

export const beginRun = async (day: string): Promise<number> => (await query('insert into runs (day) values ($1) returning run', [day]))[0].run
export const noteTooSmall = (run: number, count: number) => query('update runs set too_small = $2 where run = $1', [run, count])
export const endRun = (run: number, trouble?: string) => query('update runs set ended_at = now(), trouble = $2 where run = $1', [run, trouble ?? null])
