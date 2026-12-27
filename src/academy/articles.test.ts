import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '../domain/locale'
import { runsOf } from '../domain/academyArticle'
import { isIconName } from '../components/ui/icons'
import { articleLinkOf, isPrefixedAcademyLink } from './academyRoute'
import { outlineOf } from './articlePage'
import { pictureFile } from './articlePage'
import { articleHref, articleIn, articlesIn } from './articles'
import { DRAWINGS } from './drawings'

const SAMPLE = 'draw-a-peyote-bracelet'
/** Articles whose English was rewritten and whose translations still hold the text before it: translate them and take the
 * slug off. */
const AWAITING_TRANSLATION = ['beads-needed', 'keep-your-place', 'print-the-pattern']

describe('the Academy’s articles (ticket 1392)', () => {
  // Each line is an article a language shows in English: translating it removes its line here, a new English-only
  // article adds its own, so none is missing unnoticed.
  it('lists every article and language that falls back to English', () => {
    const fallbacks = articlesIn('en').flatMap(({ slug }) => LOCALES.filter((locale) => articleIn(slug, locale)!.fallback).map((locale) => ({ slug, locale })))
    expect(fallbacks).toEqual(['miyuki-beads', 'toho-beads'].flatMap((slug) => LOCALES.filter((locale) => locale !== 'en').map((locale) => ({ slug, locale }))))
  })

  it('shows a language its own file, and the English one with the fallback marked where it has none', () => {
    expect(articleIn(SAMPLE, 'en')).toMatchObject({ slug: SAMPLE, fallback: false, article: { title: 'Draw a peyote bracelet' } })
    expect(articleIn(SAMPLE, 'ru')).toMatchObject({ slug: SAMPLE, fallback: false, article: { title: 'Нарисуйте браслет мозаичным плетением' } })
    // A language without its own file shows the English one, marked: a synthetic one stands in, as every article is translated.
    expect(articleIn(SAMPLE, 'xx' as never)).toMatchObject({ slug: SAMPLE, fallback: true, article: { title: 'Draw a peyote bracelet' } })
  })

  it('knows no article at an unknown slug', () => {
    expect(articleIn('no-such-article', 'en')).toBeUndefined()
  })

  // A drawing named in an article but not drawn, or a picture not in the folder, would show blank: it fails here instead.
  it('has every drawing and picture its articles name in every language', () => {
    const blocks = LOCALES.flatMap((locale) => articlesIn(locale).flatMap(({ article }) => article.blocks))
    const drawings = blocks.flatMap((block) => (block.kind === 'drawing' ? [block.name] : []))
    const pictures = blocks.flatMap((block) => (block.kind === 'picture' ? (['light', 'dark'] as const).map((theme) => pictureFile(block.file, theme)) : []))
    expect(drawings.filter((name) => !(name in DRAWINGS))).toEqual([])
    expect(pictures.filter((file) => !existsSync(fileURLToPath(new URL(`../../public/academy/pictures/${file}`, import.meta.url))))).toEqual([])
  })

  // Ticket 1416: every language writes the same link, `/academy/<slug>/` or `/academy/<slug>/#<heading>`.
  describe('links and icons (ticket 1416)', () => {
    const runs = LOCALES.flatMap((locale) => articlesIn(locale).flatMap(({ slug, article }) => runsOf(article).map((run) => ({ where: `${slug}/${locale}`, run }))))
    const links = runs.flatMap(({ where, run }) => (run.kind === 'link' ? [{ where, href: run.href }] : []))

    it('has every Article link written without a language folder', () => {
      expect(links.filter(({ href }) => isPrefixedAcademyLink(href))).toEqual([])
    })

    it('has every Article link lead to an Article, and to a heading it has in its English version', () => {
      const broken = links.filter(({ href }) => href.startsWith('/') && !/^\/(app\/(\?open=saved-projects)?)?$/.test(href)).flatMap(({ where, href }) => {
        const link = articleLinkOf(href)
        const target = link && articleIn(link.slug, 'en')
        if (!target) return [`${where}: ${href} is no Article link`]
        return link.heading && !outlineOf(target.article).some((entry) => entry.id === link.heading) ? [`${where}: ${href} has no such heading`] : []
      })
      expect(broken).toEqual([])
    })

    it('has every translation keep its English Article’s headings in order, so a link to a heading finds it', () => {
      const shape = (slug: string, locale: (typeof LOCALES)[number]) => outlineOf(articleIn(slug, locale)!.article).map((entry) => entry.level)
      const off = articlesIn('en').flatMap(({ slug }) => LOCALES.filter((locale) => shape(slug, locale).join() !== shape(slug, 'en').join()).map((locale) => `${slug}/${locale}`))
      const slugs = new Set(off.map((where) => where.split('/')[0]!))
      // Both ways: a translated Article leaves the list.
      expect(slugs).toEqual(new Set(AWAITING_TRANSLATION))
    })

    it('leads to the Homepage and the editor in the reader’s language', () => {
      expect(articleHref('/', 'ru', '/ru/')).toBe('/ru/')
      expect(articleHref('/app/', 'ru', '/ru/')).toBe('/ru/app/')
      expect(articleHref('/app/?open=saved-projects', 'en', '/')).toBe('/app/?open=saved-projects')
    })

    it('has every :icon[name] name an icon of the app', () => {
      expect(runs.flatMap(({ where, run }) => (run.kind === 'icon' && !isIconName(run.name) ? [`${where}: ${run.name}`] : []))).toEqual([])
    })

    it('adds the reader’s language folder to a link, none for English, and finds a heading by its place in a translation', () => {
      expect(articleHref('/academy/convert-image/', 'en', '/')).toBe('/academy/convert-image/')
      expect(articleHref('/academy/convert-image/', 'ru', '/ru/')).toBe('/ru/academy/convert-image/')
      const english = outlineOf(articleIn('convert-image', 'en')!.article)
      const russian = outlineOf(articleIn('convert-image', 'ru')!.article)
      expect(articleHref(`/academy/convert-image/#${english[1]!.id}`, 'ru', '/ru/')).toBe(`/ru/academy/convert-image/#${russian[1]!.id}`)
      expect(articleHref('/academy/convert-image/#no-such', 'ru', '/ru/')).toBe('/ru/academy/convert-image/#no-such')
      expect(articleHref('https://example.com/', 'ru', '/ru/')).toBe('https://example.com/')
    })
  })
})
