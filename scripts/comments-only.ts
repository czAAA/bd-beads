// Proves that a change touches comments only, and says how many characters of comments there were and are.
//   npm run comments -- [--base <ref>] [path ...]   the check and the counts; origin/main and src worker by default
//   npm run comments -- --list <path ...>           every comment with the line of code it is over
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { compileTemplate, parse } from 'vue/compiler-sfc'

interface Span { start: number; end: number }

/** The comments a tool reads: taking one out changes what the lint, the type check, knip or the build does. */
const TOOL_TAGS = /@internal|approved-long|shortcut:|eslint-[a-z-]+|@ts-[a-z-]+|@vue-[a-z-]+|@vitest-environment|@vite-ignore|[#@]__[A-Z_]+__|<reference\b/g
const CSS_PARTS = /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\([^"')]*\))|\/\*[\s\S]*?\*\//g
const READS = /\.(ts|vue|css)$/

/** Every token with whether a line break comes before it (a statement can end there), and the comments between them. */
function readScript(text: string): { tokens: string[]; comments: Span[] } {
  const file = ts.createSourceFile('code.ts', text, ts.ScriptTarget.Latest, true)
  const tokens: string[] = []
  const comments: Span[] = []
  let end = 0
  const visit = (node: ts.Node): void => {
    if (ts.isJSDoc(node)) return
    const children = node.getChildren(file)
    if (children.length) return children.forEach(visit)
    const start = node.getStart(file)
    const isEnd = node.kind === ts.SyntaxKind.EndOfFileToken
    if (start === node.end && !isEnd) return
    const gap = text.slice(end, start)
    for (const found of gap.matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g)) {
      comments.push({ start: end + found.index, end: end + found.index + found[0].length })
    }
    if (!isEnd) tokens.push((gap.includes('\n') && tokens.length ? '\n' : '') + node.getText(file))
    end = node.end
  }
  visit(file)
  return { tokens, comments }
}

function readStyle(text: string): { tokens: string[]; comments: Span[] } {
  const comments: Span[] = []
  const strings: string[] = []
  const bare = text.replace(CSS_PARTS, (part: string, kept: string | undefined, start: number) => {
    if (kept) return `\0${strings.push(kept) - 1}\0`
    comments.push({ start, end: start + part.length })
    return ' '
  })
  const code = bare.replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1\n').replace(/\0(\d+)\0/g, (_, n: string) => strings[Number(n)]!)
  return { tokens: code.trim().split('\n'), comments }
}

/** The template is compared as the render function Vue makes of it, which holds no comment. */
function readVue(text: string): { tokens: string[]; comments: Span[] } {
  const { descriptor, errors } = parse(text, { ignoreEmpty: false, sourceMap: false })
  if (errors.length) throw errors[0]
  const tokens: string[] = []
  const comments: Span[] = []
  let markup = text
  const { script, scriptSetup, template, styles, customBlocks } = descriptor
  for (const block of [script, scriptSetup, ...styles, ...customBlocks]) {
    if (!block) continue
    const { start, end } = block.loc
    const read = block.type === 'script' ? readScript(block.content) : block.type === 'style' ? readStyle(block.content) : { tokens: [block.content], comments: [] }
    tokens.push(`<${block.type} ${JSON.stringify(block.attrs)}>`, ...read.tokens)
    comments.push(...read.comments.map((c) => ({ start: c.start + start.offset, end: c.end + start.offset })))
    markup = markup.slice(0, start.offset) + ' '.repeat(end.offset - start.offset) + markup.slice(end.offset)
  }
  if (template) {
    const made = compileTemplate({
      source: template.content, filename: 'code.vue', id: 'code', compilerOptions: { comments: false, expressionPlugins: ['typescript'] },
    })
    if (made.errors.length) throw made.errors[0]
    tokens.push(`<template ${JSON.stringify(template.attrs)}>`, ...made.code.split('\n'))
  }
  for (const found of markup.matchAll(/<!--[\s\S]*?-->/g)) comments.push({ start: found.index, end: found.index + found[0].length })
  return { tokens, comments: comments.sort((a, b) => a.start - b.start) }
}

function read(path: string, text: string): { tokens: string[]; comments: Span[] } {
  return path.endsWith('.vue') ? readVue(text) : path.endsWith('.css') ? readStyle(text) : readScript(text)
}

/** What differs between two versions of a file besides comments no tool reads; null when nothing does. */
export function codeChange(path: string, before: string, after: string): string | null {
  const [old, now] = [read(path, before), read(path, after)]
  const at = old.tokens.findIndex((token, i) => token !== now.tokens[i])
  const from = at < 0 && now.tokens.length > old.tokens.length ? old.tokens.length : at
  if (from >= 0) {
    const near = (tokens: string[]) => JSON.stringify(tokens.slice(Math.max(0, from - 3), from + 4).join(' ').slice(0, 200))
    return `the code changed: ${near(old.tokens)} is now ${near(now.tokens)}`
  }
  const tags = (text: string, comments: Span[]) => comments.flatMap((c) => text.slice(c.start, c.end).match(TOOL_TAGS) ?? []).sort()
  const [had, has] = [tags(before, old.comments), tags(after, now.comments)]
  return had.join() === has.join() ? null : `the tags a tool reads changed: [${had.join(', ')}] is now [${has.join(', ')}]`
}

export function commentCharacters(path: string, text: string): number {
  return read(path, text).comments.reduce((sum, c) => sum + c.end - c.start, 0)
}

/** Each comment as `line: text`, a run of `//` lines as one, then the line of code after it, or the one it ends. */
export function listComments(path: string, text: string): string[] {
  const runs: Span[] = []
  for (const comment of read(path, text).comments) {
    const last = runs.at(-1)
    const isRun = last && text.startsWith('//', last.start) && text.startsWith('//', comment.start) && /^\n[ \t]*$/.test(text.slice(last.end, comment.start))
    if (isRun) last.end = comment.end
    else runs.push({ ...comment })
  }
  return runs.map(({ start, end }) => {
    const lineStart = text.lastIndexOf('\n', start - 1) + 1
    const own = text.slice(lineStart, start).trim()
    const next = text.slice(end).split('\n').find((line) => line.trim())?.trim() ?? ''
    const line = text.slice(0, start).split('\n').length
    return `${line}: ${text.slice(start, end).replace(/\n\s*/g, '\n  ')}\n  > ${own || next}`
  })
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 })
}

