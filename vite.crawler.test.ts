import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, resolveConfig } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { LOCALES, type Locale } from './src/domain/locale.ts'
import { academyDevUrl, academyFile, articleSlugs } from './vite.academy.ts'
import { academyAddress, academyWordsIn } from './vite.academyPrerender.ts'
import {
  alternateAddresses,
  copyHtml,
  editorFile,
  escapeHtml,
  homepageAddress,
  homepageCopyIn,
  type HomepageCopy,
  homepageFile,
  HOMEPAGES,
  linkAddress,
  liveReleaseDate,
  STORE_SCREENSHOTS,
  OPEN_GRAPH_LOCALES,
  PREVIEW_SIZE,
  previewFile,
  previewTags,
  robotsText,
  ROBOTS_FILE,
  SECURITY_FILE,
  securityText,
  SITE_URL,
  SITEMAP_FILE,
  sitemapAddresses,
  sitemapText,
  withCopy,
  withoutLanguageFolder,
} from './vite.crawler.ts'
import { HEADERS_FILE, inlineScriptHashes } from './vite.headers.ts'

const repo = import.meta.dirname
const configFile = resolve(repo, 'vite.config.ts')
/** Each language's copy as the build reads it: the app's code run with the config's defines. */
const copies = new Map<Locale, HomepageCopy>()
let copy: HomepageCopy
beforeAll(async () => {
  const define = (await resolveConfig({ root: repo, configFile }, 'build')).define ?? {}
  for (const locale of LOCALES) copies.set(locale, await homepageCopyIn(locale, repo, define))
  copy = copies.get('en')!
}, 120_000)

/** Every string a copy holds, as the page would write it. */
const copyStrings = (copy: HomepageCopy): string[] =>
  copy.sections.flatMap((section) => [
    section.heading,
    ...(section.line ? [section.line] : []),
    ...(section.named ?? []).flatMap(({ name, text }) => [name, text]),
    ...(section.groups ?? []).flatMap((group) => [group.heading, ...(group.named ?? []).flatMap(({ name, text }) => [name, text]), ...(group.rows ?? [])]),
  ])

