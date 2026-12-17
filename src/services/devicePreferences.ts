import { customRef, hasInjectionContext, inject, type InjectionKey, type Ref } from 'vue'
import type { Locale } from '../i18n/translations'
import { LOCALES } from '../domain/locale'
import { type Handedness, type InputMode } from '../domain/inputMode'
import { readPosition } from '../domain/background'
import { migratedChoice, type CanvasChoice, type MarginChoice } from '../rendering/canvasBackgrounds'
import type { ThemePick } from '../theme/theme'
import { PILL_POSITIONS, DEFAULT_PILL_POSITION, RECENT_COLORS_KEPT, type PillPosition } from '../domain/toolPill'
import { normalizeHex } from '../domain/color'
import { DEFAULT_EXPORT_QUALITY, parseExportQuality, type ExportQuality } from '../domain/exportQuality'
import { FIRST_CONVERT_CHOICES, parseConvertChoices, writeConvertChoices, type ConvertChoices } from '../domain/convertChoices'
import { normalizeMakerName } from '../domain/makerName'
import { isUtcDay } from '../domain/appOpened'
import { DEFAULT_PROJECT_SORT, PROJECT_SORTS, type ProjectSort } from '../domain/projectSort'
import { parsePreviews, writePreviews, type PreviewFeature } from '../domain/previewFeatures'
import { readKey, removeKey } from './storageKeys'

/** One on-device preference: where it is kept, what it is before anyone picks, and how it reads and writes. */
interface Preference<T> {
  key: string
  fallback: T
  /** The value a saved string stands for, or undefined when it is not one (the fallback applies). */
  parse: (raw: string) => T | undefined
  /** The string to keep, or null to forget the saved one (the fallback applies again). */
  write: (value: T) => string | null
  /** Earlier builds' keys, newest first, and how a string saved under each reads now, for a preference whose values
   * changed meaning: the first found is read once and saved under `key`. The old keys are left as they were: older
   * builds read them. */
  earlier?: readonly { key: string; parse: (raw: string, storage: PreferenceStorage) => T | undefined }[]
}

function preference<T>(spec: Preference<T>): Preference<T> {
  return spec
}

/** An on/off choice that is on until it is switched off. */
function onUntilOff(key: string): Preference<boolean> {
  return preference({ key, fallback: true, parse: (raw) => raw !== 'off', write: (on) => (on ? 'on' : 'off') })
}

/** An on/off choice that is off until it is switched on. */
function offUntilOn(key: string): Preference<boolean> {
  return preference({ key, fallback: false, parse: (raw) => raw === 'on', write: (on) => (on ? 'on' : null) })
}

// Every preference kept on this device (ADR 0020), declared once; keys and values are the long-standing ones so saved
// data survives. To add one, declare it here and read it with `devicePreferences.get('name')`; validating, fallback and
// saving are handled below.
/** How many backgrounds the first Canvas color list held, the highest number an earlier build stored. */
const FIRST_LIST_SIZE = 6

/** A stored Canvas or margin color position, from today's list of three or, `earlier`, from the list of five, moved to
 * its nearest kept one (ticket 1000). */
function storedPosition(raw: string, earlier = false): number | undefined {
  return readPosition(Number(raw), earlier)
}

