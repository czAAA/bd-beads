import { runnerImport } from 'vite'
import { LOCALES, type Locale } from './src/domain/locale.ts'
import { COPY_CLASS, COPY_STYLE, escapeHtml, homepageAddress, OPEN_GRAPH_LOCALES, PREVIEW_SIZE, previewFile, SITE_URL } from './vite.crawler.ts'

// The Academy's words written into the built HTML (ticket 1398): an Article's text, addresses and share tags, and the
// index's list, so a search engine or link preview reads them. The text comes from the app's own markdown module, so
// built and drawn words can't disagree; the app draws over them. The pages stay `noindex` until 1402.

/** A run of an Article's text, as `ArticleText` in src/domain/academyArticle.ts has it: the build can't read the app's
 * types (they import without extensions), so it says the shape it writes. */
type Run = { kind: 'text' | 'strong' | 'em'; text: string } | { kind: 'link'; text: string; href: string } | { kind: 'icon'; name: string }

/** One block of an Article's body. The named blocks that aren't words (a drawing, a demo, any the format gains later)
 * have nothing to write. */
type Block =
  | { kind: 'heading'; level: 2 | 3; text: Run[] }
  | { kind: 'paragraph'; text: Run[] }
  | { kind: 'list'; ordered: boolean; start?: number; items: Run[][] }
  | { kind: 'picture'; file: string; caption: string }
  | { kind: 'drawing' | 'demo' }

/** An Article as one language shows it, as `ShownArticle` in src/academy/articles.ts has it. */
export interface PrerenderArticle {
  slug: string
  fallback: boolean
  article: { title: string; lead: string; blocks: Block[] }
}

/** The Academy's words in one language: the Articles it shows and the few strings the pages write. */
export interface AcademyWords {
  locale: Locale
  articles: PrerenderArticle[]
  siteName: string
  academyTitle: string
  academyLine: string
}

/** What the build needs of the app's Articles module. */
interface ArticlesModule {
  articlesIn: (locale: Locale) => PrerenderArticle[]
}

/** The Academy's words in a language, from the app's code and that language's strings, each run by Vite as the
 * Homepage's are (`homepageCopyIn`, vite.crawler.ts). */
export async function academyWordsIn(locale: Locale, root: string, define: Record<string, unknown>): Promise<AcademyWords> {
  const options = { root, configFile: false as const, logLevel: 'silent' as const, define }
  const [{ module: articles }, { module: strings }] = await Promise.all([
    runnerImport<ArticlesModule>('/src/academy/articles.ts', options),
    runnerImport<Record<Locale, { app: { title: string }; academy: { title: string; line: string } }>>(`/src/i18n/${locale}.ts`, options),
  ])
  const t = strings[locale]
  return { locale, articles: articles.articlesIn(locale), siteName: t.app.title, academyTitle: t.academy.title, academyLine: t.academy.line }
}

/** The Academy's address under a site: the index, or the Article at `slug`, in a language's folder (none for English's
 * main address, as the Homepage has it). */
export function academyAddress(site: string, locale: Locale, slug?: string): string {
  return new URL(`${locale === 'en' ? '' : `${locale}/`}academy/${slug ? `${slug}/` : ''}`, homepageAddress(site, 'en')).href
}

/** The runs of an Article's text as HTML. */
function runsHtml(runs: readonly Run[]): string {
  return runs
    .map((run) => {
      // An icon has no words to write.
      if (run.kind === 'icon') return ''
      const text = escapeHtml(run.text)
      if (run.kind === 'strong') return `<strong>${text}</strong>`
      if (run.kind === 'em') return `<em>${text}</em>`
      if (run.kind === 'link') return `<a href="${escapeHtml(run.href)}">${text}</a>`
      return text
    })
    .join('')
}

/** A block of the body as HTML; none for a block of no words, one the format gains later too. */
function blockHtml(block: Block): string {
  switch (block.kind) {
    case 'heading':
      return `<h${block.level}>${runsHtml(block.text)}</h${block.level}>`
    case 'paragraph':
      return `<p>${runsHtml(block.text)}</p>`
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul'
      return `<${tag}${block.start ? ` start="${block.start}"` : ''}>${block.items.map((item) => `<li>${runsHtml(item)}</li>`).join('')}</${tag}>`
    }
    case 'picture':
      return block.caption ? `<p>${escapeHtml(block.caption)}</p>` : ''
    default:
      return ''
  }
}

/** An Article's words as HTML: its title the page's one `h1`, its lead, then the body. */
function articleBodyHtml({ article }: PrerenderArticle): string {
  return `<div class="${COPY_CLASS}"><article><h1>${escapeHtml(article.title)}</h1><p>${escapeHtml(article.lead)}</p>${article.blocks.map(blockHtml).join('')}</article></div>`
}