function lines(text: string): string[] {
  return text.split('\n').filter(Boolean)
}

function isCounted(path: string): boolean {
  return READS.test(path) && !path.endsWith('.test.ts')
}

function main(args: string[]): void {
  const baseAt = args.indexOf('--base')
  const ref = baseAt < 0 ? 'origin/main' : args.splice(baseAt, 2)[1]
  const isList = args.includes('--list')
  const paths = args.filter((arg) => arg !== '--list')
  if (!ref || paths.some((path) => path.startsWith('--'))) throw new Error('usage: npm run comments -- [--base <ref>] [--list] [path ...]')
  if (!paths.length) paths.push('src', 'worker')
  const filesNow = (path: string) => lines(git('ls-files', '--cached', '--others', '--exclude-standard', '--', path)).filter((file) => existsSync(file))
  if (isList) {
    for (const file of paths.flatMap(filesNow).filter(isCounted)) {
      const comments = listComments(file, readFileSync(file, 'utf8'))
      if (comments.length) console.log(`## ${file}\n${comments.join('\n')}`)
    }
    return
  }

  const base = git('merge-base', ref, 'HEAD').trim()
  const atBase = (file: string) => git('show', `${base}:${file}`)
  const changed = lines(git('diff', '--name-only', '--no-renames', base, '--', ...paths))
  const filesThen = (path: string) => lines(git('ls-tree', '-r', '--name-only', base, '--', path))
  const then = new Set(paths.flatMap(filesThen))
  const added = paths.flatMap(filesNow).filter((file) => !then.has(file))
  const problems: string[] = []
  for (const file of new Set([...changed, ...added])) {
    const problem = !then.has(file) ? 'a new file'
      : !existsSync(file) ? 'the file is gone'
        : !READS.test(file) ? 'not a .ts, .vue or .css file, so it cannot be compared'
          : codeChange(file, atBase(file), readFileSync(file, 'utf8'))
    if (problem) problems.push(`${file}: ${problem}`)
  }

  const count = (files: string[], textOf: (file: string) => string) => files.filter(isCounted).reduce((sum, file) => sum + commentCharacters(file, textOf(file)), 0)
  let [before, after] = [0, 0]
  console.log('characters of comments, tests left out:')
  for (const path of paths) {
    const [charactersBefore, charactersAfter] = [count(filesThen(path), atBase), count(filesNow(path), (file) => readFileSync(file, 'utf8'))]
    before += charactersBefore
    after += charactersAfter
    console.log(`  ${path}: ${charactersBefore} -> ${charactersAfter}`)
  }
  console.log(`  total: ${before} -> ${after}`)
  if (problems.length) {
    console.error(`NOT comments only, since ${base.slice(0, 9)}:\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
    process.exitCode = 1
  } else console.log(`comments only: ${changed.length} changed files, the same code as ${base.slice(0, 9)}`)
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) main(process.argv.slice(2))