/** Every preference by its name: its storage key, its default and how it reads and writes. */
export const PREFERENCES = {
  /** The Projects list's order on the library page (ticket 1315): Last edited until another is picked. */
  projectSort: preference<ProjectSort>({
    key: 'openbeads:project-sort',
    fallback: DEFAULT_PROJECT_SORT,
    parse: (raw) => PROJECT_SORTS.find((sort) => sort === raw),
    write: (sort) => (sort === DEFAULT_PROJECT_SORT ? null : sort),
  }),
  /** Whether that order is turned around (ticket 1349). */
  projectSortReversed: offUntilOn('openbeads:project-sort-reversed'),
  /** This device's maker's name (ticket 1383): what a new Project starts with. Empty until set. */
  makerName: preference<string>({
    key: 'openbeads:maker-name',
    fallback: '',
    parse: (raw) => normalizeMakerName(raw) || undefined,
    write: (name) => name || null,
  }),
  /** Whether the library's Activity map is open (ticket 1321): folded until opened. */
  activityOpen: offUntilOn('openbeads:activity-open'),
  /** The local day this device first ran the app, `YYYY-MM-DD` (ticket 1327): the Activity map's "Last year" starts its
   * month. Written once; none until then. */
  activitySince: preference<string | null>({
    key: 'openbeads:activity-since',
    fallback: null,
    parse: (raw) => (isUtcDay(raw) ? raw : undefined),
    write: (day) => day,
  }),
  /** Whether the Rulers toggle is on (Rulers card: off until switched on, ticket 0921; an earlier "on" stays on). */
  rulers: offUntilOn('openbeads:rulers'),
  /** The device's last Canvas color pick (tickets 252, 554, 0653, 1000): a number, 1 to 3, so it survives a change of
   * theme, or `custom`. The list of five's number (1 to 5) and the first list's (1 to 6) are each read once from their
   * own keys and moved to their nearest kept one. */
  canvasBackground: preference<CanvasChoice>({
    key: 'openbeads:canvas-background-3',
    fallback: 1,
    parse: (raw) => (raw === 'custom' ? raw : storedPosition(raw)),
    write: String,
    earlier: [
      { key: 'openbeads:canvas-background-2', parse: (raw) => (raw === 'custom' ? raw : storedPosition(raw, true)) },
      {
        key: 'openbeads:canvas-background',
        parse: (raw, storage) => {
          const choice = Number(raw)
          return Number.isInteger(choice) && choice >= 1 && choice <= FIRST_LIST_SIZE ? migratedChoice(themeShown(storage), choice) : undefined
        },
      },
    ],
  }),
  /** The last Custom color taken for the Canvas (ticket 0653), as `#rrggbb`: kept while a numbered one shows. */
  canvasCustomColor: preference<string | undefined>({
    key: 'openbeads:canvas-custom-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  /** The Frame's margin color (tickets 0656, 1000, MarginSheet card): `auto` until one is picked, then a position in the
   * theme's list, 1 to 3, as the Canvas color is, or `custom`. The list of five's number is read once from its own key
   * and moved to its nearest kept one. */
  marginColor: preference<MarginChoice>({
    key: 'openbeads:margin-color-2',
    fallback: 'auto',
    parse: (raw) => (raw === 'auto' || raw === 'custom' ? raw : storedPosition(raw)),
    write: String,
    earlier: [{ key: 'openbeads:margin-color', parse: (raw) => (raw === 'auto' || raw === 'custom' ? raw : storedPosition(raw, true)) }],
  }),
  /** The last Custom color taken for the margin (ticket 0656), as `#rrggbb`, one for both themes. */
  marginCustomColor: preference<string | undefined>({
    key: 'openbeads:margin-custom-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  /** Whether the Frame's margin sheet shows its title block (ticket 0657, MarginSheet card): on by default. */
  marginTitleBlock: onUntilOff('openbeads:margin-title-block'),
  // The input mode the person chose (ticket 325): Pen mode or Mouse mode; unset until they choose (ticket 326), so a
  // pen can pick Pen mode.
  inputMode: preference<InputMode | undefined>({
    key: 'openbeads:input-mode',
    fallback: undefined,
    parse: (raw) => (raw === 'pen' || raw === 'mouse' ? raw : undefined),
    write: (mode) => mode ?? null,
  }),
  /** Which hand holds the pen: Right until Left is chosen. */
  handedness: preference<Handedness>({
    key: 'openbeads:handedness',
    fallback: 'right',
    parse: (raw) => (raw === 'right' || raw === 'left' ? raw : undefined),
    write: (hand) => (hand === 'right' ? null : hand),
  }),
  /** Whether a pen has touched this device (ticket 326): the input mode toggle is offered once it has. */
  penSeen: preference<boolean>({
    key: 'openbeads:pen-seen',
    fallback: false,
    parse: (raw) => raw === 'yes',
    write: (seen) => (seen ? 'yes' : null),
  }),
  // Whether the browser has been asked to keep the library on this device (tickets 399, 0936): once, then never again.
  // The key still names the note that used to ask first, so a device that saw it isn't asked again.
  storageNoteSeen: preference<boolean>({
    key: 'openbeads:storage-note-seen',
    fallback: false,
    parse: (raw) => raw === 'yes',
    write: (asked) => (asked ? 'yes' : null),
  }),
  /** The theme pick (ticket 139). Match device is no pick at all, so it is not kept. */
  theme: preference<ThemePick>({
    key: 'openbeads:theme',
    fallback: 'device',
    parse: (raw) => (raw === 'light' || raw === 'dark' || raw === 'contrast' ? raw : undefined),
    write: (pick) => (pick === 'device' ? null : pick),
  }),
  /** Whether hotkey chips show (ticket 438): unset (auto, by the device) until the Keyboard shortcuts switch is
   * flipped. */
  keyHints: preference<boolean | undefined>({
    key: 'openbeads:key-hints',
    fallback: undefined,
    parse: (raw) => (raw === 'on' ? true : raw === 'off' ? false : undefined),
    write: (on) => (on === undefined ? null : on ? 'on' : 'off'),
  }),
  /** The Export quality (ticket 576): Medium until another stop is picked; drives the PNG and the PDF. */
  exportQuality: preference<ExportQuality>({
    key: 'openbeads:export-quality',
    fallback: DEFAULT_EXPORT_QUALITY,
    parse: parseExportQuality,
    write: (quality) => (quality === DEFAULT_EXPORT_QUALITY ? null : quality),
  }),
  /** Cover page, the Export panel's first print choice (ticket 1096): on until switched off. */
  printCover: onUntilOff('openbeads:print-cover'),
  /** Black and white, under Cover page (ticket 1096): off until switched on. */
  printBlackAndWhite: offUntilOn('openbeads:print-black-and-white'),
  /** Empty grid (off until switched on), the print choice of ticket 1127. */
  printEmptyGrid: offUntilOn('openbeads:print-empty-grid'),
  /** Large beads and Row by row, the Export panel's print choices (ticket 0916): off until switched on. */
  printLargeBeads: offUntilOn('openbeads:print-large-beads'),
  printRowByRow: offUntilOn('openbeads:print-row-by-row'),
  // Which edge the Tool pill is docked to (ticket 439): bottom until it is moved, and a stored value that is not an
  // edge is bottom too.
  toolPillPosition: preference<PillPosition>({
    key: 'openbeads:tool-pill-position',
    fallback: DEFAULT_PILL_POSITION,
    parse: (raw) => PILL_POSITIONS.find((position) => position === raw),
    write: (position) => (position === DEFAULT_PILL_POSITION ? null : position),
  }),
  // The colours painted with lately, newest first, as `#rrggbb` (ticket 439): at most eight, anything else in storage
  // is dropped.
  recentColors: preference<readonly string[]>({
    key: 'openbeads:recent-colors',
    fallback: [],
    parse: (raw) => raw.split(',').flatMap((hex) => normalizeHex(hex) ?? []).slice(0, RECENT_COLORS_KEPT),
    write: (colors) => (colors.length ? colors.join(',') : null),
  }),
  /** The paint color the maker last had, as `#rrggbb`: a refresh opens on it, not on the Palette's default. */
  paintColor: preference<string | undefined>({
    key: 'openbeads:paint-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  /** The panel sections folded shut on this device, as `panel:section` ids (ticket 0553): every section is open until
   * it is closed. */
  panelSectionsClosed: preference<readonly string[]>({
    key: 'openbeads:panel-sections-closed',
    fallback: [],
    parse: (raw) => raw.split(',').filter((id) => id.length > 0),
    write: (ids) => (ids.length ? ids.join(',') : null),
  }),
  /** The panel sections that start folded, opened on this device, as `panel:section` ids (ticket 0971): each stays
   * folded until it is opened. */
  panelSectionsOpened: preference<readonly string[]>({
    key: 'openbeads:panel-sections-opened',
    fallback: [],
    parse: (raw) => raw.split(',').filter((id) => id.length > 0),
    write: (ids) => (ids.length ? ids.join(',') : null),
  }),
  /** The app's language. */
  locale: preference<Locale>({
    key: 'openbeads:locale',
    fallback: 'en',
    parse: (raw) => LOCALES.find((locale) => locale === raw),
    write: (locale) => locale,
  }),
  /** The last conversion's Bead, Technique with its Drop and source of the colors (ticket 0893): the converter opens on
   * them; Miyuki Delica 11/0 in peyote until something is converted. */
  convertChoices: preference<ConvertChoices>({
    key: 'openbeads:convert-choices',
    fallback: FIRST_CONVERT_CHOICES,
    parse: parseConvertChoices,
    write: writeConvertChoices,
  }),
  /** "Don't show again" ticked on the converter Grid step's Step info (ticket 1388): it stops opening by itself; its (i)
   * still opens it. Never reset. */
  gridStepInfoOff: offUntilOn('openbeads:grid-step-info-off'),
  /** The Tool pill tiles whose name a first tap on touch has said (ticket 0927): each says it once on this device. */
  pillTilesNamed: preference<readonly string[]>({
    key: 'openbeads:pill-tiles-named',
    fallback: [],
    parse: (raw) => raw.split(',').filter((tile) => tile.length > 0),
    write: (tiles) => (tiles.length ? tiles.join(',') : null),
  }),
  /** The preview features this device turned on with `?preview=` (ticket 1392): none until asked. */
  previews: preference<readonly PreviewFeature[]>({
    key: 'openbeads:previews',
    fallback: [],
    parse: parsePreviews,
    write: writePreviews,
  }),
  /** Whether this device counts its app opens (ticket 1209, ADR 0102): on until switched off, this device's alone, never
   * one of the Settings kept in step. */
  countOpens: onUntilOff('openbeads:count-opens'),
  /** The UTC day this device last told the backend it was opened (ticket 1209), `YYYY-MM-DD`; none until the first. */
  openedDay: preference<string | null>({
    key: 'openbeads:opened-day',
    fallback: null,
    parse: (raw) => (isUtcDay(raw) ? raw : undefined),
    write: (day) => day,
  }),
}

/** The theme the person was seeing: their pick, or the device's when they never picked (high contrast counts as light,
 * which has the same first list). */
function themeShown(storage: PreferenceStorage): 'light' | 'dark' {
  const pick = storage.getItem(PREFERENCES.theme.key)
  if (pick !== null) return pick === 'dark' ? 'dark' : 'light'
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** A preference's name. */
export type PreferenceName = keyof typeof PREFERENCES
type PreferenceValue<N extends PreferenceName> = (typeof PREFERENCES)[N] extends Preference<infer T> ? T : never

/** Where preferences are kept: this browser's localStorage, or a map in memory (the Homepage's demo, 0797). */
export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** The on-device preferences: each is a ref that holds what was saved and saves itself when set. */
export interface DevicePreferences {
  get: <N extends PreferenceName>(name: N) => Ref<PreferenceValue<N>>
  /** Lets go of what has been read, so the next `get` reads storage afresh. For tests that seed storage between
   * mounts. */
  forget: () => void
}

/** The value an earlier build saved for a preference, read from the newest of its earlier keys that holds one. */
function movedFromEarlier<T>(spec: Preference<T>, storage: PreferenceStorage): T | undefined {
  for (const earlier of spec.earlier ?? []) {
    const raw = storage.getItem(earlier.key)
    if (raw !== null) return earlier.parse(raw, storage)
  }
  return undefined
}

/** Keys of preferences the app no longer has: My beads (retired by ticket 1090) and Lifted pieces (ticket 1174). What a
 * device still holds is dropped. */
const RETIRED_KEYS = ['openbeads:my-beads', 'openbeads:lifted-pieces']

/** Preferences over a storage of their own: the Homepage's demo keeps its in memory (ticket 0797). */
export function createDevicePreferences(storage: PreferenceStorage): DevicePreferences {
  const refs = new Map<PreferenceName, Ref<unknown>>()
  try {
    for (const key of RETIRED_KEYS) storage.removeItem(key)
  } catch {
    // Storage can be blocked: there is nothing to drop then.
  }

  function open<T>(spec: Preference<T>): Ref<T> {
    let value = spec.fallback
    try {
      const saved = readKey(storage, spec.key)
      if (saved !== null) value = spec.parse(saved) ?? spec.fallback
      else {
        const moved = movedFromEarlier(spec, storage)
        if (moved !== undefined) {
          value = moved
          storage.setItem(spec.key, spec.write(moved) ?? '')
        }
      }
    } catch {
      // Storage can be blocked (private mode, site data off): the preference starts at its default.
    }
    return customRef((track, trigger) => ({
      get() {
        track()
        return value
      },
      set(next) {
        value = next
        try {
          const kept = spec.write(next)
          if (kept === null) removeKey(storage, spec.key)
          else storage.setItem(spec.key, kept)
        } catch {
          // Storage can be blocked or full; the choice still holds for this visit.
        }
        trigger()
      },
    }))
  }

  return {
    get(name) {
      // One ref per preference, so every reader sees the same value and a change reaches all of them.
      let shared = refs.get(name)
      if (!shared) {
        shared = open<unknown>(PREFERENCES[name] as Preference<unknown>)
        refs.set(name, shared)
      }
      return shared as Ref<PreferenceValue<typeof name>>
    },
    forget: () => refs.clear(),
  }
}

/** This browser's localStorage, looked up on use because even reaching it can throw where site data is blocked. */
const browserStorage: PreferenceStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
}

export const browserDevicePreferences: DevicePreferences = createDevicePreferences(browserStorage)

export const devicePreferencesKey: InjectionKey<DevicePreferences> = Symbol('devicePreferences')

// The app's preferences, as the shell provided them (see provideAppShell); this browser's own outside the app, in an
// isolated test, say.
export function useDevicePreferences(): DevicePreferences {
  return (hasInjectionContext() ? inject(devicePreferencesKey, undefined) : undefined) ?? browserDevicePreferences
}
