const BLANK = /\{(\w+)\}/g

/** A value for a blank: a number is written as it is (`String`), so a count that groups its thousands is passed as the
 * string `groupThousands` makes. */
type BlankValues = Readonly<Record<string, string | number>>

/** Fills every `{name}` blank of a translated string (ticket 0614), the one way strings are filled. A blank with no
 * value, or a value with no blank, throws in development and tests (the built app keeps the blank); `optional` holds
 * values a string may leave out, such as a counted word's form that spells its count out ("Added an empty row"). */
export function fillBlanks(template: string, values: BlankValues, optional: BlankValues = {}): string {
  const unused = new Set(Object.keys(values))
  const filled = template.replace(BLANK, (blank, name: string) => {
    const from = Object.hasOwn(values, name) ? values : Object.hasOwn(optional, name) ? optional : undefined
    if (!from) return mismatch(`“${template}” has a blank ${blank} with no value`, blank)
    unused.delete(name)
    return String(from[name])
  })
  for (const name of unused) mismatch(`“${template}” has no blank {${name}} for its value`, '')
  return filled
}

/** A translated string cut at its blanks and filled, so a screen can draw a value (a name, a number) heavier than the
 * words round it (ticket 1353). */
export function blankParts(template: string, values: BlankValues): { text: string; value: boolean }[] {
  // A blank or a value left over fails here as it does anywhere else.
  fillBlanks(template, values)
  return template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1]
      return name && Object.hasOwn(values, name) ? { text: String(values[name]), value: true } : { text: part, value: false }
    })
}

function mismatch(message: string, kept: string): string {
  // Optional: Playwright's specs import the domain without Vite, where `import.meta.env` is not defined.
  if (import.meta.env?.DEV) throw new Error(message)
  return kept
}
