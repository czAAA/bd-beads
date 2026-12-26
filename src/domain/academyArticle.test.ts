import { describe, expect, it } from 'vitest'
import { parseArticle } from './academyArticle'

const APP_FACTS = ['title: Draw your first row', 'lead: Pick a color and fill a row.', 'category: app', 'area: draw', 'icon: paint', 'readTime: 3', 'order: 2']

/** An article's file from its front matter's lines and its body. */
const file = (facts: string[], body = '') => `---\n${facts.join('\n')}\n---\n${body}`
const parse = (body: string) => parseArticle(file(APP_FACTS, body), 'a.md').blocks

describe('an Academy article (ticket 1392)', () => {
  it('reads its facts from the front matter: an app article by its area', () => {
    expect(parseArticle(file(APP_FACTS), 'a.md')).toEqual({
      title: 'Draw your first row',
      lead: 'Pick a color and fill a row.',
      category: { kind: 'app', area: 'draw', icon: 'paint' },
      readTime: 3,
      order: 2,
      blocks: [],
    })
  })

  it('is a draft until its front matter says status: ready', () => {
    expect(parseArticle(file(APP_FACTS), 'a.md').ready).toBeUndefined()
    expect(parseArticle(file([...APP_FACTS, 'status: draft']), 'a.md').ready).toBeUndefined()
    expect(parseArticle(file([...APP_FACTS, 'status: ready']), 'a.md').ready).toBe(true)
  })

  it('files a pattern-to-piece article by its stage and its technique, or all of them', () => {
    const facts = (technique: string) => ['title: Weave it', 'lead: Off the screen.', 'category: pattern-to-piece', 'stage: weave', `technique: ${technique}`, 'readTime: 8', 'order: 1']
    expect(parseArticle(file(facts('all')), 'a.md').category).toEqual({ kind: 'pattern-to-piece', stage: 'weave', technique: 'all' })
    expect(parseArticle(file(facts('peyote')), 'a.md').category).toMatchObject({ technique: 'peyote' })
  })

  it('requires a stage on a pattern-to-piece article, and lets an app article have one or none', () => {
    const pattern = (...extra: string[]) => ['title: T', 'lead: L', 'category: pattern-to-piece', 'technique: all', 'readTime: 1', 'order: 1', ...extra]
    expect(() => parseArticle(file(pattern()), 'a.md')).toThrow(/has no stage/)
    expect(parseArticle(file(pattern('stage: finish')), 'a.md').category).toMatchObject({ stage: 'finish' })
    expect(parseArticle(file(APP_FACTS), 'a.md').category).not.toHaveProperty('stage')
    expect(parseArticle(file([...APP_FACTS, 'stage: draw']), 'a.md').category).toMatchObject({ kind: 'app', stage: 'draw' })
    expect(() => parseArticle(file([...APP_FACTS, 'stage: 1']), 'a.md')).toThrow(/stage is one of draw, export, weave, finish/)
  })

  it.each([
    ['no front matter', 'Just text.'],
    ['no title', file(APP_FACTS.slice(1))],
    ['an unknown category', file(APP_FACTS.map((line) => line.replace('category: app', 'category: news')))],
    ['an unknown area', file(APP_FACTS.map((line) => line.replace('area: draw', 'area: shop')))],
    ['an app article with no icon', file(APP_FACTS.filter((line) => !line.startsWith('icon')))],
    ['a stage that is no name', file(['title: T', 'lead: L', 'category: pattern-to-piece', 'stage: 3', 'technique: all', 'readTime: 1', 'order: 1'])],
    ['an unknown technique', file(['title: T', 'lead: L', 'category: pattern-to-piece', 'stage: draw', 'technique: knitting', 'readTime: 1', 'order: 1'])],
    ['a read time that is no number', file(APP_FACTS.map((line) => line.replace('readTime: 3', 'readTime: soon')))],
    ['an unknown status', file([...APP_FACTS, 'status: done'])],
    ['a # heading, which is the title’s', file(APP_FACTS, '# Again')],
    ['a link to a script', file(APP_FACTS, 'See [this](javascript:alert(1)).')],
    ['a misspelt named block', file(APP_FACTS, '::pictur[Caption](a.webp)')],
  ])('refuses a file with %s, naming it', (_case, source) => {
    expect(() => parseArticle(source, 'articles/x/en.md')).toThrow(/^articles\/x\/en\.md: /)
  })

  it('reads :icon[name] as an icon run in the text, before a bold name', () => {
    expect(parseArticle(file(APP_FACTS, ':icon[paint] **Paint** draws.'), 'a.md').blocks).toEqual([
      { kind: 'paragraph', text: [{ kind: 'icon', name: 'paint' }, { kind: 'text', text: ' ' }, { kind: 'strong', text: 'Paint' }, { kind: 'text', text: ' draws.' }] },
    ])
  })

  it('reads headings, paragraphs joined across lines, lists, bold, italic and links', () => {
    const body = ['## Pick a color', '', 'One **bold** word and an *italic* one,', 'then [the editor](/app/).', '', '- first', '- second', '', '1. one', '2. two', '', '### Then'].join('\n')
    expect(parseArticle(file(APP_FACTS, body), 'a.md').blocks).toEqual([
      { kind: 'heading', level: 2, text: [{ kind: 'text', text: 'Pick a color' }] },
      {
        kind: 'paragraph',
        text: [
          { kind: 'text', text: 'One ' },
          { kind: 'strong', text: 'bold' },
          { kind: 'text', text: ' word and an ' },
          { kind: 'em', text: 'italic' },
          { kind: 'text', text: ' one, then ' },
          { kind: 'link', text: 'the editor', href: '/app/' },
          { kind: 'text', text: '.' },
        ],
      },
      { kind: 'list', ordered: false, items: [[{ kind: 'text', text: 'first' }], [{ kind: 'text', text: 'second' }]] },
      { kind: 'list', ordered: true, items: [[{ kind: 'text', text: 'one' }], [{ kind: 'text', text: 'two' }]] },
      { kind: 'heading', level: 3, text: [{ kind: 'text', text: 'Then' }] },
    ])
  })

  it('reads a picture’s circles, each with the step it belongs to, and needs no caption', () => {
    expect(parse('::picture[](menu-{theme}.webp){circle 2@1,0.5,16,18 5,6,7,8}')).toEqual([
      { kind: 'picture', caption: '', file: 'menu-{theme}.webp', marks: [{ step: 2, x: 1, y: 0.5, width: 16, height: 18 }, { x: 5, y: 6, width: 7, height: 8 }] },
    ])
    expect(() => parse('::picture[](menu.webp){circle 90,0,20,10}')).toThrow('in % of the picture')
  })

  it('goes on counting the steps after a picture between them', () => {
    expect(parse('1. One\n\n::picture[](a.webp)\n\n2. Two\n3. Three').filter((block) => block.kind === 'list')).toEqual([
      { kind: 'list', ordered: true, items: [[{ kind: 'text', text: 'One' }]] },
      { kind: 'list', ordered: true, start: 2, items: [[{ kind: 'text', text: 'Two' }], [{ kind: 'text', text: 'Three' }]] },
    ])
  })

  it('reads the named blocks: a picture with its caption, a drawing and a demo by name', () => {
    const body = ['::picture[Two-drop peyote, three rows in.](two-drop.webp)', '::drawing[needle-through-bead]', '::demo[fill-one-row]'].join('\n')
    expect(parseArticle(file(APP_FACTS, body), 'a.md').blocks).toEqual([
      { kind: 'picture', caption: 'Two-drop peyote, three rows in.', file: 'two-drop.webp' },
      { kind: 'drawing', name: 'needle-through-bead' },
      { kind: 'demo', name: 'fill-one-row' },
    ])
  })

  it('reads {still} on a demo, and refuses it on a drawing', () => {
    expect(parseArticle(file(APP_FACTS, '::demo[fill-one-row]{still}'), 'a.md').blocks).toEqual([{ kind: 'demo', name: 'fill-one-row', still: true }])
    expect(() => parseArticle(file(APP_FACTS, '::drawing[needle]{still}'), 'a.md')).toThrow('only a demo')
  })

  it('keeps markup in the text as text: nothing from the file is HTML', () => {
    const [paragraph] = parseArticle(file(APP_FACTS, '<b onclick="x">hi</b>'), 'a.md').blocks
    expect(paragraph).toEqual({ kind: 'paragraph', text: [{ kind: 'text', text: '<b onclick="x">hi</b>' }] })
  })
})
