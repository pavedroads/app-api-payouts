// Who sits in front of a page that is open to one team. The door of the platform asks for the company sign-in before we see a call.
// Then it writes the name into this header, and takes away what somebody else wrote there.
import type { IncomingHttpHeaders } from 'node:http'

/** The name from the team file, such as chloe-dubois. Nobody: the call did not come through that door. */
export function personOf(headers: IncomingHttpHeaders): string | undefined {
  const name = headers['x-pavedroads-person']
  return typeof name === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) ? name : undefined
}
