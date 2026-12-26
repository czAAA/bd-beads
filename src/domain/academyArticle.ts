import { isTechnique, type Technique } from './weave'

// This module is the one reader of an Article's file, for the Academy's page and for the build's pre-rendered pages.

/** The names are also the words in the address. */
export type Stage = 'draw' | 'export' | 'weave' | 'finish'
export const STAGES: readonly Stage[] = ['draw', 'export', 'weave', 'finish']
/** In the order the index shows them. */
export const APP_AREAS = ['start', 'draw', 'colors', 'frames', 'keep'] as const
export type AppArea = (typeof APP_AREAS)[number]

/** `icon` is the icon of the feature it explains, by its Icons v2 name. */
type ArticleCategory = { kind: 'pattern-to-piece'; stage: Stage; technique: Technique | 'all' } | { kind: 'app'; area: AppArea; icon: string; stage?: Stage }

interface ArticleFacts {
  title: string
  lead: string
  category: ArticleCategory
  /** Minutes. */
  readTime: number
  order: number
  /** The owner finished editing it (`status: ready`); a draft without. Only the English file says it. */
  ready?: true
}

export type ArticleText =
  | { kind: 'text' | 'strong' | 'em'; text: string }
  | { kind: 'link'; text: string; href: string }
  /** `:icon[name]`. Whether `name` is an icon is checked where the Articles are read. */
  | { kind: 'icon'; name: string }

/** Where to look on a picture, in % of its width and height; `step` is the number of the step it belongs to. */
export interface PictureMark {
  step?: number
  x: number
  y: number
  width: number
  height: number
}

type ArticleBlock =
  | { kind: 'heading'; level: 2 | 3; text: ArticleText[] }
  | { kind: 'paragraph'; text: ArticleText[] }
  /** `start`, where a numbered list goes on after a picture between its steps. */
  | { kind: 'list'; ordered: boolean; start?: number; items: ArticleText[][] }
  | { kind: 'picture'; file: string; caption: string; marks?: PictureMark[] }
  | { kind: 'drawing'; name: string }
  | { kind: 'demo'; name: string; still?: true }

export interface Article extends ArticleFacts {
  blocks: ArticleBlock[]
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/
const HEADING = /^(#{1,6}) (.+)$/
const BULLET = /^- (.+)$/
const NUMBERED = /^\d+\. (.+)$/
/** `::picture[caption](file)`, the caption empty where the steps beside it say it all; `{theme}` in the file's name is
 * `light` or `dark`. `{circle 3@10,20,30,8}` after it draws a pen circle at x, y, width, height for step 3 (the `3@` may
 * be left out, several are divided by a space). */
const PICTURE = /^::picture\[([^\]]*)\]\(([^)\s]+)\)(?:\{circle ([^}]+)\})?$/
const MARK = /^(?:(\d+)@)?([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/
/** `::demo[name]{still}` shows only the demo's end. */
const NAMED = /^::(drawing|demo)\[([a-z0-9-]+)\](\{still\})?$/
const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)|:icon\[([a-z0-9-]+)\]/g
/** Never a script. */
const SAFE_HREF = /^(https:\/\/|\/|\.\.?\/|#)/

function inlineText(text: string, where: string): ArticleText[] {
  const runs: ArticleText[] = []
  let from = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > from) runs.push({ kind: 'text', text: text.slice(from, match.index) })
    const [, strong, em, linkText, href, icon] = match
    if (icon !== undefined) runs.push({ kind: 'icon', name: icon })
    else if (strong !== undefined) runs.push({ kind: 'strong', text: strong })
    else if (em !== undefined) runs.push({ kind: 'em', text: em })
    else {
      if (!SAFE_HREF.test(href!)) throw new Error(`${where}: a link may go only to the site or an https address, not ${href}`)
      runs.push({ kind: 'link', text: linkText!, href: href! })
    }
    from = match.index + match[0].length
  }
  if (from < text.length) runs.push({ kind: 'text', text: text.slice(from) })
  return runs
}

/** @internal Used by the tests only. */
export function runsOf(article: Article): ArticleText[] {
  return article.blocks.flatMap((block) => (block.kind === 'list' ? block.items.flat() : block.kind === 'heading' || block.kind === 'paragraph' ? block.text : []))
}

function frontMatter(lines: string, where: string): Map<string, string> {
  const facts = new Map<string, string>()
  for (const line of lines.split('\n')) {
    const match = /^([a-zA-Z]+): *(.*)$/.exec(line)
    if (!match) throw new Error(`${where}: the front matter's line "${line}" is not "key: value"`)
    facts.set(match[1]!, match[2]!.trim())
  }
  return facts
}

