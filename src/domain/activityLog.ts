// The Activity log (ProjectsLibrary card, ticket 1321, ADR 0107): how many beads were changed on each day in each
// Project, counted as the Save reminder counts them (an Edit adds, Undo takes off). The Activity map reads it.

/** Beads changed by local calendar day ("2026-12-07"), then by Project id. Days and Projects with nothing are absent. */
export type ActivityLog = Readonly<Record<string, Readonly<Record<string, number>>>>

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** The local calendar day of a time, "2026-12-07". */
export function dayKey(at: number): string {
  const date = new Date(at)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** A day's local noon, so adding days never lands on a daylight-saving gap. */
function dayDate(day: string): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date!, 12)
}

function addDays(day: string, days: number): string {
  const date = dayDate(day)
  date.setDate(date.getDate() + days)
  return dayKey(date.getTime())
}

/** The log with a Project's count on a day moved by `delta`, never below 0; a count of 0 leaves no entry. */
export function countedActivity(log: ActivityLog, day: string, projectId: string, delta: number): ActivityLog {
  const next = Math.max(0, (log[day]?.[projectId] ?? 0) + delta)
  if (next === (log[day]?.[projectId] ?? 0)) return log
  const { [projectId]: _gone, ...others } = log[day] ?? {}
  const { [day]: _day, ...days } = log
  return Object.keys(others).length === 0 && next === 0 ? days : { ...days, [day]: next === 0 ? others : { ...others, [projectId]: next } }
}

/** Two logs joined (an import, ADR 0107): per day and Project the larger count, so reading the same file twice or an
 * older copy of this library's own log changes nothing. */
export function mergedActivity(held: ActivityLog, imported: ActivityLog): ActivityLog {
  let merged = held
  for (const [day, projects] of Object.entries(imported)) {
    for (const [id, count] of Object.entries(projects)) {
      const have = merged[day]?.[id] ?? 0
      if (count > have) merged = countedActivity(merged, day, id, count - have)
    }
  }
  return merged
}

/** The log of only these Projects, for a file of some of them. */
export function activityOf(log: ActivityLog, ids: ReadonlySet<string>): ActivityLog {
  const kept: Record<string, Record<string, number>> = {}
  for (const [day, projects] of Object.entries(log)) {
    const own = Object.fromEntries(Object.entries(projects).filter(([id]) => ids.has(id)))
    if (Object.keys(own).length > 0) kept[day] = own
  }
  return kept
}

/** A log as far as stored or file JSON reads as one: a day not written "YYYY-MM-DD", a count that isn't a positive whole
 * number or an id that isn't text is dropped. */
export function readActivity(raw: unknown): ActivityLog {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
  const log: Record<string, Record<string, number>> = {}
  for (const [day, projects] of Object.entries(raw)) {
    if (!DAY.test(day) || typeof projects !== 'object' || projects === null) continue
    const own = Object.fromEntries(Object.entries(projects as Record<string, unknown>).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && (entry[1] as number) > 0))
    if (Object.keys(own).length > 0) log[day] = own
  }
  return log
}

/** The beads changed on a day across every Project. */
function dayTotal(log: ActivityLog, day: string): number {
  return Object.values(log[day] ?? {}).reduce((sum, count) => sum + count, 0)
}

/** The Projects changed on a day, the busiest first, with their counts. */
export function projectsOnDay(log: ActivityLog, day: string): [id: string, count: number][] {
  return Object.entries(log[day] ?? {}).sort((a, b) => b[1] - a[1])
}

/** How many weeks the map is wide. */
const MAP_WEEKS = 53

/** The map's range: the last 53 weeks, or one calendar year. */
export type MapRange = 'last-year' | number

/** One day of the map. */
interface MapDay {
  day: string
  count: number
  /** 0 for nothing, then 1 to 4 by the day's share of the busiest day shown. */
  level: 0 | 1 | 2 | 3 | 4
}

export interface ActivityGrid {
  /** 53 weeks, each Monday to Sunday; a day outside the range or after today is null. */
  weeks: (MapDay | null)[][]
  /** The columns whose Monday starts the month (its first seven days), with the month 0 to 11. */
  months: { column: number; month: number }[]
  /** Each week's total and its level, for the folded row. */
  weekLevels: { count: number; level: MapDay['level'] }[]
  total: number
}

function levelOf(count: number, most: number): MapDay['level'] {
  if (count === 0 || most === 0) return 0
  return Math.max(1, Math.ceil((count / most) * 4)) as MapDay['level']
}

/** The Monday on or before a day. */
function mondayOf(day: string): string {
  return addDays(day, -((dayDate(day).getDay() + 6) % 7))
}

/** The calendar years the log holds, newest first. */
export function activityYears(log: ActivityLog): number[] {
  return [...new Set(Object.keys(log).map((day) => Number(day.slice(0, 4))))].sort((a, b) => b - a)
}

/** The map of a range as of `today` (a day): the last 53 weeks ending with this week, or a calendar year laid from the
 * Monday on or before its first day. */
export function activityGrid(log: ActivityLog, range: MapRange, today: string): ActivityGrid {
  const [first, last] = range === 'last-year' ? [addDays(mondayOf(today), -7 * (MAP_WEEKS - 1)), today] : [`${range}-01-01`, `${range}-12-31`]
  const start = mondayOf(first)
  const inside = (day: string) => day >= first && day <= last && day <= today
  const counts = new Map<string, number>()
  for (let week = 0; week < MAP_WEEKS; week += 1) {
    for (let row = 0; row < 7; row += 1) {
      const day = addDays(start, week * 7 + row)
      if (inside(day)) counts.set(day, dayTotal(log, day))
    }
  }
  const most = Math.max(0, ...counts.values())
  const weeks = Array.from({ length: MAP_WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, row): MapDay | null => {
      const day = addDays(start, week * 7 + row)
      const count = counts.get(day)
      return count === undefined ? null : { day, count, level: levelOf(count, most) }
    }),
  )
  const sums = weeks.map((week) => week.reduce((sum, each) => sum + (each?.count ?? 0), 0))
  const mostWeek = Math.max(0, ...sums)
  return {
    weeks,
    months: weeks.flatMap((_, column) => {
      const monday = dayDate(addDays(start, column * 7))
      return monday.getDate() <= 7 && weeks[column]!.some(Boolean) ? [{ column, month: monday.getMonth() }] : []
    }),
    weekLevels: sums.map((count) => ({ count, level: levelOf(count, mostWeek) })),
    total: sums.reduce((sum, count) => sum + count, 0),
  }
}
