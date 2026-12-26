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

interface Preference<T> {
  key: string
  fallback: T
  /** Undefined when it is not one: the fallback applies. */
  parse: (raw: string) => T | undefined
  /** Null forgets the saved one. */
  write: (value: T) => string | null
  /** Earlier builds' keys, newest first, for a preference whose values changed meaning: the first found is read once
   * and saved under `key`. The old keys stay as they were, since older builds read them. */
  earlier?: readonly { key: string; parse: (raw: string, storage: PreferenceStorage) => T | undefined }[]
}

function preference<T>(spec: Preference<T>): Preference<T> {
  return spec
}

function onUntilOff(key: string): Preference<boolean> {
  return preference({ key, fallback: true, parse: (raw) => raw !== 'off', write: (on) => (on ? 'on' : 'off') })
}

function offUntilOn(key: string): Preference<boolean> {
  return preference({ key, fallback: false, parse: (raw) => raw === 'on', write: (on) => (on ? 'on' : null) })
}

// Every preference kept on this device, declared once. The keys and values never change, so saved data survives.
/** The highest number an earlier build stored. */
const FIRST_LIST_SIZE = 6

/** A position from today's list of three or, `earlier`, from the list of five, moved to its nearest kept one. */
function storedPosition(raw: string, earlier = false): number | undefined {
  return readPosition(Number(raw), earlier)
}