function articleFacts(facts: Map<string, string>, where: string): ArticleFacts {
  const text = (key: string) => {
    const value = facts.get(key)
    if (!value) throw new Error(`${where}: the front matter has no ${key}`)
    return value
  }
  const whole = (key: string, min: number, max = Infinity) => {
    const value = Number(text(key))
    if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${where}: ${key} is a whole number from ${min}${max < Infinity ? ` to ${max}` : ''}`)
    return value
  }
  const parseStage = (value: string | undefined): Stage | undefined => {
    const stage = STAGES.find((name) => name === value)
    if (value !== undefined && !stage) throw new Error(`${where}: stage is one of ${STAGES.join(', ')}, not ${value}`)
    return stage
  }
  const kind = text('category')
  let category: ArticleCategory
  if (kind === 'app') {
    const area = APP_AREAS.find((name) => name === facts.get('area'))
    if (!area) throw new Error(`${where}: an app article's area is one of ${APP_AREAS.join(', ')}`)
    const stage = parseStage(facts.get('stage'))
    category = { kind, area, icon: text('icon'), ...(stage && { stage }) }
  } else if (kind === 'pattern-to-piece') {
    const technique = text('technique')
    if (technique !== 'all' && !isTechnique(technique)) throw new Error(`${where}: technique is a Technique's id or all, not ${technique}`)
    category = { kind, stage: parseStage(text('stage'))!, technique }
  } else throw new Error(`${where}: category is app or pattern-to-piece, not ${kind}`)
  const status = facts.get('status') ?? 'draft'
  if (status !== 'draft' && status !== 'ready') throw new Error(`${where}: status is draft or ready, not ${status}`)
  return { title: text('title'), lead: text('lead'), category, readTime: whole('readTime', 1), order: whole('order', 0), ...(status === 'ready' && { ready: true }) }
}

function pictureMarks(text: string, where: string): PictureMark[] {
  return text.trim().split(/\s+/).map((mark) => {
    const [, step, ...place] = MARK.exec(mark) ?? []
    const [x, y, width, height] = place.map(Number)
    if (place.length < 4 || x! + width! > 100 || y! + height! > 100) throw new Error(`${where}: a circle is x,y,width,height in % of the picture, not ${mark}`)
    return { ...(step && { step: Number(step) }), x: x!, y: y!, width: width!, height: height! }
  })
}

/** The title is the front matter's, so a `#` heading is refused, as is any deeper than `###`. */
function bodyBlocks(body: string, where: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let paragraph: string[] = []
  const endParagraph = () => {
    if (paragraph.length) blocks.push({ kind: 'paragraph', text: inlineText(paragraph.join(' '), where) })
    paragraph = []
  }
  for (const raw of body.split('\n')) {
    const line = raw.trim()
    const heading = HEADING.exec(line)
    const item = BULLET.exec(line) ?? NUMBERED.exec(line)
    const picture = PICTURE.exec(line)
    const named = NAMED.exec(line)
    if (!line) {
      endParagraph()
    } else if (heading) {
      endParagraph()
      const level = heading[1]!.length
      if (level !== 2 && level !== 3) throw new Error(`${where}: a heading is ## or ###, not ${heading[1]}`)
      blocks.push({ kind: 'heading', level, text: inlineText(heading[2]!, where) })
    } else if (item) {
      endParagraph()
      const ordered = !BULLET.test(line)
      const last = blocks.at(-1)
      if (last?.kind === 'list' && last.ordered === ordered) last.items.push(inlineText(item[1]!, where))
      else {
        const start = parseInt(line, 10)
        blocks.push({ kind: 'list', ordered, ...(start > 1 && { start }), items: [inlineText(item[1]!, where)] })
      }
    } else if (picture) {
      endParagraph()
      blocks.push({ kind: 'picture', caption: picture[1]!, file: picture[2]!, ...(picture[3] && { marks: pictureMarks(picture[3], where) }) })
    } else if (named) {
      endParagraph()
      if (named[3] && named[1] !== 'demo') throw new Error(`${where}: "${line}": only a demo can be {still}`)
      blocks.push(named[1] === 'demo' ? { kind: 'demo', name: named[2]!, ...(named[3] ? { still: true as const } : {}) } : { kind: 'drawing', name: named[2]! })
    } else if (line.startsWith('::')) {
      throw new Error(`${where}: "${line}" is no named block: ::picture[caption](file), ::drawing[name] or ::demo[name]`)
    } else {
      paragraph.push(line)
    }
  }
  endParagraph()
  return blocks
}

/** `where` names the file in what a bad one throws. */
export function parseArticle(source: string, where: string): Article {
  const text = source.replace(/\r\n/g, '\n')
  const front = FRONT_MATTER.exec(text)
  if (!front) throw new Error(`${where}: an article starts with its front matter between two --- lines`)
  return { ...articleFacts(frontMatter(front[1]!, where), where), blocks: bodyBlocks(text.slice(front[0].length), where) }
}
