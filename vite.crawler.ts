import type { Plugin, Rollup } from 'vite'
import { runnerImport } from 'vite'
import { COFFEE_URL } from './src/data/coffeeLink.ts'
import { CHANGELOG_URL, SOURCE_URL } from './src/data/sourceLink.ts'
import { editorUrl } from './src/homepage/homepageRoute.ts'
import releases from './src/data/releases.json' with { type: 'json' }
import { LOCALES, type Locale } from './src/domain/locale.ts'

// What crawlers read (ticket 1055): each language's Homepage (`ru/`, ticket 1053) with its title, description, address
// and copy from pageCopy.ts, the editor in its folder (`ru/app/`), `robots.txt`, `sitemap.xml`, `security.txt` (ticket
// 1202). Plain built pages, no rewrite rules; the page says nothing the drawn Homepage doesn't, the app replaces the copy.

/** A run of copy under its heading, as `CopySection` in src/homepage/pageCopy.ts has it: the build can't read the
 * app's types, which import without extensions, so it says the shape it writes. */
interface CopyGroup {
  heading: string
  named?: { name: string; text: string }[]
  rows?: string[]
}

/** One section of the copy: its heading, its line, its named lines and its groups. */
interface CopySection extends CopyGroup {
  line?: string
  groups?: CopyGroup[]
}

/** The Homepage's words in one language, as `homepageCopy` gives them. */
export interface HomepageCopy {
  locale: Locale
  name: string
  title: string
  description: string
  sections: CopySection[]
  links: { id: 'editor' | 'source' | 'changelog' | 'coffee'; text: string }[]
  features: string[]
}

/** The app's one public address: the Homepage's canonical link and the sitemap name it. `SITE_URL` sets a fork's. */
export const SITE_URL = 'https://openbeads.com/'

export const ROBOTS_FILE = 'robots.txt'
export const SITEMAP_FILE = 'sitemap.xml'
/** Where RFC 9116 has a site say how to report a security problem. Wrangler uploads a `.well-known` folder too. */
export const SECURITY_FILE = '.well-known/security.txt'

/** The module the build reads the Homepage's words from, run by Vite as the app's code is. */
const COPY_MODULE = '/src/homepage/pageCopy.ts'

/** The Homepage's words in a language, from the app's code and that language's strings, each run by Vite with the
 * app's `define`s. Each is imported apart: a runner closes once its module has loaded, so the copy may fetch nothing. */
export async function homepageCopyIn(locale: Locale, root: string, define: Record<string, unknown>): Promise<HomepageCopy> {
  const options = { root, configFile: false as const, logLevel: 'silent' as const, define }
  const [{ module: copy }, { module: strings }] = await Promise.all([
    runnerImport<{ homepageCopy: (t: unknown, locale: Locale) => HomepageCopy }>(COPY_MODULE, options),
    runnerImport<Record<Locale, unknown>>(`/src/i18n/${locale}.ts`, options),
  ])
  return copy.homepageCopy(strings[locale], locale)
}

/** The class of the copy written into the page: out of sight until the app draws the same words in its place, so a
 * visitor never sees it unstyled. A crawler reads the page's text whatever its style. */
export const COPY_CLASS = 'homepage-copy'
export const COPY_STYLE = `.${COPY_CLASS}{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`

/** A Homepage the build writes: its language, and the language's folder it sits in, none for the main address. */
interface HomepageAddress {
  locale: Locale
  folder?: Locale
}

/** The Homepages the build writes: the main address in English, then each language's folder (ticket 1053). */
export const HOMEPAGES: readonly HomepageAddress[] = [{ locale: 'en' }, ...LOCALES.map((locale) => ({ locale, folder: locale }))]

/** The built page of a Homepage, or of the editor in its folder: `ru/index.html`, `ru/app/index.html`. */
export const homepageFile = (folder?: Locale): string => (folder ? `${folder}/index.html` : 'index.html')
export const editorFile = (folder?: Locale): string => (folder ? `${folder}/app/index.html` : 'app/index.html')

/** The one address of a language's Homepage: `/en/` names the main address, so a search engine counts the two as one
 * page. */
export function homepageAddress(site: string, locale: Locale): string {
  return new URL(locale === 'en' ? '' : `${locale}/`, site).href
}

/** The Homepage in each language a search engine may show instead, and the one it shows a searcher in none of them
 * (`x-default`): the main address. */
export function alternateAddresses(site: string): { lang: string; href: string }[] {
  return [...LOCALES.map((locale) => ({ lang: locale, href: homepageAddress(site, locale) })), { lang: 'x-default', href: homepageAddress(site, 'en') }]
}

