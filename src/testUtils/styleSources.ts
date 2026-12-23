import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name)
    return entry.isDirectory() ? styleFiles(path) : /\.(vue|css)$/.test(entry.name) ? [path] : []
  })
}

/** `left` says what stays in a comment's place, nothing by default. A `/*` right after a word character or a `*` starts
 * none: it is a file pattern, as in `accept="image/*"`. */
export function withoutComments(source: string, left: (comment: string) => string = () => ''): string {
  return source.replace(/(?<![\w*])\/\*[\s\S]*?\*\//g, left)
}

/** Without comments: a `.vue` file's style blocks, a `.css` file whole. */
export function stylesOf(path: string): string {
  const text = readFileSync(path, 'utf8')
  const css = path.endsWith('.vue') ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(([, block]) => block).join('\n') : text
  return withoutComments(css)
}
