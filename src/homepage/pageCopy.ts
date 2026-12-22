import type { Locale, Translations } from '../i18n/translations'
import { freeListGroups } from './freeList'
import { insideChapters } from './inside/insideCopy'
import { welcomeHeading, welcomeLine, welcomePromises } from './welcomeCopy'

// Taken from the same functions the sections draw from, so the two can't drift. The build writes the words into
// index.html for crawlers that never run the app (vite.crawler.ts); the app replaces the copy as it starts.

interface NamedLine {
  name: string
  text: string
}

/** vite.crawler.ts says the same shape for the build. */
interface CopyGroup {
  heading: string
  named?: NamedLine[]
  rows?: string[]
}

interface CopySection {
  heading: string
  line?: string
  named?: NamedLine[]
  groups?: CopyGroup[]
}

/** As a new visitor sees them. */
interface HomepageCopy {
  locale: Locale
  name: string
  title: string
  description: string
  sections: CopySection[]
  /** By what each points at: the build gives it its address. */
  links: { id: 'editor' | 'source' | 'changelog' | 'coffee'; text: string }[]
  /** The names of What's inside's rows. */
  features: string[]
}

/** Ends on the app's name. */
export function homepageTitle(t: Translations): string {
  return `${t.homepage.pageTitle} · ${t.app.title}`
}

/** Nothing the drawn page doesn't show. */
export function homepageCopy(t: Translations, locale: Locale): HomepageCopy {
  const { plans } = t.homepage
  return {
    locale,
    name: t.app.title,
    title: homepageTitle(t),
    description: t.homepage.description,
    sections: [
      { heading: welcomeHeading(t, locale), line: welcomeLine(t, locale), named: welcomePromises(t).map(({ name, text }) => ({ name, text })) },
      {
        heading: t.homepage.whatsInside,
        groups: insideChapters(t, locale).map((chapter) => ({ heading: chapter.name, named: chapter.rows.map(({ name, text }) => ({ name, text })) })),
      },
      {
        heading: plans.alone.heading,
        line: plans.free.heading,
        groups: freeListGroups(t, locale).map((group) => ({ heading: group.name, rows: group.rows })),
      },
    ],
    links: [
      { id: 'editor', text: t.homepage.openEditor },
      { id: 'source', text: t.homepage.coffee.source },
      { id: 'changelog', text: t.homepage.whatsNew.history },
      { id: 'coffee', text: t.homepage.coffee.button },
    ],
    features: insideChapters(t, locale).flatMap((chapter) => chapter.rows.map((row) => row.name)),
  }
}

