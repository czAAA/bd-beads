import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '../domain/locale'
import { articleIn, articlesIn } from './articles'
import { DRAWINGS } from './drawings'

const SAMPLE = 'draw-a-peyote-bracelet'

describe('the Academy’s articles (ticket 1392)', () => {
  // Each line is an article a language shows in English: translating it removes its line here, a new English-only
  // article adds its own, so none is missing unnoticed.
  it('lists every article and language that falls back to English', () => {
    const fallbacks = articlesIn('en').flatMap(({ slug }) => LOCALES.filter((locale) => articleIn(slug, locale)!.fallback).map((locale) => ({ slug, locale })))
    expect(fallbacks).toEqual([])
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
    const pictures = blocks.flatMap((block) => (block.kind === 'picture' ? [block.file] : []))
    expect(drawings.filter((name) => !(name in DRAWINGS))).toEqual([])
    expect(pictures.filter((file) => !existsSync(fileURLToPath(new URL(`../../public/academy/pictures/${file}`, import.meta.url))))).toEqual([])
  })
})
