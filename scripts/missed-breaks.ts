// The small breaks in one module that its tests let through (ticket 1451, docs/testing.md, Cutting tests). It breaks
// scratch copies, never the checkout. Run by hand, never in CI, with no passing score: some missed breaks are harmless.
//   npm run test:missed -- <module> [test files to run as well]
import { execFileSync, spawn } from 'node:child_process'
import { constants, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { testWorkers, thisMachine } from '../vite.workers.ts'

/** One small break: the source between `start` and `end` replaced with `text`. */
export interface Break {
  start: number
  end: number
  text: string
  /** Where it is and what was changed, as the list prints it: `12:7  < → <=  in  if (count < limit) {`. */
  label: string
}

const K = ts.SyntaxKind

/** What an operator becomes: a comparison turned round and its limit moved by one, a sum turned into a difference. */
const OPERATORS = new Map<ts.SyntaxKind, string[]>([
  [K.EqualsEqualsEqualsToken, ['!==']],
  [K.ExclamationEqualsEqualsToken, ['===']],
  [K.LessThanToken, ['>=', '<=']],
  [K.LessThanEqualsToken, ['>', '<']],
  [K.GreaterThanToken, ['<=', '>=']],
  [K.GreaterThanEqualsToken, ['<', '>']],
  [K.AmpersandAmpersandToken, ['||']],
  [K.BarBarToken, ['&&']],
  [K.PlusToken, ['-']],
  [K.MinusToken, ['+']],
  [K.AsteriskToken, ['/']],
  [K.SlashToken, ['*']],
  [K.PlusEqualsToken, ['-=']],
  [K.MinusEqualsToken, ['+=']],
])

/** The comparisons, whose first entry above is the comparison turned round. */
const COMPARISONS = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken])

/** The scripts of a component, everything else blanked, so each place in them stays where it is in the file. */
function scriptsOf(component: string): string {
  let kept = ''
  for (const script of component.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/g)) {
    const from = script.index + script[1]!.length
    kept += component.slice(kept.length, from).replace(/\S/g, ' ') + script[2]
  }
  return kept
}

/** Whether `node` is the whole of what an `if`, a `?:` or a loop asks. */
function isCondition(node: ts.Node): boolean {
  const parent = node.parent
  if (ts.isIfStatement(parent) || ts.isWhileStatement(parent) || ts.isDoStatement(parent)) return parent.expression === node
  return (ts.isConditionalExpression(parent) || ts.isForStatement(parent)) && parent.condition === node
}

/** Every break tried in a module, in the order of its source: the same source always gives the same breaks. */
export function breaksIn(path: string, source: string): Break[] {
  const file = ts.createSourceFile(path, extname(path) === '.vue' ? scriptsOf(source) : source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const lines = source.split('\n')
  const breaks: Break[] = []
  const add = (node: ts.Node, text: string, shown = text) => {
    const start = node.getStart(file)
    const { line, character } = file.getLineAndCharacterOfPosition(start)
    const was = node.getText(file).replace(/\s+/g, ' ')
    const label = `${line + 1}:${character + 1}  ${was.length > 60 ? `${was.slice(0, 57)}...` : was} → ${shown}  in  ${lines[line]!.trim()}`
    breaks.push({ start, end: node.end, text, label })
  }
  const visit = (node: ts.Node): void => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isImportDeclaration(node)) return
    const isLiteral = node.kind === K.TrueKeyword || node.kind === K.FalseKeyword
    if (isLiteral) add(node, node.kind === K.TrueKeyword ? 'false' : 'true')
    // A condition always off and always on; turned round as well, it would only repeat what these two show.
    else if (node.parent && isCondition(node)) {
      add(node, 'false')
      if (ts.isIfStatement(node.parent) || ts.isConditionalExpression(node.parent)) add(node, 'true')
    }
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken
      const texts = OPERATORS.get(operator.kind) ?? []
      for (const text of COMPARISONS.has(operator.kind) && isCondition(node) ? texts.slice(1) : texts) add(operator, text)
      if (operator.kind === K.QuestionQuestionToken) add(node, `(${node.left.getText(file)})`, 'its default left out')
    } else if (ts.isPrefixUnaryExpression(node) && node.operator === K.ExclamationToken && !isCondition(node)) {
      add(node, `(${node.operand.getText(file)})`)
    } else if (ts.isNumericLiteral(node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)) {
      add(node, String(Number(node.text) + 1))
    } else if (ts.isExpressionStatement(node)) {
      const call = ts.isAwaitExpression(node.expression) ? node.expression.expression : node.expression
      if (ts.isCallExpression(call) && !/^(super\b|console\.)/.test(call.getText(file))) add(node.expression, 'undefined', 'left out')
    } else if (ts.isPropertyAccessExpression(node) && /^Math\.(min|max)$/.test(node.getText(file))) {
      add(node.name, node.name.text === 'min' ? 'max' : 'min')
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return breaks.sort((a, b) => a.start - b.start || a.end - b.end)
}

