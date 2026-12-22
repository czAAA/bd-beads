import type { PluralForms } from './plural'

/** What another language's texts are, from the English ones: the same keys, and a counted word in the forms that
 * language needs. */
export type Translated<English> = English extends string
  ? string
  : English extends ((...args: never) => unknown) | undefined
    ? English
    : keyof English extends Intl.LDMLPluralRule
      ? PluralForms
      : { [Key in keyof English]: Translated<English[Key]> }
