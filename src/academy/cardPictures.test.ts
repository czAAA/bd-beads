import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { articlesIn } from './articles'
import { pictureFile } from './articlePage'
import { cardPicture } from './cardPictures'

describe('the pictures on the Academy’s cards', () => {
  it('gives every article its own, none like another’s', () => {
    const pictures = articlesIn('en').map((shown) => JSON.stringify(cardPicture(shown)))
    expect(pictures).not.toContain(undefined)
    expect(new Set(pictures).size).toBe(pictures.length)
  })

  it('has each piece of the app in both themes', () => {
    const files = articlesIn('en').flatMap((shown) => {
      const picture = cardPicture(shown)
      return picture && 'file' in picture ? (['light', 'dark'] as const).map((theme) => pictureFile(picture.file, theme)) : []
    })
    expect(files.filter((file) => !existsSync(fileURLToPath(new URL(`../../public/academy/pictures/${file}`, import.meta.url))))).toEqual([])
  })
})
