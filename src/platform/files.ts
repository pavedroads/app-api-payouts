// Keeps files in a resource of the type `files`. It speaks S3, where every call is signed (AWS Signature Version 4).
// The platform gives FILES_URL to each component that has `uses: [files]` in app.yaml.
import { createHash, createHmac } from 'node:crypto'
import { NoAnswer } from './calls.ts'
import { setting } from './settings.ts'
import { trace } from './traces.ts'

/** putFile('2026-12-28.json', text). The same name again replaces the file. */
export async function putFile(name: string, text: string): Promise<void> {
  const files = new URL(setting('FILES_URL')), path = `${files.pathname}/${encodeURIComponent(name)}`
  const { status } = await trace('files PUT', 'calls', async () => {
    try {
      const answer = await fetch(files.origin + path, { method: 'PUT', headers: signed(files, path, text), body: text, signal: AbortSignal.timeout(10_000) })
      await answer.body?.cancel()
      return answer
    } catch {
      throw new NoAnswer('files gave no answer.')
    }
  })
  // A new store makes the place for our files right after its start, and says 403 until then. So a no may be over in a minute.
  if (status !== 200) throw new NoAnswer(`files says ${status}.`)
}

const digest = (text: string) => createHash('sha256').update(text).digest('hex')
const seal = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text).digest()

/** Who puts what there, and when, with a seal over all of it. */
function signed({ host, username, password }: URL, path: string, text: string): Record<string, string> {
  const at = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), place = [at.slice(0, 8), 'us-east-1', 's3', 'aws4_request']
  const names = 'host;x-amz-content-sha256;x-amz-date'
  const call = ['PUT', path, '', `host:${host}`, `x-amz-content-sha256:${digest(text)}`, `x-amz-date:${at}`, '', names, digest(text)].join('\n')
  const key = place.reduce<string | Buffer>(seal, `AWS4${decodeURIComponent(password)}`)
  const signature = seal(key, ['AWS4-HMAC-SHA256', at, place.join('/'), digest(call)].join('\n')).toString('hex')
  return {
    'x-amz-date': at, 'x-amz-content-sha256': digest(text),
    authorization: `AWS4-HMAC-SHA256 Credential=${username}/${place.join('/')}, SignedHeaders=${names}, Signature=${signature}`
  }
}
