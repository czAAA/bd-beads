import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Russian, Ukrainian and Belarusian write a no-break space before % (writing.md, Numbers, units and dates).
const LANGUAGES = ['ru', 'uk', 'be'] as const

const src = new URL('../', import.meta.url)
const filesIn = (folder: string) => readdirSync(new URL(folder, src), { recursive: true, encoding: 'utf8' }).map((path) => `${folder}${path}`)

describe('the space before %', () => {
  it.each(LANGUAGES)('is a no-break one in every string, Article and Release note in %s', (language) => {
    const files = [...filesIn(`i18n/${language}/`), ...filesIn('academy/articles/').filter((path) => path.endsWith(`/${language}.md`))]
    const notes = filesIn('data/releaseNotes/').filter((path) => path.endsWith('.json'))
    const texts = [
      ...files.map((path) => ({ path, text: readFileSync(new URL(path, src), 'utf8') })),
      ...notes.map((path) => ({ path, text: (JSON.parse(readFileSync(new URL(path, src), 'utf8')) as { line: Record<string, string> }).line[language] ?? '' })),
    ]
    const percents = texts.flatMap(({ path, text }) => [...text.matchAll(/.{0,20}%/g)].map(([found]) => `${path}: ${found}`))
    expect(percents).not.toEqual([])
    expect(percents.filter((text) => !text.endsWith('\u00a0%'))).toEqual([])
  })
})