describe('what the build writes for crawlers (ticket 1055)', () => {
  it('writes the title in place of the source’s and the copy into the app’s box', () => {
    const html = withCopy('<head><title>Homepage · openbeads</title></head><body><div id="app"></div></body>', copy)
    expect(html).toContain(`<title>${escapeHtml(copy.title)}</title>`)
    expect(html).toContain(`<div id="app">${copyHtml(copy)}</div>`)
  })

  it('refuses a page with no box to write into, rather than ship it without its copy', () => {
    expect(() => withCopy('<title>x</title><div id="root"></div>', copy)).toThrow()
  })

  it('escapes what HTML would read as markup', () => {
    expect(escapeHtml(`<b>"Tom" & Jerry's</b>`)).toBe('&lt;b&gt;&quot;Tom&quot; &amp; Jerry\'s&lt;/b&gt;')
  })

  it('lets everything be crawled but the API, and names the sitemap', () => {
    expect(robotsText(SITE_URL)).toBe('User-agent: *\nDisallow: /api/\n\nSitemap: https://openbeads.com/sitemap.xml\n')
    expect(sitemapText([SITE_URL])).toContain('<loc>https://openbeads.com/</loc>')
  })

  it('names the private vulnerability report in security.txt, expiring under a year after the build (ticket 1202)', () => {
    expect(securityText(SITE_URL, new Date('2026-11-22T15:30:00Z'))).toBe(
      [
        'Contact: https://github.com/czAAA/bd-beads/security/advisories/new',
        'Expires: 2027-11-21T00:00:00Z',
        'Policy: https://github.com/czAAA/bd-beads/blob/main/SECURITY.md',
        'Preferred-Languages: en',
        'Canonical: https://openbeads.com/.well-known/security.txt',
        '',
      ].join('\n'),
    )
  })

  it('gives each language’s Homepage one address, the English one the main address, and names them all (ticket 1053)', () => {
    expect(homepageAddress(SITE_URL, 'en')).toBe(SITE_URL)
    expect(homepageAddress(SITE_URL, 'ru')).toBe('https://openbeads.com/ru/')
    expect(sitemapAddresses(SITE_URL)).toEqual(['https://openbeads.com/', ...LOCALES.filter((l) => l !== 'en').map((l) => `https://openbeads.com/${l}/`)])
    expect(alternateAddresses(SITE_URL).at(-1)).toEqual({ lang: 'x-default', href: SITE_URL })
  })

  it('gives a link preview the page’s own title and description, its language’s address and Welcome picture (ticket 1056)', () => {
    const ru = copies.get('ru')!
    const content = (key: string) => previewTags(ru, SITE_URL).find(({ attrs = {} }) => attrs.property === key || attrs.name === key)?.attrs?.content
    expect(content('og:title')).toBe(ru.title)
    expect(content('twitter:title')).toBe(ru.title)
    expect(content('og:description')).toBe(ru.description)
    expect(content('twitter:description')).toBe(ru.description)
    expect(content('og:url')).toBe('https://openbeads.com/ru/')
    expect(content('og:locale')).toBe('ru_RU')
    const alternates = previewTags(ru, SITE_URL).filter(({ attrs = {} }) => attrs.property === 'og:locale:alternate').map(({ attrs = {} }) => attrs.content)
    expect(alternates).toEqual(LOCALES.filter((locale) => locale !== 'ru').map((locale) => OPEN_GRAPH_LOCALES[locale]))
    expect(content('og:image')).toBe('https://openbeads.com/previews/welcome-ru.png')
    expect(content('twitter:image')).toBe(content('og:image'))
    expect(content('twitter:card')).toBe('summary_large_image')
    expect(content('og:image:alt')).toBe(ru.sections[0]!.heading)
  })

  it('serves every Academy address from the dev server’s one Academy page, its query kept (ticket 1392)', () => {
    expect(academyDevUrl('/academy/draw-a-row/?preview=academy')).toBe('/academy/?preview=academy')
    expect(academyDevUrl('/academy/')).toBe('/academy/')
    expect(academyDevUrl('/academy/pictures/peyote-cuff.webp')).toBe('/academy/pictures/peyote-cuff.webp')
    expect(academyDevUrl('/app/')).toBe('/app/')
  })

  it('serves a language folder’s page from the dev server’s one page with none (ticket 1053)', () => {
    expect(withoutLanguageFolder('/ru/app/?open=saved-projects')).toBe('/app/?open=saved-projects')
    expect(withoutLanguageFolder('/zh/')).toBe('/')
    expect(withoutLanguageFolder('/de/')).toBe('/de/')
    expect(withoutLanguageFolder('/src/main.ts')).toBe('/src/main.ts')
    expect(withoutLanguageFolder('/ru')).toBe('/ru')
  })
})

