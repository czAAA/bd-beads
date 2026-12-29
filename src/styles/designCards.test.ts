import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { withoutComments } from '../testUtils/styleSources'

const repo = resolve(__dirname, '../..')
const system = resolve(repo, 'docs/design/system')
const cards = resolve(system, 'components')

/** Words in a card (DESIGN.md §5). */
const CARD_WORDS = 400
const SCREEN = { words: 1500, why: 'a whole screen' }

/** A card that needs more than CARD_WORDS, with the reason, one per line under its group. A group's comment line stays when the
 * group is empty: it keeps two tickets' edits apart. */
const LIMITS: Record<string, { words: number; why: string }> = {
  // Canvas and Frame
  // Tools and color
  // Convert image
  ConvertImage: SCREEN,
  // Projects and shell
  ProjectsLibrary: SCREEN,
  // Print and export
  // Homepage and Academy
  Academy: SCREEN,
  Homepage: SCREEN,
  // Controls, states and rules
}

/** Cards not rewritten yet: they skip the history and word checks only. The ticket over a group rewrites its cards and takes their
 * lines out, never its comment line. The last one, 1539, deletes the list. */
const NOT_REWRITTEN = [
  // 1533
  'BeadBoard',
  'BeadHover',
  'CanvasBackground',
  'CanvasStrip',
  'Frame',
  'Handle',
  'MarginSheet',
  'ProgressBar',
  'Rulers',
  // 1534
  'BeadColors',
  'BeadsNeeded',
  'BeadsTable',
  'ColorPickers',
  'ContextBar',
  'PaletteSwatches',
  'RadialToolbox',
  'ReplaceColor',
  'ToolPill',
  'ToolSheet',
  'ToolTabs',
  // 1535
  'ConvertImage',
  'FoundColorRow',
  'QualitySlider',
  'ReferenceImage',
  'StepFooter',
  'ValueSlider',
  // 1536
  'ConfirmDialogs',
  'FeedbackSheet',
  'MenuPanel',
  'Message',
  'ProjectPanel',
  'ProjectsLibrary',
  'SaveBox',
  'SaveReminder',
  'Shelf',
  'ShortcutsHelp',
  'SignIn',
  'StarterGallery',
  // 1537
  'ExportPanel',
  'PngExport',
  'PrintBlackAndWhite',
  'PrintChartPage',
  'PrintCover',
  'PrintPage1',
  'PrintStrips',
  'PrintWide',
  'PrintWordChart',
  // 1538
  'Academy',
  'HandDrawn',
  'Homepage',
  // 1539
  'BeadPicker',
  'BetaChip',
  'Button',
  'CanvasHint',
  'Checkbox',
  'ContrastAudit',
  'EmptyCanvas',
  'EmptyPanels',
  'FilterChip',
  'FirstRunHints',
  'Glossary',
  'HighContrastTheme',
  'ImportResult',
  'InteractionStates',
  'KeyboardFocus',
  'KindLabel',
  'LayerSettings',
  'Loading',
  'LongerText',
  'Menu',
  'Modal',
  'Motion',
  'NameOnExports',
  'NewPatternForm',
  'Note',
  'NumbersAndUnits',
  'PhoneForms',
  'SaveStates',
  'ScreenReaders',
  'ScreenSizes',
  'SegmentedControl',
  'StackingOrder',
  'Stepper',
  'SwitchAndFileButton',
  'TextField',
  'ThemeToggle',
  'WritingPatterns',
]

const HISTORY = [
  /\b(?:tickets?|specs?) #?\d{3,4}\b/i,
  /\b20\d\d-\d\d-\d\d\b/,
  /\bas built\b/i,
  /\breplaced (?:by|in)\b/i,
  /\bsuperseded\b/i,
  /\bas the record\b/i,
  /\bstatic rendition\b/i,
  /\bhand-written from\b/i,
  /\bsign(?:ed)?[- ]off\b/i,
  /\bretired\b/i,
  /\bv\d{1,2}\b/,
]
/** A look approved before it is built names the open ticket that builds it (DESIGN.md §6). */
const APPROVED = /not yet in the app/i

function filesUnder(dir: string, wanted: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name)
    return entry.isDirectory() ? filesUnder(path, wanted) : wanted.test(entry.name) ? [path] : []
  })
}