/** The addresses the sitemap lists: each language's Homepage at its one address. */
export function sitemapAddresses(site: string): string[] {
  return LOCALES.map((locale) => homepageAddress(site, locale))
}

/** `text` safe inside an HTML element or a quoted attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function sectionHtml(section: CopySection, level: number): string {
  const named = (lines: CopySection['named']) =>
    lines?.length ? `<ul>${lines.map(({ name, text }) => `<li><b>${escapeHtml(name)}</b> ${escapeHtml(text)}</li>`).join('')}</ul>` : ''
  const rows = (lines: string[] | undefined) => (lines?.length ? `<ul>${lines.map((row) => `<li>${escapeHtml(row)}</li>`).join('')}</ul>` : '')
  return [
    `<section><h${level}>${escapeHtml(section.heading)}</h${level}>`,
    section.line ? `<p>${escapeHtml(section.line)}</p>` : '',
    named(section.named),
    ...(section.groups ?? []).map((group) => `<h${level + 1}>${escapeHtml(group.heading)}</h${level + 1}>${named(group.named)}${rows(group.rows)}`),
    '</section>',
  ].join('')
}

/** Where each link of the drawn Homepage goes, from the same addresses the app uses (ticket 1203): the editor in the
 * language's folder, the source, the changelog and the coffee page. */
export function linkAddress(id: HomepageCopy['links'][number]['id'], folder?: Locale): string {
  if (id === 'editor') return editorUrl(folder ? `/${folder}/` : '/')
  return { source: SOURCE_URL, changelog: CHANGELOG_URL, coffee: COFFEE_URL }[id]
}

/** The page's copy as HTML: Welcome's heading the page's one `h1`, the other sections' `h2`, their groups' `h3`, then
 * the links the drawn page has. */
export function copyHtml(copy: HomepageCopy, folder?: Locale): string {
  const links = copy.links
    .map(({ id, text }) => ({ text, href: linkAddress(id, folder) }))
    .map(({ text, href }) => `<li><a href="${escapeHtml(href)}">${escapeHtml(text)}</a></li>`)
  return `<div class="${COPY_CLASS}">${copy.sections.map((section, index) => sectionHtml(section, index === 0 ? 1 : 2)).join('')}<nav><ul>${links.join('')}</ul></nav></div>`
}

/** What a search engine reads the page as (schema.org): a free web application. No rating: there are no reviews. */
function applicationData(copy: HomepageCopy, url: string, site: string): Record<string, unknown> {
  const picture = (file: string, { width, height }: { width: number; height: number }) => ({
    '@type': 'ImageObject',
    url: new URL(file, site).href,
    width,
    height,
  })
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: copy.name,
    url,
    description: copy.description,
    inLanguage: copy.locale,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    image: picture(previewFile(copy.locale), PREVIEW_SIZE),
    screenshot: STORE_SCREENSHOTS.map(({ file, width, height }) => picture(file, { width, height })),
    featureList: copy.features,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }
}

/** The two editor screenshots the store listing uses (ticket 1057), as the manifest names them, each with its size. */
export const STORE_SCREENSHOTS = [
  { file: 'screenshots/editor-wide.png', width: 1366, height: 768 },
  { file: 'screenshots/editor-tall.png', width: 820, height: 1180 },
] as const

/** The picture a link preview shows for a language's Homepage (ticket 1056): its Welcome as the app draws it, at the
 * size Open Graph and the Twitter card read best, made by `npm run store:images` into public/. */
export const PREVIEW_SIZE = { width: 1200, height: 630 } as const
export const previewFile = (locale: Locale): string => `previews/welcome-${locale}.png`

/** Open Graph's name for each language, a language and a region (`ru_RU`): the region where most of its speakers are. */
export const OPEN_GRAPH_LOCALES: Record<Locale, string> = { en: 'en_US', ru: 'ru_RU', uk: 'uk_UA', be: 'be_BY', zh: 'zh_CN', es: 'es_ES', pl: 'pl_PL' }

/** The tags a link preview reads (Open Graph, then the Twitter card for what reads only that): the page's own title and
 * description, its language's Homepage address and Welcome picture. An editor's page gets the same, so a shared
 * editor address shows its language's Homepage card. */
