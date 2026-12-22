/** In the order the language switcher lists them (ADR 0039). All are left to right. */
export const LOCALES = ['en', 'ru', 'uk', 'be', 'zh', 'es', 'pl'] as const

export type Locale = (typeof LOCALES)[number]

/** "EN", "ZH". */
function localeCode(locale: Locale): string {
  return locale.toUpperCase()
}

/** In itself: a person finds their own language whatever the app shows now. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', ru: 'Русский', uk: 'Українська', be: 'Беларуская', zh: '中文', es: 'Español', pl: 'Polski' }

export const LOCALE_OPTIONS = LOCALES.map((code) => ({ value: code, label: LOCALE_NAMES[code], shortLabel: localeCode(code), lang: code }))
