import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { filesUnder, withoutComments } from '../testUtils/styleSources'

const repo = resolve(__dirname, '../..')
const system = resolve(repo, 'docs/design/system')
const cards = resolve(system, 'components')

const CARD_WORDS = 400
const SCREEN = { words: 1500, why: 'a whole screen' }

/** A card that needs more than CARD_WORDS, with the reason, one per line under its group. A group's comment line stays when the
 * group is empty: it keeps two tickets' edits apart. */
const LIMITS: Record<string, { words: number; why: string }> = {
  // Canvas and Frame
  BeadBoard: { words: 1900, why: 'the whole drawing look of the Canvas, and the marks of the current row' },
  CanvasBackground: { words: 650, why: 'the backgrounds, their picker and what every layer does with them' },
  CanvasStrip: { words: 1200, why: 'one strip on five pages, and the order it gives up room in' },
  Frame: { words: 1100, why: 'the Frame, its margin and the Custom frames' },
  MarginSheet: { words: 3700, why: 'the whole tool surface of a Frame, with its zoom, expanded and phone forms' },
  ProgressBar: { words: 600, why: 'two forms of the bar, and the track Row progress shares' },
  Rulers: { words: 1050, why: 'numbers for every Technique, turn and Custom frame' },
  // Tools and color
  BeadColors: { words: 700, why: 'a search, two filters and two layouts, in three places' },
  BeadsNeeded: { words: 450, why: 'three places, and what a Kaleidocycle and a Star count' },
  BeadsTable: { words: 500, why: 'one table for five places' },
  ContextBar: { words: 2250, why: 'two bars, the Area sheet under them and the rules of the Mirror' },
  PaletteSwatches: { words: 1300, why: 'the swatches, adding a color, and a mode to edit them' },
  RadialToolbox: { words: 1400, why: 'a tool surface with its opening, its hold and its edges' },
  ReplaceColor: { words: 1150, why: 'five places it opens from, and what the Canvas shows meanwhile' },
  ToolPill: { words: 1350, why: 'the whole tool surface, its popover and its four places' },
  // Convert image
  ConvertImage: { words: 3800, why: 'a page of six steps, with its stage, Compare, the grid and its loupe' },
  FoundColorRow: { words: 650, why: 'rows that join, and how their picker differs from the Tool pill\'s' },
  QualitySlider: { words: 550, why: 'the slider, and the File size estimate that follows it' },
  ReferenceImage: { words: 1850, why: 'the picture, its bar, its crop, Convert to beads and three places it is set up from' },
  StepFooter: { words: 550, why: 'four states of a step, and what gives way without room' },
  // Projects and shell
  ConfirmDialogs: { words: 950, why: 'a rule for each of about twenty questions' },
  FeedbackSheet: { words: 500, why: 'three forms in one sheet' },
  MenuPanel: { words: 1550, why: 'the Menu and the shell and parts of every panel' },
  Message: { words: 850, why: 'notices, toasts and Update ready' },
  ProjectPanel: { words: 850, why: 'the head and every section of the panel' },
  ProjectsLibrary: SCREEN,
  SaveReminder: { words: 800, why: 'when it counts, shows, speaks and saves' },
  Shelf: { words: 650, why: 'two tags, the Shelf and its import' },
  ShortcutsHelp: { words: 450, why: 'a layout with a reason for each of its rules' },
  SignIn: { words: 600, why: 'the panel, the Google button and the policy page' },
  StarterGallery: { words: 1000, why: 'three levels and the rules of the designs' },
  // Print and export
  ExportPanel: { words: 1100, why: 'four doors, five switches, and what it offers with no Frame' },
  PrintBlackAndWhite: { words: 600, why: 'how a color gets its tone, and what was measured' },
  PrintChartPage: { words: 950, why: 'the plan of the parts, and every mark of a chart' },
  PrintCover: { words: 650, why: 'the page, the piece, and the QR code with its limits' },
  PrintPage1: { words: 650, why: 'the chart or the overview, and the Beads needed table' },
  PrintWordChart: { words: 1100, why: 'how the rows of every Technique and Custom frame are written' },
  // Homepage and Academy
  Academy: { words: 2050, why: 'the index, an Article and all it can hold, and the bead colors' },
  HandDrawn: { words: 2450, why: 'the pen, and what each kind of Drawing shows and leaves out' },
  Homepage: { words: 4100, why: 'four sections and a tour of 14 rows, on every size, and the way into the editor' },
  // Controls, states and rules
}

/** Cards not rewritten yet: they skip the history and word checks only. The ticket over a group rewrites its cards and takes their
 * lines out, never its comment line. The last one, 1539, deletes the list. */
const NOT_REWRITTEN = [
  // 1533
  // 1534

  // 1535
  // 1536

  // 1537
  // 1538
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
/** A look approved before it is built names the open ticket that builds it (DESIGN.md §6). The rest of its line is checked. */
const APPROVED = /\bapproved\b[^.;\n]*\bnot yet in the app\b[^.;\n]*\btickets? \d{3,4}\b/gi

/** Written as CSS (`--name: …`), in a style object (`'--name': …`) or by `setProperty('--name', …)`. A `var(--name, …)` only
 * reads it. */
const declaredIn = (source: string): string[] => [...source.matchAll(/(?<![\w-]|var\(\s*)(--[a-z][\w-]*)['"`\]]*\s*[:,]/g)].map(([, name]) => name)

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
    .replace(APPROVED, '')
    .split('\n')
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
    const declared = new Set(declaredIn(".a { --menu-width: 2px; }\nstyle.setProperty('--turn', x)\nconst s = { '--at-x': 1 }\nvar(--read, 4px)"))
    expect([...declared]).toEqual(['--menu-width', '--turn', '--at-x'])
    expect(missingProperties('`--menu-width`, `--at-*`, `--read`, `--menu-*`, a--b, `--gone-*`', declared)).toEqual(['--read', '--gone-*'])
  })

  it('finds a link to no file or no heading, outside code', () => {
    const text = '## Two words, here\n[a](#two-words-here) [b](#three) [c](no.md) [d](https://x.y) `[e](no-code.md)`'
    expect(deadLinks(text, resolve(repo, 'DESIGN.md'))).toEqual(['#three', 'no.md'])
  })

  it('finds a line that tells its history', () => {
    const text = 'Wider now (ticket 1204).\n**As built:** a bar.\nA row turns `accent` while it is open.\nThe open canvas (v16).'
    expect(historyIn(text)).toEqual(['ticket 1204', 'As built', 'v16'])
  })

  it('lets a look that is approved and not built name its ticket', () => {
    expect(historyIn('**Approved 2026-12-24, not yet in the app (ticket 1470):** a strip.')).toEqual([])
    expect(historyIn('Approved, not yet in the app (ticket 1470): a strip. It was a bar until ticket 1200.')).toEqual(['ticket 1200'])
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
