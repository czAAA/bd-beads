import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { LOCALES } from '../domain/locale'
import { articleIn, articlesIn } from './articles'
import { DRAWINGS } from './drawings'

const FIRST = 'your-first-project'

describe('the Academy’s articles (ticket 1392)', () => {
  // Each line is an article a language shows in English: translating it removes its line here, a new English-only
  // article adds its own, so none is missing unnoticed.
  it('lists every article and language that falls back to English', () => {
    const fallbacks = articlesIn('en').flatMap(({ slug }) => LOCALES.filter((locale) => articleIn(slug, locale)!.fallback).map((locale) => ({ slug, locale })))
    expect(fallbacks).toEqual([])
  })

  it('shows a language its own file, and the English one with the fallback marked where it has none', () => {
    expect(articleIn(FIRST, 'en')).toMatchObject({ slug: FIRST, fallback: false, article: { title: 'Your first Project' } })
    expect(articleIn(FIRST, 'ru')).toMatchObject({ slug: FIRST, fallback: false, article: { title: 'Ваш первый проект' } })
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