export const PREFERENCES = {
  projectSort: preference<ProjectSort>({
    key: 'openbeads:project-sort',
    fallback: DEFAULT_PROJECT_SORT,
    parse: (raw) => PROJECT_SORTS.find((sort) => sort === raw),
    write: (sort) => (sort === DEFAULT_PROJECT_SORT ? null : sort),
  }),
  projectSortReversed: offUntilOn('openbeads:project-sort-reversed'),
  makerName: preference<string>({
    key: 'openbeads:maker-name',
    fallback: '',
    parse: (raw) => normalizeMakerName(raw) || undefined,
    write: (name) => name || null,
  }),
  activityOpen: offUntilOn('openbeads:activity-open'),
  /** The local day this device first ran the app, `YYYY-MM-DD`: the Activity map's "Last year" starts its month. */
  activitySince: preference<string | null>({
    key: 'openbeads:activity-since',
    fallback: null,
    parse: (raw) => (isUtcDay(raw) ? raw : undefined),
    write: (day) => day,
  }),
  rulers: offUntilOn('openbeads:rulers'),
  /** A number, 1 to 3, so it survives a change of theme, or `custom`. The list of five's number (1 to 5) and the
   * first list's (1 to 6) are each read once from their own keys and moved to their nearest kept one. */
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
  /** Kept while a numbered one shows. */
  canvasCustomColor: preference<string | undefined>({
    key: 'openbeads:canvas-custom-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  /** A position in the theme's list, 1 to 3, or `custom`. The list of five's number is read once from its own key
   * and moved to its nearest kept one. */
  marginColor: preference<MarginChoice>({
    key: 'openbeads:margin-color-2',
    fallback: 'auto',
    parse: (raw) => (raw === 'auto' || raw === 'custom' ? raw : storedPosition(raw)),
    write: String,
    earlier: [{ key: 'openbeads:margin-color', parse: (raw) => (raw === 'auto' || raw === 'custom' ? raw : storedPosition(raw, true)) }],
  }),
  /** One for both themes. */
  marginCustomColor: preference<string | undefined>({
    key: 'openbeads:margin-custom-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  marginTitleBlock: onUntilOff('openbeads:margin-title-block'),
  // Unset until they choose, so a pen can pick Pen mode.
  inputMode: preference<InputMode | undefined>({
    key: 'openbeads:input-mode',
    fallback: undefined,
    parse: (raw) => (raw === 'pen' || raw === 'mouse' ? raw : undefined),
    write: (mode) => mode ?? null,
  }),
  handedness: preference<Handedness>({
    key: 'openbeads:handedness',
    fallback: 'right',
    parse: (raw) => (raw === 'right' || raw === 'left' ? raw : undefined),
    write: (hand) => (hand === 'right' ? null : hand),
  }),
  /** The input mode toggle is offered once a pen has touched this device. */
  penSeen: preference<boolean>({
    key: 'openbeads:pen-seen',
    fallback: false,
    parse: (raw) => raw === 'yes',
    write: (seen) => (seen ? 'yes' : null),
  }),
  // Whether the browser has been asked to keep the library: once, then never again. The key still names the note that
  // used to ask first, so a device that saw it isn't asked again.
  storageNoteSeen: preference<boolean>({
    key: 'openbeads:storage-note-seen',
    fallback: false,
    parse: (raw) => raw === 'yes',
    write: (asked) => (asked ? 'yes' : null),
  }),
  /** Match device is no pick at all, so it is not kept. */
  theme: preference<ThemePick>({
    key: 'openbeads:theme',
    fallback: 'device',
    parse: (raw) => (raw === 'light' || raw === 'dark' || raw === 'contrast' ? raw : undefined),
    write: (pick) => (pick === 'device' ? null : pick),
  }),
  /** Unset is auto, by the device. */
  keyHints: preference<boolean | undefined>({
    key: 'openbeads:key-hints',
    fallback: undefined,
    parse: (raw) => (raw === 'on' ? true : raw === 'off' ? false : undefined),
    write: (on) => (on === undefined ? null : on ? 'on' : 'off'),
  }),
  /** Drives the PNG and the PDF. */
  exportQuality: preference<ExportQuality>({
    key: 'openbeads:export-quality',
    fallback: DEFAULT_EXPORT_QUALITY,
    parse: parseExportQuality,
    write: (quality) => (quality === DEFAULT_EXPORT_QUALITY ? null : quality),
  }),
  printCover: onUntilOff('openbeads:print-cover'),
  printBlackAndWhite: offUntilOn('openbeads:print-black-and-white'),
  printEmptyGrid: offUntilOn('openbeads:print-empty-grid'),
  printLargeBeads: offUntilOn('openbeads:print-large-beads'),
  /** The key is the switch's first name, kept so a device keeps its choice. */
  printWordChart: offUntilOn('openbeads:print-row-by-row'),
  toolPillPosition: preference<PillPosition>({
    key: 'openbeads:tool-pill-position',
    fallback: DEFAULT_PILL_POSITION,
    parse: (raw) => PILL_POSITIONS.find((position) => position === raw),
    write: (position) => (position === DEFAULT_PILL_POSITION ? null : position),
  }),
  // Newest first.
  recentColors: preference<readonly string[]>({
    key: 'openbeads:recent-colors',
    fallback: [],
    parse: (raw) => raw.split(',').flatMap((hex) => normalizeHex(hex) ?? []).slice(0, RECENT_COLORS_KEPT),
    write: (colors) => (colors.length ? colors.join(',') : null),
  }),
  /** A refresh opens on it, not on the Palette's default. */
  paintColor: preference<string | undefined>({
    key: 'openbeads:paint-color',
    fallback: undefined,
    parse: normalizeHex,
    write: (hex) => hex ?? null,
  }),
  /** As `panel:section` ids; every section is open until it is closed. */
  panelSectionsClosed: preference<readonly string[]>({
    key: 'openbeads:panel-sections-closed',
    fallback: [],
    parse: (raw) => raw.split(',').filter((id) => id.length > 0),
    write: (ids) => (ids.length ? ids.join(',') : null),
  }),
  /** The sections that start folded, as `panel:section` ids. */
  panelSectionsOpened: preference<readonly string[]>({
    key: 'openbeads:panel-sections-opened',
    fallback: [],
    parse: (raw) => raw.split(',').filter((id) => id.length > 0),
    write: (ids) => (ids.length ? ids.join(',') : null),
  }),
  locale: preference<Locale>({
    key: 'openbeads:locale',
    fallback: 'en',
    parse: (raw) => LOCALES.find((locale) => locale === raw),
    write: (locale) => locale,
  }),
  convertChoices: preference<ConvertChoices>({
    key: 'openbeads:convert-choices',
    fallback: FIRST_CONVERT_CHOICES,
    parse: parseConvertChoices,
    write: writeConvertChoices,
  }),
  /** It stops opening by itself; its (i) still opens it. */
  gridStepInfoOff: offUntilOn('openbeads:grid-step-info-off'),
  /** Tiles whose name a first tap on touch has said: each says it once on this device. */
  pillTilesNamed: preference<readonly string[]>({
    key: 'openbeads:pill-tiles-named',
    fallback: [],
    parse: (raw) => raw.split(',').filter((tile) => tile.length > 0),
    write: (tiles) => (tiles.length ? tiles.join(',') : null),
  }),
  /** Turned on with `?preview=`. */
  previews: preference<readonly PreviewFeature[]>({
    key: 'openbeads:previews',
    fallback: [],
    parse: parsePreviews,
    write: writePreviews,
  }),
  /** This device's alone, never one of the Settings kept in step (ADR 0102). */
  countOpens: onUntilOff('openbeads:count-opens'),
  /** The UTC day, `YYYY-MM-DD`. */
  openedDay: preference<string | null>({
    key: 'openbeads:opened-day',
    fallback: null,
    parse: (raw) => (isUtcDay(raw) ? raw : undefined),
    write: (day) => day,
  }),
}

/** High contrast counts as light, which has the same first list. */
function themeShown(storage: PreferenceStorage): 'light' | 'dark' {
  const pick = storage.getItem(PREFERENCES.theme.key)
  if (pick !== null) return pick === 'dark' ? 'dark' : 'light'
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export type PreferenceName = keyof typeof PREFERENCES
type PreferenceValue<N extends PreferenceName> = (typeof PREFERENCES)[N] extends Preference<infer T> ? T : never

/** The browser's localStorage, or a map in memory (the Homepage's demo). */
export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Each is a ref that saves itself when set. */
export interface DevicePreferences {
  get: <N extends PreferenceName>(name: N) => Ref<PreferenceValue<N>>
  /** For tests that seed storage between mounts. */
  forget: () => void
}

function movedFromEarlier<T>(spec: Preference<T>, storage: PreferenceStorage): T | undefined {
  for (const earlier of spec.earlier ?? []) {
    const raw = storage.getItem(earlier.key)
    if (raw !== null) return earlier.parse(raw, storage)
  }
  return undefined
}

/** Preferences the app no longer has: what a device still holds is dropped. */
const RETIRED_KEYS = ['openbeads:my-beads', 'openbeads:lifted-pieces']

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

/** Looked up on use, because even reaching it can throw where site data is blocked. */
const browserStorage: PreferenceStorage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
}

export const browserDevicePreferences: DevicePreferences = createDevicePreferences(browserStorage)

export const devicePreferencesKey: InjectionKey<DevicePreferences> = Symbol('devicePreferences')

// This browser's own outside the app, in an isolated test, say.
export function useDevicePreferences(): DevicePreferences {
  return (hasInjectionContext() ? inject(devicePreferencesKey, undefined) : undefined) ?? browserDevicePreferences
}