/** Written as CSS (`--name: …`), in a style object (`'--name': …`) or by `setProperty('--name', …)`. */
const declaredIn = (source: string): string[] => [...source.matchAll(/(?<![\w-])(--[a-z][\w-]*)['"`\]]*\s*[:,]/g)].map(([, name]) => name)

/** `--name-*` stands for every property that starts so. */
function missingProperties(card: string, declared: Set<string>): string[] {
  const named = [...card.matchAll(/(?<![\w-])--[a-z][\w-]*\*?/g)].map(([name]) => name)
  return [...new Set(named)].filter((name) =>
    name.endsWith('*') ? ![...declared].some((known) => known.startsWith(name.slice(0, -1))) : !declared.has(name),
  )
}

const withoutFences = (text: string) => text.replace(/^```[\s\S]*?^```/gm, '')
const withoutCode = (text: string) => withoutFences(text).replace(/`[^`\n]*`/g, '')

const anchorsOf = (text: string) =>
  [...withoutFences(text).matchAll(/^#+ (.+)$/gm)].map(([, heading]) => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-'))

function deadLinks(text: string, file: string): string[] {
  return [...withoutCode(text).matchAll(/\]\(([^)\s]+)\)/g)]
    .map(([, link]) => link)
    .filter((link) => !/^(?:[a-z]+:|\/)/i.test(link))
    .filter((link) => {
      const [path, anchor] = decodeURI(link).split('#')
      const target = path ? resolve(dirname(file), path) : file
      if (!existsSync(target)) return true
      return Boolean(anchor) && target.endsWith('.md') && !anchorsOf(target === file ? text : readFileSync(target, 'utf8')).includes(anchor)
    })
}

function historyIn(text: string): string[] {
  return text
    .split('\n')
    .filter((line) => !APPROVED.test(line))
    .flatMap((line) => HISTORY.flatMap((phrase) => line.match(phrase)?.[0] ?? []))
}

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean).length

const read = (path: string) => readFileSync(path, 'utf8')
const cardPath = (name: string) => resolve(cards, name, 'README.md')
const names = readdirSync(cards).filter((name) => existsSync(cardPath(name)))
const rewritten = names.filter((name) => !NOT_REWRITTEN.includes(name))
const guidelines = [resolve(repo, 'DESIGN.md'), ...filesUnder(system, /\.md$/).filter((path) => !path.startsWith(cards))]
const every = [...guidelines, ...names.map(cardPath)]
const at = (path: string) => relative(repo, path)

describe('the checks on a card', () => {
  it('finds a property only where nothing declares it', () => {
    const declared = new Set(declaredIn(".a { --menu-width: 2px; }\nstyle.setProperty('--turn', x)\nconst s = { '--at-x': 1 }\nvar(--read)"))
    expect([...declared]).toEqual(['--menu-width', '--turn', '--at-x'])
    expect(missingProperties('`--menu-width`, `--at-*`, `--read`, `--menu-*`, a--b, `--gone-*`', declared)).toEqual(['--read', '--gone-*'])
  })

  it('finds a link to no file or no heading, outside code', () => {
    const text = '## Two words, here\n[a](#two-words-here) [b](#three) [c](no.md) [d](https://x.y) `[e](no-code.md)`'
    expect(deadLinks(text, resolve(repo, 'DESIGN.md'))).toEqual(['#three', 'no.md'])
  })

  it.each([
    'Wider now (ticket 1204).',
    'Approved 2026-11-30.',
    '**As built:** a bar.',
    'Replaced by the Tool pill.',
    'This card stays as the record.',
    'Hand-written from the app; a preview.',
    'The owner signed off the look.',
    'Retired: the Dock.',
    'The open canvas (v16).',
  ])('finds the history in "%s"', (line) => {
    expect(historyIn(line)).toHaveLength(1)
  })

  it('lets a look that is approved and not built name its ticket', () => {
    expect(historyIn('**Approved 2026-12-24, not yet in the app (ticket 1470):** a strip.')).toEqual([])
    expect(historyIn('A row turns `accent` while it is open.')).toEqual([])
  })
})

describe('the design system cards', () => {
  it('name only custom properties the app declares', () => {
    const declared = new Set(
      filesUnder(resolve(repo, 'src'), /\.(vue|css|ts)$/)
        .filter((path) => !path.endsWith('.test.ts'))
        .flatMap((path) => declaredIn(withoutComments(read(path)))),
    )
    expect(every.flatMap((path) => missingProperties(read(path), declared).map((name) => `${at(path)}: ${name}`))).toEqual([])
  })

  it('link only to what exists', () => {
    expect(every.flatMap((path) => deadLinks(read(path), path).map((link) => `${at(path)}: ${link}`))).toEqual([])
  })

  it('each have one line in the index, and every line has its card', () => {
    const index = [...read(resolve(system, 'README.md')).matchAll(/^- \[(\w+)\]\(components\/(\w+)\/README\.md\): \S/gm)]
    expect(index.filter(([, name, folder]) => name !== folder).map(([line]) => line)).toEqual([])
    expect(index.map(([, name]) => name).sort()).toEqual([...names].sort())
    expect(readdirSync(cards, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !names.includes(entry.name))).toEqual([])
  })

  it('say what the app does now, not its history', () => {
    expect(rewritten.flatMap((name) => historyIn(read(cardPath(name))).map((phrase) => `${name}: ${phrase}`))).toEqual([])
  })

  it('keep to their word limit', () => {
    const over = rewritten.flatMap((name) => {
      const words = wordsIn(read(cardPath(name)))
      const limit = LIMITS[name]?.words ?? CARD_WORDS
      return words > limit ? [`${name}: ${words} of ${limit}`] : []
    })
    expect(over, 'shorten the card, or give it a limit with its reason in LIMITS').toEqual([])
  })

  it('are all there where a list here names one', () => {
    expect([...NOT_REWRITTEN, ...Object.keys(LIMITS)].filter((name) => !names.includes(name))).toEqual([])
  })
})
