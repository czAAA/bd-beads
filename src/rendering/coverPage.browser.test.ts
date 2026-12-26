import { frameIdIn } from '../testUtils/frameId'
import jsQR from 'jsqr'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fixtureProject } from '../../e2e/support/projects'
import { toHex } from '../domain/color'
import { be } from '../i18n/be'
import { en } from '../i18n/en'
import { es } from '../i18n/es'
import { pl } from '../i18n/pl'
import { ru } from '../i18n/ru'
import { uk } from '../i18n/uk'
import { zh } from '../i18n/zh'
import { drawCoverPage } from './coverPage'
import { COVER_URL, coverFooterBox } from './coverFooter'
import { coverPageLayout } from './coverPageLayout'
import { mm } from './printPlan'
import { pageOneLayout } from './pageOneLayout'
import { font, loadPrintFonts, MONO, SANS } from './printPages'
import { PRINT_COLORS } from './printColors'
import { A4_PORTRAIT } from './printPlan'
import { printText } from './printText'
import { exportProjectPdf, exportProjectPng } from './projectExport'

// The Cover page drawn for real (ticket 1096; PrintCover card): the piece in color on the board, the title block, the
// tech line and the footer, as the PDF's first page.

const wordsOf = (project: ReturnType<typeof fixtureProject>, cover = true) => ({ ...printText(project, en, 'en', new Date(), { cover }, frameIdIn(project)), name: 'Peacock cuff', maker: 'Ada Lind' })

const pixel = (canvas: HTMLCanvasElement, x: number, y: number) => {
  const [r, g, b] = canvas.getContext('2d')!.getImageData(Math.round(x), Math.round(y), 1, 1).data
  return toHex({ r: r!, g: g!, b: b! })
}

/** The board's top: the first row down the middle of the page in the board's color. */
const boardTopOf = (canvas: HTMLCanvasElement) => {
  let y = 0
  while (y < canvas.height && pixel(canvas, canvas.width / 2, y) !== PRINT_COLORS.board) y += 1
  return y
}

/** What a drawing writes, in order. */
async function written(draw: () => unknown): Promise<string[]> {
  const fillText = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText')
  await draw()
  const values = fillText.mock.calls.map(([value]) => value)
  fillText.mockRestore()
  return values
}

const pageNumbers = (values: string[]) => values.filter((value) => /^\d+ \/ \d+$/.test(value))

/** The pages the PDF says it has. */
async function pdfPages(blob: Blob): Promise<number> {
  return Number(/\/Count (\d+)/.exec(await blob.text())?.[1])
}

describe('the Cover page', () => {
  beforeAll(loadPrintFonts)

  it('shows the piece in color on the board, an empty position as bare board', () => {
    // A column empty inside the piece, which trimming keeps (ticket 1128): nothing above it casts a shadow there.
    const project = fixtureProject({ technique: 'loom', columns: 6, rows: 6, override: Array.from({ length: 6 }, (_, row) => ({ row, column: 2, color: null })) })
    const { canvas } = drawCoverPage(project, wordsOf(project), A4_PORTRAIT, 1, 2)
    const { board, piece } = coverPageLayout(project, frameIdIn(project), A4_PORTRAIT, boardTopOf(canvas))
    const bead = piece.width / 6

    expect(pixel(canvas, board.x + board.width / 2, board.y + 4)).toBe(PRINT_COLORS.board)
    expect(pixel(canvas, piece.x + bead * 2.5, piece.y + bead * 3.5)).toBe(PRINT_COLORS.board)
    expect(pixel(canvas, piece.x + bead * 3.5, piece.y + bead * 3.5)).not.toBe(PRINT_COLORS.board)
  })

  it('writes the technique word, the title, the maker, the Total, the tech line and the page number, and no Swatch letter', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })
    const words = wordsOf(project)
    const values = await written(() => drawCoverPage(project, words, A4_PORTRAIT, 1, 2))

    expect(values).toEqual(expect.arrayContaining([words.techniqueWord, 'Peacock cuff', 'by Ada Lind', words.metaLine, '1 / 2']))
    expect(values.find((value) => value.startsWith(words.colorsCount))).toContain(words.totalBeads)
    expect(values.filter((value) => /^[A-Z]{1,2}$/.test(value))).toEqual([])
  })

  it('sets the title block and the tech line over the board, as page 1 sets its heading over the chart', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })
    const words = wordsOf(project)
    const fillText = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText')
    const { canvas } = drawCoverPage(project, words, A4_PORTRAIT, 1, 2)
    const calls = [...fillText.mock.calls]
    fillText.mockRestore()
    const at = (value: string) => calls.find(([written]) => written === value)?.[2] ?? Number.NaN
    const top = boardTopOf(canvas)

    expect(at('Peacock cuff')).toBeLessThan(at(words.metaLine))
    expect(at(words.metaLine)).toBeLessThan(top)
    expect(top).toBeLessThan(at('1 / 2'))
  })

  it('sets the technique word under the board, above the footer', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })
    const words = wordsOf(project)
    const fillText = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText')
    const { canvas } = drawCoverPage(project, words, A4_PORTRAIT, 1, 2)
    const calls = [...fillText.mock.calls]
    fillText.mockRestore()
    const at = (value: string) => calls.find(([written]) => written === value)?.[2] ?? Number.NaN

    expect(at(words.techniqueWord)).toBeGreaterThan(boardTopOf(canvas))
    expect(at(words.techniqueWord)).toBeLessThan(at('1 / 2'))
  })

  it('runs a long title to two lines, then an ellipsis', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })
    const name = 'A very long name for a cuff that a maker typed to say every last thing about it'
    const values = await written(() => drawCoverPage(project, { ...wordsOf(project), name }, A4_PORTRAIT, 1, 2))
    const title = values.filter((value) => value.length > 3 && name.includes(value.replace('…', '').trimEnd()))

    expect(title).toHaveLength(2)
    expect(title[1]).toMatch(/…$/)
  })

  it('leaves out the title and the "by" line when there is neither', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })
    const words = { ...wordsOf(project), name: '  ', maker: '' }
    const values = await written(() => drawCoverPage(project, words, A4_PORTRAIT, 1, 1))

    expect(values[0]).toMatch(new RegExp(`^${words.colorsCount}`))
    expect(values.some((value) => value.trim() === '' || value.startsWith('by '))).toBe(false)
  })
})

