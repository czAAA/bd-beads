import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { LOCALES, type Locale } from './src/domain/locale.ts'
import { inLanguage } from './vite.crawler.ts'

// The Academy's pages (ticket 1392, ADR 0111): the index and each Article in its own folder, at the main address and
// in each language's folder, every one a copy of `academy/index.html`, so the host serves them with no rewrite rule
// and an unknown slug gets its not-found page. The page reads which Article from its address.

/** Where the Articles are, one folder each, named by its slug. */
const ARTICLES_DIR = 'src/academy/articles'

/** Every Article's slug, from its folder's name. */
export function articleSlugs(root: string): string[] {
  return readdirSync(resolve(root, ARTICLES_DIR), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

/** An Academy page's built file: the index, or the Article at `slug`, under a language's folder or none. */
export function academyFile(folder?: Locale, slug?: string): string {
  return `${folder ? `${folder}/` : ''}academy/${slug ? `${slug}/` : ''}index.html`
}

/** An address under the Academy as the dev server's one page has it: `/academy/<slug>/` is `/academy/`, its query kept. */
export function academyDevUrl(url: string): string {
  // A file (an Article's picture, `/academy/pictures/x.webp`) is served as it is.
  return url.replace(/^\/academy\/(?![^?#]*\.[a-z0-9]+(?:[?#]|$))[^?#]+/, '/academy/')
}

/** Writes the Academy's pages at build time, and serves every Article's address from the one page in development. */
export function academyPages(): Plugin {
  let root = ''
  return {
    name: 'bd-beads:academy-pages',
    configResolved(config) {
      root = config.root
    },
    // After the crawler pages' plugin has taken the language's folder off the address (vite.crawler.ts).
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url) request.url = academyDevUrl(request.url)
        next()
      })
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle[academyFile()]
        if (page?.type !== 'asset') throw new Error(`The build has no ${academyFile()} to write the Academy's pages from`)
        const template = String(page.source)
        const slugs = articleSlugs(root)
        for (const slug of slugs) this.emitFile({ type: 'asset', fileName: academyFile(undefined, slug), source: template })
        for (const folder of LOCALES) {
          const html = inLanguage(template, folder, folder)
          for (const slug of ['', ...slugs]) this.emitFile({ type: 'asset', fileName: academyFile(folder, slug || undefined), source: html })
        }
      },
    },
  }
}