export function previewTags(copy: HomepageCopy, site: string): HeadTag[] {
  const url = homepageAddress(site, copy.locale)
  const image = new URL(previewFile(copy.locale), site).href
  // The picture's words are Welcome's heading, which it shows.
  const alt = copy.sections[0]?.heading ?? copy.name
  const property = (name: string, content: string): HeadTag => ({ tag: 'meta', attrs: { property: `og:${name}`, content } })
  const twitter = (name: string, content: string): HeadTag => ({ tag: 'meta', attrs: { name: `twitter:${name}`, content } })
  return [
    property('type', 'website'),
    property('site_name', copy.name),
    property('title', copy.title),
    property('description', copy.description),
    property('url', url),
    property('locale', OPEN_GRAPH_LOCALES[copy.locale]),
    ...LOCALES.filter((locale) => locale !== copy.locale).map((locale) => property('locale:alternate', OPEN_GRAPH_LOCALES[locale])),
    property('image', image),
    property('image:type', 'image/png'),
    property('image:width', String(PREVIEW_SIZE.width)),
    property('image:height', String(PREVIEW_SIZE.height)),
    property('image:alt', alt),
    twitter('card', 'summary_large_image'),
    twitter('title', copy.title),
    twitter('description', copy.description),
    twitter('image', image),
    twitter('image:alt', alt),
  ]
}

/** A head tag as HTML: its attributes escaped, its children (a script's or style's text) as they are. */
interface HeadTag {
  tag: 'meta' | 'link' | 'script' | 'style'
  attrs?: Record<string, string>
  children?: string
}

function tagHtml({ tag, attrs = {}, children }: HeadTag): string {
  const attributes = Object.entries(attrs)
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join('')
  return tag === 'meta' || tag === 'link' ? `<${tag}${attributes}>` : `<${tag}${attributes}>${children ?? ''}</${tag}>`
}

/** The tags the page's head gains: its description, its one address, the other languages' Homepages, its data, and the
 * style that keeps the copy out of sight. The data's script is never run, and the policy names it by its hash all the
 * same (vite.headers.ts). Then the link preview's (ticket 1056). */
function headTags(copy: HomepageCopy, site: string): HeadTag[] {
  const url = homepageAddress(site, copy.locale)
  // `<` written as an escape, so no text in the data can end its script.
  const data = JSON.stringify(applicationData(copy, url, site)).replace(/</g, '\\u003c')
  return [
    { tag: 'meta', attrs: { name: 'description', content: copy.description } },
    { tag: 'link', attrs: { rel: 'canonical', href: url } },
    ...alternateAddresses(site).map(({ lang, href }): HeadTag => ({ tag: 'link', attrs: { rel: 'alternate', hreflang: lang, href } })),
    { tag: 'script', attrs: { type: 'application/ld+json' }, children: data },
    { tag: 'style', children: COPY_STYLE },
    ...previewTags(copy, site),
  ]
}

const TITLE = /<title>[\s\S]*?<\/title>/
const APP = '<div id="app"></div>'
const HTML_TAG = /<html\b[^>]*>/
const HEAD_END = '</head>'

/** The page in `locale`: its `lang`, and in a language's folder the mark that its language wins over the one the device
 * saved, which the page's first script reads before it paints. */
export function inLanguage(html: string, locale: Locale, folder?: Locale): string {
  if (!HTML_TAG.test(html)) throw new Error('The page has no <html> tag to name its language on')
  return html.replace(HTML_TAG, `<html lang="${locale}"${folder ? ` data-locale="${folder}"` : ''}>`)
}

/** `html` with `tags` written at the end of its head. */
function withHeadTags(html: string, tags: HeadTag[]): string {
  if (!html.includes(HEAD_END)) throw new Error('The page has no </head> to write its tags into')
  return html.replace(HEAD_END, `${tags.map(tagHtml).join('')}${HEAD_END}`)
}

/** A Homepage's page: the built one in its language, with its copy and its head's tags written in. */
function homepageHtml(template: string, copy: HomepageCopy, site: string, folder?: Locale): string {
  return withHeadTags(inLanguage(withCopy(template, copy, folder), copy.locale, folder), headTags(copy, site))
}

/** An editor's page: the built one in its language, with its language's Homepage card for a link preview. */
function editorHtml(template: string, copy: HomepageCopy, site: string, folder?: Locale): string {
  return withHeadTags(inLanguage(template, copy.locale, folder), previewTags(copy, site))
}

/** The page with its title and copy written in: the title in place of the source's, the copy inside the app's box. */
export function withCopy(html: string, copy: HomepageCopy, folder?: Locale): string {
  if (!TITLE.test(html) || !html.includes(APP)) throw new Error(`The Homepage's page has no <title> or no ${APP} to write its copy into`)
  return html.replace(TITLE, `<title>${escapeHtml(copy.title)}</title>`).replace(APP, `<div id="app">${copyHtml(copy, folder)}</div>`)
}

