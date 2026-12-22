// `key` (any listed `event.key`, case-insensitive) or `code` (physical key, for digits Shift turns into symbols) picks
// it. `mod` is Ctrl or ⌘, `ctrl` Ctrl alone; neither means both unpressed. `shift` must match unless `'any'` (some
// layouts need Shift for `?`). `label` is how the shortcuts dialog and chips write it.
export interface Chord {
  key?: string | readonly string[]
  code?: string
  mod?: boolean
  ctrl?: boolean
  shift?: boolean | 'any'
  label: string
}

export type Keyboard = 'apple' | 'other'

/** For a help row written by hand (`[MOD_KEY, 'wheel']`); `keyParts` names it. */
export const MOD_KEY = 'Mod'

/** For a help row written by hand (`[ALT_KEY, '←→']`); `keyParts` names it. */
export const ALT_KEY = 'Alt'

/** One key of a help row: they share a chip. */
export const ARROWS = '←↑↓→'

/** On an Apple keyboard Shift also comes before ⌘, as macOS writes it (Shift, ⌘, Z). */
export function keyParts(parts: readonly string[], keyboard: Keyboard): string[] {
  if (keyboard === 'other') return parts.map((part) => (part === MOD_KEY ? 'Ctrl' : part))
  const named = parts.map((part) => (part === MOD_KEY ? '⌘' : part === 'Del' ? '⌫' : part === ALT_KEY ? '⌥' : part))
  return named.includes('⌘') && named.includes('Shift') ? ['Shift', ...named.filter((part) => part !== 'Shift')] : named
}

export function chordParts(chord: Chord, keyboard: Keyboard): string[] {
  const modifier = chord.mod ? MOD_KEY : chord.ctrl ? 'Ctrl' : ''
  return keyParts([modifier, chord.shift === true ? 'Shift' : '', chord.label].filter(Boolean), keyboard)
}

/** Not between ⌘ and a one-character key ("⌘V"; "⌘+wheel" keeps it), and not before a key that is itself a sign
 * (`Ctrl+`, not `Ctrl++`). */
export function plusBefore(parts: readonly string[], index: number): boolean {
  if (index === 0 || (parts[index - 1] === '⌘' && parts[index].length === 1)) return false
  return !(index === parts.length - 1 && (parts[index] === '+' || parts[index] === '−'))
}

/** "⌘V", "Shift+⌘Z", "Ctrl+Shift+Z", "Ctrl+", "⌘+wheel". */
export function chordLine(parts: readonly string[]): string {
  return parts.map((part, index) => (plusBefore(parts, index) ? `+${part}` : part)).join('')
}
