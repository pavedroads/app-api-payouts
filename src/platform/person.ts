// Who sits in front of a page that is open to one team. The door of the platform asks for the company sign-in before we see a call.
// Then it writes the name into a header, and takes away what somebody else wrote there. callers.ts reads it, and only where app.yaml lets people in.
import type { Who } from './callers.ts'

/** The name from the team file, such as chloe-dubois. Nobody: the call did not come through that door. */
export const personOf = ({ person }: Who): string | undefined => person && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(person) ? person : undefined