/** `robots.txt`: everything may be crawled but the API, and the sitemap is named. The editor asks for no index in its
 * own page (app/index.html), which a crawler can only read if it may fetch it. */
export function robotsText(site: string): string {
  return ['User-agent: *', 'Disallow: /api/', '', `Sitemap: ${new URL(SITEMAP_FILE, site).href}`, ''].join('\n')
}

/** How long a `security.txt` holds: RFC 9116 asks for under a year, and every deploy writes a new one. */
const SECURITY_DAYS = 364

/** `security.txt` (RFC 9116, ticket 1202): the same private channel SECURITY.md names, GitHub's private vulnerability
 * report, expiring a little under a year after `built`, so each deploy moves it on and nobody renews it by hand. */
export function securityText(site: string, built: Date): string {
  const expires = new Date(built.getTime() + SECURITY_DAYS * 24 * 60 * 60 * 1000)
  expires.setUTCHours(0, 0, 0, 0)
  return [
    `Contact: ${SOURCE_URL}/security/advisories/new`,
    `Expires: ${expires.toISOString().replace('.000Z', 'Z')}`,
    `Policy: ${SOURCE_URL}/blob/main/SECURITY.md`,
    'Preferred-Languages: en',
    `Canonical: ${new URL(SECURITY_FILE, site).href}`,
    '',
  ].join('\n')
}

/** The date of the release that is live: the last in `src/data/releases.json`, never the build's own, which moves with
 * every deploy and teaches a search engine to ignore it. */
export function liveReleaseDate(record: readonly { date: string }[] = releases): string {
  const date = record.at(-1)?.date
  if (!date) throw new Error('src/data/releases.json holds no release to date the sitemap by')
  return date
}

/** `sitemap.xml`: the Homepages' addresses, as `sitemapAddresses` gives them, each with the live release's date. */
export function sitemapText(urls: string[], lastmod = liveReleaseDate()): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${escapeHtml(url)}</loc><lastmod>${lastmod}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n')
}

/** The built page at `fileName`, which the build must have. */
function builtPage(bundle: Rollup.OutputBundle, fileName: string): Rollup.OutputAsset {
  const page = bundle[fileName]
  if (page?.type !== 'asset') throw new Error(`The build has no ${fileName} to write the language pages from`)
  return page
}

/** A path under a language's folder, `/ru/app/`, as the path the page has with none, `/app/`: what the dev server
 * serves it from, as it has no language folders (the build writes them). */
export function withoutLanguageFolder(url: string): string {
  const [, code, rest] = /^\/([^/?#]+)(\/.*)?$/.exec(url) ?? []
  return code && (LOCALES as readonly string[]).includes(code) && rest !== undefined ? rest : url
}

/** Writes each language's Homepage at build time, its words in its page, beside the editor in its language, and
 * `robots.txt`, `sitemap.xml` and `security.txt`. */
export function crawlerPages(site = process.env.SITE_URL || SITE_URL): Plugin {
  let root = ''
  let define: Record<string, unknown> = {}
  return {
    name: 'bd-beads:crawler-pages',
    configResolved(config) {
      root = config.root
      define = config.define ?? {}
    },
    // `npm run dev` serves `/ru/app/` as `/app/`; the page reads its language from the address all the same.
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url) request.url = withoutLanguageFolder(request.url)
        next()
      })
    },
    // Once the pages are built, so every language's copy holds the same scripts and styles as the one Vite wrote.
    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        const homepage = builtPage(bundle, homepageFile())
        const editor = builtPage(bundle, editorFile())
        const [homepageTemplate, editorTemplate] = [String(homepage.source), String(editor.source)]
        const copies = new Map(await Promise.all(LOCALES.map(async (locale) => [locale, await homepageCopyIn(locale, root, define)] as const)))
        for (const { locale, folder } of HOMEPAGES) {
          const copy = copies.get(locale)!
          const page = homepageHtml(homepageTemplate, copy, site, folder)
          const editorPage = editorHtml(editorTemplate, copy, site, folder)
          if (!folder) {
            homepage.source = page
            editor.source = editorPage
            continue
          }
          this.emitFile({ type: 'asset', fileName: homepageFile(folder), source: page })
          this.emitFile({ type: 'asset', fileName: editorFile(folder), source: editorPage })
        }
        this.emitFile({ type: 'asset', fileName: ROBOTS_FILE, source: robotsText(site) })
        this.emitFile({ type: 'asset', fileName: SITEMAP_FILE, source: sitemapText(sitemapAddresses(site)) })
        this.emitFile({ type: 'asset', fileName: SECURITY_FILE, source: securityText(site, new Date()) })
      },
    },
  }
}