/** A copy of the checkout's files as they are now, uncommitted ones included, with its installed packages linked in. */
function copyCheckout(root: string, copy: string): void {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 26 })
  for (const file of files.split('\0')) {
    // A tracked file deleted in the checkout is still listed.
    if (!file || !lstatSync(join(root, file), { throwIfNoEntry: false })) continue
    cpSync(join(root, file), join(copy, file), { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
  }
  // Linked one by one, so that what the tools write beside the packages (Vite's caches) stays in the copy.
  mkdirSync(join(copy, 'node_modules'), { recursive: true })
  for (const name of readdirSync(join(root, 'node_modules'))) {
    if (name === '.bin' || !name.startsWith('.')) symlinkSync(join(root, 'node_modules', name), join(copy, 'node_modules', name))
  }
}

type Outcome = 'passed' | 'failed' | 'endless'

/** The runs going on now: each a process group, so a stopped one takes its workers with it. */
const running = new Set<number>()

function stop(group: number): void {
  try {
    process.kill(-group, 'SIGKILL')
  } catch {
    // It ended on its own first.
  }
}

/** Runs `command` in `cwd` with one worker, stopped after `limitMs`. */
function run(cwd: string, command: string[], limitMs = Infinity): Promise<{ outcome: Outcome; output: string }> {
  return new Promise((done, fail) => {
    // SKIP_APP_TESTS leaves the App tests out of `vitest related` alone, so one named by hand has to run without it.
    const env = { ...process.env, ...(command.includes('related') ? { SKIP_APP_TESTS: '1' } : {}), BD_TEST_WORKERS: '1', BD_BROWSER_TESTS: process.env.BD_BROWSER_TESTS ?? '0' }
    const child = spawn(command[0]!, command.slice(1), { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    const group = child.pid
    if (group !== undefined) running.add(group)
    let output = ''
    let endless = false
    const keep = (chunk: Buffer) => (output = (output + chunk.toString()).slice(-20_000))
    child.stdout.on('data', keep)
    child.stderr.on('data', keep)
    const timer = limitMs === Infinity ? undefined : setTimeout(() => {
      endless = true
      stop(group!)
    }, limitMs)
    child.on('error', fail)
    child.on('close', (code) => {
      clearTimeout(timer)
      running.delete(group!)
      done({ outcome: endless ? 'endless' : code === 0 ? 'passed' : 'failed', output })
    })
  })
}

export interface MissedBreaksRequest {
  /** The checkout, and the module in it, by its path from there. */
  root: string
  module: string
  /** Test files run on a break the related tests miss, such as an App test, which those leave out. */
  alsoRun?: string[]
  /** How many breaks are tried at once, each in a copy of its own. */
  workers: number
  /** What a run may take beyond three times the unbroken one before it counts as endless. */
  graceMs?: number
  log?: (line: string) => void
}

export interface Report {
  tried: number
  missed: Break[]
  /** Caught only because the tests never ended. */
  endless: Break[]
}

/** The breaks in a module that its own tests, then the related ones, then `alsoRun` all let through. */
export async function missedBreaks({ root, module, alsoRun = [], workers, graceMs = 20_000, log = () => {} }: MissedBreaksRequest): Promise<Report> {
  const scratch = mkdtempSync(join(realpathSync(tmpdir()), 'missed-breaks-'))
  const clear = () => {
    running.forEach(stop)
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
  process.on('exit', clear)
  try {
    const copies = Array.from({ length: workers }, (_, at) => join(scratch, String(at)))
    for (const copy of copies) {
      mkdirSync(copy)
      copyCheckout(root, copy)
    }
    const source = readFileSync(join(copies[0]!, module), 'utf8')
    const breaks = breaksIn(module, source)
    const stem = basename(module, extname(module))
    const own = readdirSync(join(copies[0]!, dirname(module)))
      .filter((name) => name.startsWith(`${stem}.`) && name.endsWith('.test.ts') && (process.env.BD_BROWSER_TESTS === '1' || !name.endsWith('.browser.test.ts')))
      .map((name) => join(dirname(module), name))
    const vitest = (...args: string[]) => ['node_modules/.bin/vitest', ...args, '--run', '--reporter=agent', '--silent=passed-only', '--bail=1']
    const unbroken = [
      ...(own.length > 0 ? [{ name: 'its own tests', command: vitest('run', ...own) }] : []),
      { name: 'the related tests', command: vitest('related', module, ...own.map((file) => `--exclude=${file}`)) },
      ...(alsoRun.length > 0 ? [{ name: alsoRun.join(', '), command: vitest('run', ...alsoRun) }] : []),
    ]
    const stages: { command: string[]; limitMs: number }[] = []
    for (const { name, command } of unbroken) {
      const started = Date.now()
      const { outcome, output } = await run(copies[0]!, command)
      if (outcome !== 'passed') {
        throw new Error(`Stopped: with nothing broken, ${name} are not green in the scratch copy, so every break would look caught.\n${output.trim().split('\n').slice(-40).join('\n')}`)
      }
      const took = Date.now() - started
      stages.push({ command, limitMs: took * 3 + graceMs })
      log(`${name}: green unbroken, ${(took / 1000).toFixed(1)} s`)
    }
    log(`${breaks.length} breaks to try, ${workers} at a time`)

    const outcomes: Outcome[] = []
    let next = 0
    let tried = 0
    await Promise.all(copies.map(async (copy) => {
      while (next < breaks.length) {
        const at = next++
        const { start, end, text } = breaks[at]!
        writeFileSync(join(copy, module), source.slice(0, start) + text + source.slice(end))
        let outcome: Outcome = 'passed'
        for (const { command, limitMs } of stages) {
          if (outcome === 'passed') outcome = (await run(copy, command, limitMs)).outcome
        }
        outcomes[at] = outcome
        tried += 1
        if (tried % 25 === 0) log(`${tried} of ${breaks.length} tried, ${outcomes.filter((one) => one === 'passed').length} missed`)
      }
    }))
    return {
      tried: breaks.length,
      missed: breaks.filter((_, at) => outcomes[at] === 'passed'),
      endless: breaks.filter((_, at) => outcomes[at] === 'endless'),
    }
  } finally {
    clear()
    process.off('exit', clear)
  }
}

/** The list as printed: the same for two runs that missed the same, so `diff` compares one before a change with one after. */
export function listed(module: string, { tried, missed }: Report): string {
  return [`${module}: ${tried} breaks tried, ${missed.length} missed`, ...missed.map(({ label }) => `${module}:${label}`)].join('\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd()
  const [module, ...alsoRun] = process.argv.slice(2).map((path) => relative(root, resolve(path)))
  const isFile = (path: string) => !path.startsWith('..') && lstatSync(join(root, path), { throwIfNoEntry: false })?.isFile()
  if (!module || !/\.(ts|vue)$/.test(module) || module.endsWith('.test.ts') || alsoRun.some((path) => !path.endsWith('.test.ts')) || ![module, ...alsoRun].every(isFile)) {
    console.error('Usage: npm run test:missed -- <one module, .ts or .vue> [test files to run as well]')
    process.exit(1)
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(130))
  try {
    const workers = testWorkers(thisMachine(), process.env.BD_TEST_WORKERS)
    const report = await missedBreaks({ root, module, alsoRun, workers, log: (line) => console.error(line) })
    for (const { label } of report.endless) console.error(`caught, as the tests never ended: ${module}:${label}`)
    console.log(listed(module, report))
  } catch (error) {
    console.error((error as Error).message)
    process.exit(1)
  }
}
