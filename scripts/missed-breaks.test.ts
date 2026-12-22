import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { breaksIn, listed, missedBreaks } from './missed-breaks.ts'

/** Each break as `was → became`, without its place. */
const changes = (source: string, path = 'a.ts') => breaksIn(path, source).map(({ start, end, text }) => `${source.slice(start, end)} → ${text}`)

describe('breaksIn', () => {
  it('turns a comparison round and moves its limit by one', () => {
    expect(changes('const full = count < limit')).toEqual(['< → >=', '< → <='])
    expect(changes('const last = at === 9')).toEqual(['=== → !==', '9 → 10'])
  })

  it('switches a condition off and on, without turning it round as well', () => {
    expect(changes('if (count < limit) grow = 1')).toEqual(['count < limit → false', 'count < limit → true', '< → <=', '1 → 2'])
    expect(changes('if (!open) x = y')).toEqual(['!open → false', '!open → true'])
  })

  it('never makes a loop endless by its condition', () => {
    expect(changes('while (more()) step = next')).toEqual(['more() → false'])
  })

  it('leaves out a call and a default, and swaps a clamp', () => {
    expect(changes('await save(project)')).toEqual(['await save(project) → undefined'])
    expect(changes('const name = given ?? fallback')).toEqual(['given ?? fallback → (given)'])
    expect(changes('const top = Math.min(a, b)')).toEqual(['min → max'])
  })

  it('leaves types, imports and logging alone', () => {
    expect(changes("import a from 'a'\ninterface B { c: 1 | true }\nlet d: 2\nconsole.warn(e)")).toEqual([])
  })

  it("breaks a component's script, at its line in the file", () => {
    const component = '<template>\n  <p v-if="a < 1" />\n</template>\n<script setup lang="ts">\nconst on = true\n</script>\n'
    expect(breaksIn('A.vue', component).map(({ label }) => label)).toEqual(['5:12  true → false  in  const on = true'])
    expect(changes(component, 'A.vue')).toEqual(['true → false'])
  })
})

describe('missedBreaks', { timeout: 60_000 }, () => {
  let folder: string
  let root: string
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  const MODULE = `export const STEP = 5
export const mayAdd = (count: number) => count < 10
export function drain(count: number) {
  while (count) count -= 1
  return count
}
`
  beforeEach(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'missed-breaks-test-')))
    root = join(folder, 'checkout')
    write('src/limit.ts', MODULE)
    write('src/limit.test.ts', "import { drain, mayAdd } from './limit.ts'\nif (!mayAdd(1) || drain(2) !== 0) throw new Error('own')\n")
    write('src/page.test.ts', "import { mayAdd } from './limit.ts'\nif (mayAdd(10)) throw new Error('related')\n")
    write('src/App.test.ts', "import { STEP } from './limit.ts'\nif (STEP !== 5) throw new Error('App')\n")
    // Stands in for Vitest: runs the files named, or for `related` the page's, each as a plain script. SKIP_APP_TESTS leaves an App test out.
    write('node_modules/.bin/vitest', `#!/usr/bin/env node
const { spawnSync } = require('node:child_process')
const [mode, ...args] = process.argv.slice(2)
const files = mode === 'related' ? ['src/page.test.ts'] : args.filter((arg) => arg.endsWith('.test.ts') && !(process.env.SKIP_APP_TESTS && arg.includes('App.')))
process.exit(files.every((file) => spawnSync(process.execPath, [file], { stdio: 'inherit' }).status === 0) ? 0 : 1)
`)
    chmodSync(join(root, 'node_modules/.bin/vitest'), 0o755)
    write('.gitignore', 'node_modules\n')
    spawnSync('git', ['init', '-q'], { cwd: root })
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  const request = () => ({ root, module: 'src/limit.ts', workers: 2, graceMs: 5000 })

  it('lists what every test lets through, and counts a break that never ends as caught', async () => {
    const report = await missedBreaks({ ...request(), alsoRun: ['src/App.test.ts'] })
    // The App test alone catches `STEP = 6`. `count <= 10` and `count < 11` get past the module's own test and are caught by the related one.
    expect(listed('src/limit.ts', report)).toBe(`src/limit.ts: 7 breaks tried, 1 missed
src/limit.ts:4:26  1 → 2  in  while (count) count -= 1`)
    expect(report.endless.map(({ label }) => label)).toEqual(['4:23  -= → +=  in  while (count) count -= 1'])
    expect(readFileSync(join(root, 'src/limit.ts'), 'utf8')).toBe(MODULE)
  })

  it('stops when the unbroken tests are not green', async () => {
    write('src/page.test.ts', "throw new Error('no fixture here')\n")
    await expect(missedBreaks(request())).rejects.toThrow(/the related tests are not green in the scratch copy[\s\S]*no fixture here/)
  })

  it('leaves neither a changed checkout nor a copy when it is interrupted', async () => {
    const temporary = join(folder, 'tmp')
    mkdirSync(temporary)
    const child = spawn(process.execPath, [resolve(import.meta.dirname, 'missed-breaks.ts'), 'src/limit.ts'], { cwd: root, env: { ...process.env, TMPDIR: temporary, NODE_DISABLE_COMPILE_CACHE: '1', BD_TEST_WORKERS: '1' } })
    const code = new Promise((done) => child.on('close', done))
    let said = ''
    await new Promise<void>((started, failed) => {
      child.stderr.on('data', (chunk: Buffer) => (said += chunk.toString()).includes('breaks to try') && started())
      child.on('close', () => failed(new Error(`It ended before it tried a break: ${said}`)))
    })
    // A folder is only removed when it is empty.
    expect(() => rmdirSync(temporary)).toThrow('not empty')
    child.kill('SIGINT')
    expect(await code).toBe(130)
    rmdirSync(temporary)
    expect(readFileSync(join(root, 'src/limit.ts'), 'utf8')).toBe(MODULE)
  })
})