/** The index's words as HTML: the Academy's title and line, then every Article with its link. */
function indexBodyHtml(words: AcademyWords, site: string): string {
  const links = words.articles
    .map(({ slug, article }) => `<li><a href="${escapeHtml(academyAddress(site, words.locale, slug))}">${escapeHtml(article.title)}</a> ${escapeHtml(article.lead)}</li>`)
    .join('')
  return `<div class="${COPY_CLASS}"><h1>${escapeHtml(words.academyTitle)}</h1><p>${escapeHtml(words.academyLine)}</p><nav><ul>${links}</ul></nav></div>`
}

/** A `<meta>` tag with these attributes, escaped. */
const meta = (attrs: Record<string, string>): string =>
  `<meta${Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join('')}>`
/** A `<link>` tag with these attributes, escaped. */
const link = (attrs: Record<string, string>): string => meta(attrs).replace('<meta', '<link')

/** The head's tags of an Academy page: description, its one address (an Article in English where the language has no
 * file of its own), the pages in each language that has its own words and `x-default`, and the link preview's. */
function headTags(args: { locale: Locale; title: string; description: string; canonical: string; alternates: { lang: string; href: string }[]; image: string; siteName: string }): string {
  const { locale, title, description, canonical, alternates, image, siteName } = args
  const property = (name: string, content: string) => meta({ property: `og:${name}`, content })
  const twitter = (name: string, content: string) => meta({ name: `twitter:${name}`, content })
  return [
    meta({ name: 'description', content: description }),
    link({ rel: 'canonical', href: canonical }),
    ...alternates.map(({ lang, href }) => link({ rel: 'alternate', hreflang: lang, href })),
    `<style>${COPY_STYLE}</style>`,
    property('type', 'article'),
    property('site_name', siteName),
    property('title', title),
    property('description', description),
    property('url', canonical),
    property('locale', OPEN_GRAPH_LOCALES[locale]),
    property('image', image),
    property('image:width', String(PREVIEW_SIZE.width)),
    property('image:height', String(PREVIEW_SIZE.height)),
    twitter('card', 'summary_large_image'),
    twitter('title', title),
    twitter('description', description),
    twitter('image', image),
  ].join('')
}

const TITLE = /<title>[\s\S]*?<\/title>/
const APP = '<div id="app"></div>'

/** `html` with its title, its head's tags and its words written in. */
function withWords(html: string, title: string, tags: string, body: string): string {
  if (!TITLE.test(html) || !html.includes(APP) || !html.includes('</head>')) throw new Error(`The Academy's page has no <title>, </head> or ${APP} to write its words into`)
  // A function as the replacement, so a `$` in the words is never read as a pattern.
  return html
    .replace(TITLE, () => `<title>${escapeHtml(title)}</title>`)
    .replace('</head>', () => `${tags}</head>`)
    .replace(APP, () => `<div id="app">${body}</div>`)
}

/** The picture a link preview shows: the language's Welcome, as the Homepage's preview has it. */
const imageOf = (site: string, locale: Locale): string => new URL(previewFile(locale), site).href

/** An Article's page in `words`' language: `template` with the Article's words and tags. A language with no file of its
 * own shows English words, and its canonical address is the English page's. `owned` are the languages with their own. */
export function articlePageHtml(template: string, words: AcademyWords, shown: PrerenderArticle, owned: readonly Locale[], site = SITE_URL): string {
  const { locale } = words
  const canonical = academyAddress(site, shown.fallback ? 'en' : locale, shown.slug)
  const alternates = [...owned.map((lang) => ({ lang: lang as string, href: academyAddress(site, lang, shown.slug) })), { lang: 'x-default', href: academyAddress(site, 'en', shown.slug) }]
  const title = `${shown.article.title} · ${words.siteName}`
  const tags = headTags({ locale: shown.fallback ? 'en' : locale, title, description: shown.article.lead, canonical, alternates, image: imageOf(site, shown.fallback ? 'en' : locale), siteName: words.siteName })
  return withWords(template, title, tags, articleBodyHtml(shown))
}

/** The index's page in `words`' language: every Article with its link. */
export function indexPageHtml(template: string, words: AcademyWords, site = SITE_URL): string {
  const alternates = [...LOCALES.map((lang) => ({ lang: lang as string, href: academyAddress(site, lang) })), { lang: 'x-default', href: academyAddress(site, 'en') }]
  const title = `${words.academyTitle} · ${words.siteName}`
  const tags = headTags({ locale: words.locale, title, description: words.academyLine, canonical: academyAddress(site, words.locale), alternates, image: imageOf(site, words.locale), siteName: words.siteName })
  return withWords(template, title, tags, indexBodyHtml(words, site))
}
