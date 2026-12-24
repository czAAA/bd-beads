import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { refusal } from './background-guard.ts'

const REFUSED = [
  'npm run test:full',
  'npm run pr:ready',
  'bash scripts/pr-ready.sh',
  'cd /x/bd-beads-1 && BD_TEST_WORKERS=2 npm run test:full 2>&1 | tail -n 50',
  'out=$(npm test); echo "$out"',
  'node scripts/test-full.ts',
  'npx vitest run --silent=passed-only',
  'npm run visual:update -- e2e/visual/export.spec.ts',
  'timeout 600 bash scripts/visual.sh',
  'npx playwright test',
  'npm run perf > perf.log 2>&1 & pid=$!',
  'npx playwright test -c playwright.perf.config.ts',
  'gh pr checks 12 --watch --fail-fast',
  "bash -lc 'gh pr checks 12 --watch'",
]

const ALLOWED = [
  'npm run test:related -- src/domain/tool.ts',
  'npm test -- src/domain/tool.test.ts',
  'npx vitest run src/domain/tool.test.ts',
  'npm run check',
  'gh pr checks 12',
  'gh pr view 12 --json title',
  'grep -rn "npm run test:full" docs/',
  'git commit -m "say when npm run test:full runs; gh pr checks --watch too"',
  'cat > body.md <<\'EOF\'\nnpm run test:full\ngh pr checks 1 --watch\nEOF',
  'gh pr create --body "$(cat <<\'EOF\'\nRan "it":\nnpm run visual\nEOF\n)"',
  'npx playwright test -c playwright.ux-audit.config.ts',
  'ls dist # npm run perf',
]

const IDLE = ['echo waiting', 'echo "waiting for CI"', 'sleep 1; echo waiting', 'sleep 60', 'true', 'cd /x/bd-beads-1 && echo still waiting', 'while true; do sleep 60; done', 'until false; do sleep 5; done', 'timeout 100 sleep 90', 'X=1 sleep 5']

const NOT_IDLE = ['echo "$HOME"', 'echo done > done.txt', 'sleep 2; curl -s localhost:4173', 'echo == && git status', 'until curl -s localhost:4173; do sleep 1; done', 'export PORT=1', 'cd /x/bd-beads-1', 'printf "a\\nb" | sort']

describe('the background guard hook', () => {
  it.each(IDLE)('refuses a call that only passes the time: %s', (command) => {
    expect(refusal({ command })).toContain('end your turn')
    expect(refusal({ command, run_in_background: true })).toBeNull()
  })

  it.each(NOT_IDLE)('lets through a call that does something: %s', (command) => {
    expect(refusal({ command })).toBeNull()
  })

  it.each(REFUSED)('refuses in the foreground: %s', (command) => {
    expect(refusal({ command })).toContain('run_in_background: true')
    expect(refusal({ command, run_in_background: true })).toBeNull()
  })

  it.each(ALLOWED)('lets through: %s', (command) => {
    expect(refusal({ command })).toBeNull()
  })

  it('answers the harness with exit code 2 and the reason on stderr', () => {
    const run = (command: string) =>
      spawnSync('node', [resolve(import.meta.dirname, 'background-guard.ts')], {
        input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
        encoding: 'utf8',
      })
    expect(run('npm run perf')).toMatchObject({ status: 2, stderr: expect.stringContaining('the perf run') })
    expect(run('ls')).toMatchObject({ status: 0, stderr: '' })
  })
})
