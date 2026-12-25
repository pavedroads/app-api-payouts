/** 320410 pence as "£3,204.10". Money is always a whole number of pence, so this is only for a person to read. */
export const pounds = (pence: number) => `£${Math.trunc(pence / 100).toLocaleString('en-GB')}.${String(pence % 100).padStart(2, '0')}`