describe("the Cover page's footer (ticket 1233; PrintCover card, The address)", () => {
  beforeAll(loadPrintFonts)
  const project = fixtureProject({ technique: 'loom', columns: 20, rows: 10 })

  it('says where it was made, with the tag, the date and the page number', async () => {
    const words = wordsOf(project)
    const values = await written(() => drawCoverPage(project, words, A4_PORTRAIT, 1, 2))

    expect(values).toEqual(expect.arrayContaining(['Made with ', 'openbeads.com', words.labels.coverTag, words.exportedAt, '1 / 2']))
  })

  it('has a QR code that reads https://openbeads.com, logo and all, at each Export quality, also in Black and white', () => {
    const { qr } = coverFooterBox(A4_PORTRAIT)
    const quiet = mm(2.5)
    // 150, 300 and 450 dpi.
    for (const scale of [1, 2, 3]) {
      for (const words of [wordsOf(project), { ...wordsOf(project), blackAndWhite: true }]) {
        const { canvas } = drawCoverPage(project, words, A4_PORTRAIT, 1, 2, scale)
        const side = Math.round((qr.size + quiet * 2) * scale)
        const { data, width, height } = canvas.getContext('2d')!.getImageData(Math.round((qr.x - quiet) * scale), Math.round((qr.y - quiet) * scale), side, side)
        expect(jsQR(data, width, height)?.data, `${scale * 150} dpi, black and white ${'blackAndWhite' in words}`).toBe(COVER_URL)
      }
    }
  })

  it('keeps the three lines clear of the page number and the code in every language', async () => {
    const box = coverFooterBox(A4_PORTRAIT)
    for (const messages of [en, be, es, pl, ru, uk, zh]) {
      const words = { ...wordsOf(project), labels: printText(project, messages, 'en', new Date(), { cover: true }, frameIdIn(project)).labels, exportedAt: 'Nov 24, 2026 · 14:35' }
      const fillText = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText')
      const { canvas, links } = drawCoverPage(project, words, A4_PORTRAIT, 12, 12)
      const calls = [...fillText.mock.calls]
      fillText.mockRestore()
      const context = canvas.getContext('2d')!
      const endOf = (value: string, style: string) => {
        context.font = style
        return (calls.find(([written]) => written === value)?.[1] as number) + context.measureText(value).width
      }
      context.font = font('400', 7, MONO)
      const numberStart = (calls.find(([value]) => value === '12 / 12')?.[1] as number) - context.measureText('12 / 12').width

      expect(endOf(words.exportedAt, font('400', 7, MONO))).toBeLessThan(numberStart)
      expect(endOf(words.labels.coverTag, font('400', 7.5, SANS))).toBeLessThan(box.qr.x)
      expect(links[0]!.x + links[0]!.width).toBeLessThan(box.qr.x)
    }
  })

  it('links the address and the code in the PDF, with the code as drawing', () => {
    const page = drawCoverPage(project, wordsOf(project), A4_PORTRAIT, 1, 2, 1, true)

    expect(page.links.map((link) => link.uri)).toEqual([COVER_URL, COVER_URL])
    expect(page.drawing).toContain(' c h f')
    // The logo is stroked as drawing too, and the links lie over the address and the whole code.
    expect(page.drawing).toContain('1 J 1 j')
    const { qr, brandBaseline, textX } = coverFooterBox(A4_PORTRAIT)
    expect(page.links[1]).toMatchObject({ x: qr.x, y: qr.y, width: qr.size, height: qr.size })
    expect(page.links[0]!.x).toBeGreaterThan(textX)
    expect(page.links[0]!.y).toBeLessThan(brandBaseline)
    expect(drawCoverPage(project, wordsOf(project), A4_PORTRAIT, 1, 2).drawing).toBeUndefined()
  })

  it('puts "12 / 12" beside the code and the long date drawn, and closes inside its margins at its worst', () => {
    const words = { ...wordsOf(project), exportedAt: '24 Nov 2026, 14:35', name: 'A very long name for a cuff that a maker typed to say every last thing about it' }
    const fillText = vi.spyOn(CanvasRenderingContext2D.prototype, 'fillText')
    drawCoverPage(project, words, A4_PORTRAIT, 12, 12)
    const calls = [...fillText.mock.calls]
    fillText.mockRestore()
    const box = coverFooterBox(A4_PORTRAIT)

    // The number sits left of the code, on the date's line.
    // The date's line ends before the page number starts.
    const date = calls.find(([value]) => value === words.exportedAt)!
    const probe = document.createElement('canvas').getContext('2d')!
    probe.font = '7px "DM Mono", monospace'
    expect((date[1] as number) + probe.measureText(words.exportedAt).width * (150 / 72)).toBeLessThan((calls.find(([value]) => value === '12 / 12')![1] as number) - mm(20))
    expect(calls.find(([value]) => value === '12 / 12')?.[1]).toBeLessThan(box.qr.x)
    // The technique word's baseline plus its descent stays above the footer's highest point.
    expect((calls.find(([value]) => value === words.techniqueWord)?.[2] as number) + mm(1.5)).toBeLessThan(box.top)
  })

  it('is on the Cover page only, and the PDF links it', async () => {
    const words = wordsOf(project)
    let pdf = ''
    const values = await written(async () => (pdf = await (await exportProjectPdf(project, words, 150)).text()))

    expect(values.filter((value) => value === 'openbeads.com')).toHaveLength(1)
    expect(pdf.match(/\/URI \(https:\/\/openbeads\.com\)/g)).toHaveLength(2)
    expect((await written(() => exportProjectPdf(project, wordsOf(project, false), 150))).filter((value) => value === 'openbeads.com')).toHaveLength(0)
  }, 60_000)

  it("is on Picture's file, which has no links", async () => {
    const values = await written(() => exportProjectPng(project, wordsOf(project), 150))

    expect(values).toEqual(expect.arrayContaining(['openbeads.com', '1 / 1']))
  })
})