describe('the built Homepage (ticket 1055)', () => {
  let outDir = ''
  let page = ''
  beforeAll(async () => {
    outDir = mkdtempSync(join(tmpdir(), 'bd-beads-crawler-'))
    await build({ root: repo, configFile, logLevel: 'silent', build: { outDir, emptyOutDir: true } })
    page = readFileSync(join(outDir, 'index.html'), 'utf8')
  }, 300_000)
  afterAll(() => rmSync(outDir, { recursive: true, force: true }))

  it('has the title, the description and the one address in its head', () => {
    const head = page.slice(0, page.indexOf('</head>'))
    expect(head).toContain(`<title>${escapeHtml(copy.title)}</title>`)
    expect(copy.title).toMatch(/^Free bead pattern maker.* · openbeads$/)
    expect(head).toContain(`<meta name="description" content="${escapeHtml(copy.description)}">`)
    expect(head).toContain(`<link rel="canonical" href="${SITE_URL}">`)
  })

  it('holds the dictionary’s copy as plain text before the app starts, out of sight until it draws', () => {
    const app = page.slice(page.indexOf('<div id="app">'), page.indexOf('</body>'))
    for (const text of copyStrings(copy)) expect(app, text).toContain(escapeHtml(text))
    expect(app).toContain(`<h1>${escapeHtml(copy.sections[0]!.heading)}</h1>`)
    // The style that hides it is in the head, read before the body is drawn.
    expect(page.slice(0, page.indexOf('</head>'))).toMatch(/<style>\.homepage-copy\{[^}]*clip-path:inset\(50%\)/)
  })

  it('says it is a free web application, with no rating', () => {
    const data = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)?.[1]
    const parsed = JSON.parse(data ?? '{}') as Record<string, unknown>
    expect(parsed).toMatchObject({
      '@type': 'WebApplication',
      name: 'openbeads',
      url: SITE_URL,
      applicationCategory: 'DesignApplication',
      offers: { '@type': 'Offer', price: '0' },
    })
    expect(parsed).not.toHaveProperty('aggregateRating')
    expect(parsed).not.toHaveProperty('review')
  })

  it('names every inline script that runs in the policy it is sent with, and not the data script (ticket 1212)', () => {
    const headers = readFileSync(join(outDir, HEADERS_FILE), 'utf8')
    expect(inlineScriptHashes(page).length).toBeGreaterThanOrEqual(1)
    const data = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)?.[1] ?? ''
    expect(data).not.toBe('')
    expect(headers).not.toContain(`'sha256-${createHash('sha256').update(data).digest('base64')}'`)
    for (const { folder } of HOMEPAGES) for (const hash of inlineScriptHashes(built(homepageFile(folder)))) expect(headers).toContain(hash)
  })

  it('has robots.txt, security.txt and the sitemap of every language’s Homepage beside it, and every editor asks not to be indexed', () => {
    expect(readFileSync(join(outDir, ROBOTS_FILE), 'utf8')).toBe(robotsText(SITE_URL))
    expect(readFileSync(join(outDir, SITEMAP_FILE), 'utf8')).toBe(sitemapText(sitemapAddresses(SITE_URL), liveReleaseDate()))
    expect(readFileSync(join(outDir, SECURITY_FILE), 'utf8')).toMatch(/^Contact: .+\nExpires: \d{4}-\d\d-\d\dT00:00:00Z\n/)
    for (const { folder } of HOMEPAGES) expect(built(editorFile(folder)), editorFile(folder)).toContain('<meta name="robots" content="noindex" />')
  })

  /** A built page, by its path in the build. */
  const built = (file: string) => readFileSync(join(outDir, file), 'utf8')

  it.each(LOCALES)('writes the Homepage in %s in its folder, in its language, naming the others (ticket 1053)', (locale) => {
    const html = built(homepageFile(locale))
    const head = html.slice(0, html.indexOf('</head>'))
    const own = copies.get(locale)!
    expect(html).toMatch(new RegExp(`<html lang="${locale}" data-locale="${locale}">`))
    expect(head).toContain(`<title>${escapeHtml(own.title)}</title>`)
    expect(head).toContain(`<meta name="description" content="${escapeHtml(own.description)}">`)
    // `/en/` and the main address are one page.
    expect(head).toContain(`<link rel="canonical" href="${homepageAddress(SITE_URL, locale)}">`)
    for (const { lang, href } of alternateAddresses(SITE_URL)) expect(head).toContain(`<link rel="alternate" hreflang="${lang}" href="${href}">`)
    const app = html.slice(html.indexOf('<div id="app">'), html.indexOf('</body>'))
    for (const text of copyStrings(own)) expect(app, text).toContain(escapeHtml(text))
    expect(JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}')).toMatchObject({ inLanguage: locale, url: homepageAddress(SITE_URL, locale) })
    // The editor beside it, in the same language.
    expect(built(editorFile(locale))).toMatch(new RegExp(`<html lang="${locale}" data-locale="${locale}">`))
  })

  it('gives each language its own words, and the main address none of a language folder’s mark', () => {
    expect(new Set(LOCALES.map((locale) => copies.get(locale)!.title)).size).toBe(LOCALES.length)
    expect(new Set(LOCALES.map((locale) => copies.get(locale)!.description)).size).toBe(LOCALES.length)
    // A result shows about 60 characters of a title and 160 of a description (ticket 1203).
    for (const locale of LOCALES) {
      expect(copies.get(locale)!.title.length, locale).toBeLessThanOrEqual(64)
      expect(copies.get(locale)!.description.length, locale).toBeLessThanOrEqual(165)
    }
    expect(page).toMatch(/<html lang="en">/)
    expect(built(editorFile())).toMatch(/<html lang="en">/)
  })

  /** A PNG's width and height, from its header. */
  const pngSize = (bytes: Buffer) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) })
  /** The `content` of each meta tag in `html` named by `key` (`og:image`), by `property` or by `name`. */
  const metaContents = (html: string, key: string) =>
    [...html.matchAll(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`, 'g'))].map((match) => match[1])

  it.each(HOMEPAGES.map((homepage) => ({ ...homepage, file: homepageFile(homepage.folder) })))('gives the Homepage at $file and its editor the link preview’s tags, with a picture the build holds (ticket 1056)', ({ locale, folder }) => {
    const own = copies.get(locale)!
    for (const file of [homepageFile(folder), editorFile(folder)]) {
      const head = built(file).slice(0, built(file).indexOf('</head>'))
      // The page's own title and description, the language's Homepage address, whichever page was shared.
      expect(metaContents(head, 'og:title'), file).toEqual([escapeHtml(own.title)])
      expect(metaContents(head, 'og:description'), file).toEqual([escapeHtml(own.description)])
      expect(metaContents(head, 'twitter:title'), file).toEqual([escapeHtml(own.title)])
      expect(metaContents(head, 'twitter:description'), file).toEqual([escapeHtml(own.description)])
      expect(metaContents(head, 'og:url'), file).toEqual([homepageAddress(SITE_URL, locale)])
      expect(metaContents(head, 'og:locale'), file).toEqual([OPEN_GRAPH_LOCALES[locale]])
      expect(metaContents(head, 'twitter:card'), file).toEqual(['summary_large_image'])
      const image = new URL(previewFile(locale), SITE_URL).href
      expect(metaContents(head, 'og:image'), file).toEqual([image])
      expect(metaContents(head, 'twitter:image'), file).toEqual([image])
    }
    expect(pngSize(readFileSync(join(outDir, previewFile(locale))))).toEqual(PREVIEW_SIZE)
  })

  /** The data of a built Homepage, parsed. */
  const dataOf = (html: string) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}') as Record<string, unknown>

  it.each([{ locale: 'en' as Locale, folder: undefined }, { locale: 'ru' as Locale, folder: 'ru' as Locale }])('gives the Homepage in $locale the links the drawn one has, in its language (ticket 1203)', ({ locale, folder }) => {
    const html = built(homepageFile(folder))
    const app = html.slice(html.indexOf('<div id="app">'), html.indexOf('</body>'))
    const own = copies.get(locale)!
    expect(own.links.map(({ id }) => id)).toEqual(['editor', 'source', 'changelog', 'coffee'])
    for (const { id, text } of own.links) expect(app, id).toContain(`<a href="${escapeHtml(linkAddress(id, folder))}">${escapeHtml(text)}</a>`)
    expect(app).toContain(folder ? `href="/${folder}/app/"` : 'href="/app/"')
    // Nothing more: the four the drawn page has.
    expect(app.match(/<a /g)).toHaveLength(4)
  })

  it.each([{ locale: 'en' as Locale, folder: undefined }, { locale: 'ru' as Locale, folder: 'ru' as Locale }])('names the pictures and the features in the data of the Homepage in $locale, every picture a file in the build (ticket 1203)', ({ locale, folder }) => {
    const data = dataOf(built(homepageFile(folder))) as { image: { url: string; width: number; height: number }; screenshot: { url: string; width: number; height: number }[]; featureList: string[] }
    const own = copies.get(locale)!
    expect(data.image).toMatchObject({ '@type': 'ImageObject', url: new URL(previewFile(locale), SITE_URL).href, ...PREVIEW_SIZE })
    expect(data.screenshot.map(({ url, width, height }) => ({ url, width, height }))).toEqual(STORE_SCREENSHOTS.map(({ file, width, height }) => ({ url: new URL(file, SITE_URL).href, width, height })))
    for (const { url, width, height } of [data.image, ...data.screenshot]) expect(pngSize(readFileSync(join(outDir, new URL(url).pathname))), url).toEqual({ width, height })
    expect(data.featureList).toEqual(own.features)
    expect(data).not.toHaveProperty('aggregateRating')
  })

  it('dates each Homepage in the sitemap by the live release, not by the build (ticket 1203)', () => {
    const sitemap = readFileSync(join(outDir, SITEMAP_FILE), 'utf8')
    const live = (JSON.parse(readFileSync(join(repo, 'src/data/releases.json'), 'utf8')) as { date: string }[]).at(-1)!.date
    expect(sitemap.match(/<lastmod>[^<]*<\/lastmod>/g)).toEqual(LOCALES.map(() => `<lastmod>${live}</lastmod>`))
    // The screenshots' sizes are the manifest's, which the store listing reads.
    const manifest = JSON.parse(readFileSync(join(repo, 'public/manifest.webmanifest'), 'utf8')) as { screenshots: { src: string; sizes: string }[] }
    expect(manifest.screenshots.map(({ src, sizes }) => ({ src, sizes }))).toEqual(STORE_SCREENSHOTS.map(({ file, width, height }) => ({ src: file, sizes: `${width}x${height}` })))
    expect(liveReleaseDate([{ date: '2026-11-17' }, { date: '2026-11-22' }])).toBe('2026-11-22')
  })

  it('has the page the host shows at an address with none, which asks not to be indexed', () => {
    expect(built('404.html')).toContain('<meta name="robots" content="noindex" />')
  })

  it('writes the Academy’s index and each Article as pages of their own in every language’s folder, none to be indexed or in the sitemap (ticket 1392)', () => {
    const slugs = articleSlugs(repo)
    expect(slugs.length).toBeGreaterThan(0)
    for (const folder of [undefined, ...LOCALES]) {
      for (const slug of [undefined, ...slugs]) {
        const html = built(academyFile(folder, slug))
        expect(html, academyFile(folder, slug)).toContain('<meta name="robots" content="noindex" />')
        expect(html).toMatch(folder ? `<html lang="${folder}" data-locale="${folder}">` : '<html lang="en">')
      }
    }
    // An unknown slug has no page: the host answers with its not-found page.
    expect(existsSync(join(outDir, academyFile(undefined, 'no-such-article')))).toBe(false)
    expect(built(SITEMAP_FILE)).not.toContain('academy')
    for (const { folder } of HOMEPAGES) expect(built(homepageFile(folder))).not.toContain('academy')
  })

  it('writes an Article’s title, a heading and a paragraph into its built page in two languages, an untranslated one in English with the English canonical address, and the index’s list of Articles (ticket 1398)', async () => {
    const define = (await resolveConfig({ root: repo, configFile }, 'build')).define ?? {}
    const english = await academyWordsIn('en', repo, define)
    const russian = await academyWordsIn('ru', repo, define)
    const shown = english.articles.find(({ article }) => article.blocks.some((block) => block.kind === 'heading') && article.blocks.some((block) => block.kind === 'paragraph'))!
    expect(shown).toBeDefined()
    const own = (words: typeof english) => words.articles.find(({ slug }) => slug === shown.slug)!
    // The first block of that kind that is plain text: bold, italic and links are written as tags around their words.
    const textOf = (kind: string, blocks: typeof shown.article.blocks) => {
      const plain = (candidate: (typeof blocks)[number]) => 'text' in candidate && Array.isArray(candidate.text) && candidate.text.every((run) => run.kind === 'text')
      const block = blocks.find((candidate) => candidate.kind === kind && plain(candidate)) as { text: { text: string }[] }
      return escapeHtml(block.text.map(({ text }) => text).join(''))
    }
    for (const [words, folder] of [[english, undefined], [russian, 'ru' as Locale]] as const) {
      const html = built(academyFile(folder, shown.slug))
      const page = own(words)
      expect(html).toContain(`<h1>${escapeHtml(page.article.title)}</h1>`)
      expect(html).toMatch(new RegExp(`<h[23]>[^<]*${textOf('heading', page.article.blocks).slice(0, 12)}`))
      expect(html).toContain(textOf('paragraph', page.article.blocks))
      expect(html).toContain(`<link rel="canonical" href="${academyAddress(SITE_URL, page.fallback ? 'en' : words.locale, shown.slug)}">`)
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${academyAddress(SITE_URL, 'en', shown.slug)}">`)
      expect(html).toContain(`<meta property="og:title" content="${escapeHtml(page.article.title)} · ${escapeHtml(words.siteName)}">`)
      expect(html).toContain('<meta name="robots" content="noindex" />')
    }
    for (const [words, folder] of [[english, undefined], [russian, 'ru' as Locale]] as const) {
      const html = built(academyFile(folder))
      for (const { slug, article } of words.articles) expect(html).toContain(`<a href="${academyAddress(SITE_URL, words.locale, slug)}">${escapeHtml(article.title)}</a>`)
    }
  })
})
