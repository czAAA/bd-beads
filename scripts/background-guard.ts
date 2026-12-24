// The PreToolUse hook on Bash (.claude/settings.json, ticket 1367) refuses a foreground run that outlasts the harness's
// 180 seconds, and a call that only passes the time (`echo waiting`): a background run's exit wakes the agent anyway.
// It reads the hook's JSON on stdin; exit 2 refuses the call and hands stderr to the agent.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The command without its heredoc bodies: what is written into a file or a PR's text is not run. */
function withoutHeredocs(command: string): string {
  const kept: string[] = []
  let ends: string[] = []
  for (const line of command.split('\n')) {
    if (ends.length > 0) {
      if (line.trim() === ends[0]) ends.shift()
      continue
    }
    kept.push(line)
    ends = [...line.matchAll(/(?<!<)<<-?\s*(['"]?)([A-Za-z_]\w*)\1/g)].map((match) => match[2]!)
  }
  return kept.join('\n')
}

/** The words of each simple command: split at the shell's operators outside quotes, comments left out. */
function simpleCommands(command: string): string[][] {
  const commands: string[][] = [[]]
  let word: string | null = null
  const endWord = () => {
    if (word !== null) commands.at(-1)!.push(word)
    word = null
  }
  for (let i = 0; i < command.length; i += 1) {
    const char = command[i]!
    if (char === "'" || char === '"') {
      word ??= ''
      for (i += 1; i < command.length && command[i] !== char; i += 1) {
        if (char === '"' && command[i] === '\\') i += 1
        word += command[i] ?? ''
      }
    } else if (char === '\\') {
      i += 1
      if (command[i] !== '\n') word = (word ?? '') + (command[i] ?? '')
    } else if (char === '#' && word === null) {
      while (i + 1 < command.length && command[i + 1] !== '\n') i += 1
    } else if (char === ' ' || char === '\t') {
      endWord()
    } else if (';|\n()`'.includes(char) || (char === '&' && command[i - 1] !== '>' && command[i + 1] !== '>')) {
      endWord()
      commands.push([])
    } else {
      word = (word ?? '') + char
    }
  }
  endWord()
  return commands.filter((words) => words.length > 0)
}

const PREFIXES = new Set(['time', 'nohup', 'env', 'exec', 'command', 'caffeinate', 'nice', 'timeout', 'gtimeout', 'then', 'do', 'else', 'if', 'elif', 'while', 'until', '!', '{'])

/** The command itself, past the assignments, shell words and wrappers in front of it. */
function unwrapped(words: string[]): string[] {
  let at = 0
  let wrapped = false
  for (; at < words.length; at += 1) {
    const word = words[at]!
    if (PREFIXES.has(word)) wrapped = true
    // A wrapper's own options and its duration or niceness (`timeout -k 5 600`, `nice -n 10`).
    else if (!/^\w+=/.test(word) && !(wrapped && /^(-.*|\d+[smhd]?)$/.test(word))) break
  }
  return words.slice(at)
}

const NAMES_A_FILE = (word: string) => !word.startsWith('-') && !/^\d*[<>]/.test(word) && /[./]/.test(word)

/** What a simple command runs that outlasts the foreground, or null. */
function longRun(words: string[]): string | null {
  const [program, ...args] = unwrapped(words)
  if (!program || args.includes('--help') || args.includes('--list')) return null
  const name = basename(program)
  if (name === 'npm') {
    const plain = args.filter((arg) => !arg.startsWith('-'))
    const script = plain[0] === 'run' || plain[0] === 'run-script' ? plain[1] : plain[0]
    if (script === 'test:full' || script === 'pr:ready') return 'the full test run'
    if (script === 'test' && !args.some(NAMES_A_FILE)) return 'the full test run'
    if (script === 'visual' || script === 'visual:update') return 'the visual check'
    if (script === 'perf') return 'the perf run'
    return null
  }
  if (name === 'npx') return longRun(args.slice(args.findIndex((arg) => !arg.startsWith('-'))))
  if (name === 'node' || name === 'bash' || name === 'sh' || name === 'zsh') {
    const inline = args.findIndex((arg) => /^-[a-z]*c$/.test(arg))
    if (name !== 'node' && inline >= 0) return longRunIn(args[inline + 1] ?? '')
    const script = args.find((arg) => !arg.startsWith('-')) ?? ''
    if (script.endsWith('scripts/test-full.ts') || script.endsWith('scripts/pr-ready.sh')) return 'the full test run'
    if (script.endsWith('scripts/visual.sh')) return 'the visual check'
    return null
  }
  if (name === 'vitest') return args[0] === 'run' && !args.slice(1).some(NAMES_A_FILE) ? 'the full test run' : null
  if (name === 'playwright' && args[0] === 'test') {
    const flag = args.findIndex((arg) => arg === '-c' || arg === '--config')
    const config = flag >= 0 ? args[flag + 1] : args.find((arg) => arg.startsWith('--config='))?.slice('--config='.length)
    if (config === undefined || basename(config) === 'playwright.config.ts') return 'the visual check'
    return basename(config) === 'playwright.perf.config.ts' ? 'the perf run' : null
  }
  if (name === 'gh') {
    const checks = args.indexOf('checks')
    return args[checks - 1] === 'pr' && args.some((arg) => arg === '--watch' || arg === '--watch=true') ? '`gh pr checks --watch`' : null
  }
  return null
}

function longRunIn(command: string): string | null {
  for (const words of simpleCommands(withoutHeredocs(command))) {
    const found = longRun(words)
    if (found) return found
  }
  return null
}

const IDLE = new Set(['echo', 'printf', 'sleep', 'true', 'false', ':'])

/** What sits beside an idle command without making the call do anything. */
const NEUTRAL = new Set(['cd', 'done', 'fi', '}'])

/** Whether a call does nothing but pass the time: fixed words printed or a sleep, with nothing read, written or run. */
function onlyPassesTime(command: string): boolean {
  if (/[$`<>]/.test(command)) return false
  const programs = simpleCommands(command).map((words) => unwrapped(words)[0] ?? '').filter((program) => !NEUTRAL.has(program))
  return programs.length > 0 && programs.every((program) => IDLE.has(program))
}

/** Why a Bash call is refused, or null to let it through. */
export function refusal(input: { command?: unknown; run_in_background?: unknown }): string | null {
  if (input.run_in_background === true || typeof input.command !== 'string') return null
  if (onlyPassesTime(input.command)) {
    return 'Refused: this call only passes the time. If you are waiting on a background run or a sub-agent, end your turn now without another call: its exit wakes you. Otherwise go on with the next step.'
  }
  const found = longRunIn(input.command)
  return found
    ? `Refused: ${found} outlasts the 180 s a foreground command gets. Run the same call again with run_in_background: true; its exit wakes you, then read the end of its output.`
    : null
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const message = refusal((JSON.parse(readFileSync(0, 'utf8')) as { tool_input?: object }).tool_input ?? {})
  if (message) {
    console.error(message)
    process.exit(2)
  }
}