describe('the PDF with the Cover page (ticket 1096)', () => {
  it('opens on the cover, and counts it on every page after, the list pages too', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 100, rows: 100 })
    const words = { ...wordsOf(project), colors: Array.from({ length: 90 }, (_, index) => ({ hex: '#336699', name: `Color ${index}`, beads: '10' })) }
    const lists = pageOneLayout(project, words).lists.length
    let pages = 0
    const values = await written(async () => (pages = await pdfPages(await exportProjectPdf(project, words, 150))))
    const count = 2 + lists

    expect(lists).toBeGreaterThan(0)
    expect(pages).toBe(count)
    expect(pageNumbers(values)).toEqual(Array.from({ length: count }, (_, index) => `${index + 1} / ${count}`))
  }, 60_000)

  it('opens on page 1 with the switch off', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 20 })

    expect(await pdfPages(await exportProjectPdf(project, wordsOf(project, false), 150))).toBe(1)
  }, 60_000)
})

describe('Picture saves the Cover page (ticket 1096; PngExport card)', () => {
  beforeAll(loadPrintFonts)

  it('is the cover, "1 / 1", whatever the Cover page switch says', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 20, rows: 20 })
    for (const cover of [true, false]) {
      const words = wordsOf(project, cover)
      const values = await written(() => exportProjectPng(project, words, 150))
      expect(values, `switch ${cover ? 'on' : 'off'}`).toEqual(await written(() => drawCoverPage(project, words, A4_PORTRAIT, 1, 1)))
      expect(pageNumbers(values)).toEqual(['1 / 1'])
    }
  })

  it('is one picture at the dpi asked, however many colors the piece has', async () => {
    const project = fixtureProject({ technique: 'loom', columns: 100, rows: 100 })
    const many = { ...wordsOf(project), colors: Array.from({ length: 90 }, (_, index) => ({ hex: '#336699', name: `Color ${index}`, beads: '10' })) }
    const picture = await createImageBitmap(await exportProjectPng(project, many, 300))

    expect(pageOneLayout(project, many).lists.length).toBeGreaterThan(0)
    expect([picture.width, picture.height]).toEqual([A4_PORTRAIT.width * 2, A4_PORTRAIT.height * 2])
  }, 60_000)
})
