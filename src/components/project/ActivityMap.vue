<script setup lang="ts">
import { computed, ref } from 'vue'
import { activityGrid, activityYears, dayKey, projectsOnDay, type ActivityLog, type MapRange } from '../../domain/activityLog'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { plural, pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import InfoButton from '../ui/InfoButton.vue'

// The Activity map (ProjectsLibrary card, ticket 1321): the library's drawing as one bead a day, folded to a row of week
// beads or open as 53 or 54 week columns by 7 weekdays. Every day of the year shown is a bead, the days to come empty
// (ticket 1327). A log, never a streak: nothing here counts days in a row or asks to come back.
const props = defineProps<{
  log: ActivityLog
  /** Project names by id, for a bead's Tooltip; a Project no longer in the library is left out. */
  names: ReadonlyMap<string, string>
  open: boolean
  /** The day this device first ran the app: "Last year" starts its month until a year has passed (ticket 1327). */
  since?: string
  /** The picked day ("2026-12-07"), whose Projects the list shows. */
  day?: string
}>()

const emit = defineEmits<{
  'update:open': [open: boolean]
  'update:day': [day: string | undefined]
}>()

const { t, locale } = useI18n()

const today = computed(() => dayKey(Date.now()))
const range = ref<MapRange>('last-year')
const years = computed(() => activityYears(props.log))
// A year chip whose data is gone (an older year emptied by Undo) falls back to the last year.
const shown = computed<MapRange>(() => (range.value === 'last-year' || years.value.includes(range.value) ? range.value : 'last-year'))
const grid = computed(() => activityGrid(props.log, shown.value, today.value, props.since))
/** The folded heading counts the last year, whatever year the open map shows. */
const lastYearTotal = computed(() => (shown.value === 'last-year' ? grid.value.total : activityGrid(props.log, 'last-year', today.value, props.since).total))

const dayFormat = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
const monthFormat = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'short' }))
const weekdayFormat = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'short' }))
const at = (day: string) => new Date(`${day}T12:00:00`)
const weekdays = computed(() => Array.from({ length: 7 }, (_, row) => weekdayFormat.value.format(new Date(2024, 0, 1 + row, 12))))
const monthName = (month: number) => monthFormat.value.format(new Date(2024, month, 1, 12))

function tip(day: string, count: number): string {
  const words = dayFormat.value.format(at(day))
  if (count === 0) return fillBlanks(t.value.projects.activityNoDay, { day: words })
  const projects = projectsOnDay(props.log, day)
    .flatMap(([id]) => props.names.get(id) ?? [])
    .join(', ')
  const form = pluralForm(locale.value, count, t.value.projects.activityDay)
  // No Project of the library changed on it (all since deleted): just the count and the day.
  const optional = { count: groupThousands(count, locale.value) }
  return projects ? fillBlanks(form, { day: words, projects }, optional) : fillBlanks(form.replace(/ · \{projects\}$/, ''), { day: words }, optional)
}

/** A day pressed again lets go of it. */
const press = (day: string) => emit('update:day', props.day === day ? undefined : day)
</script>

<template>
  <section class="activity-map" :aria-label="t.projects.activityMap" :style="{ '--activity-weeks': grid.weeks.length }" data-testid="activity-map">
    <header class="activity-map__head">
      <h3 class="activity-map__title" data-wrap-ok data-testid="activity-heading">
        {{ lastYearTotal === 0 ? t.projects.activityEmpty : plural(locale, lastYearTotal, t.projects.activityChanged) }}
      </h3>
      <AppButton
        class="activity-map__toggle"
        variant="text"
        :icon="open ? 'chevron-up' : 'chevron-down'"
        :expanded="open"
        data-testid="activity-toggle"
        @click="emit('update:open', !open)"
      >
        {{ open ? t.projects.activityHide : t.projects.activityShow }}
      </AppButton>
    </header>

    <div v-if="!open" class="activity-map__weeks" aria-hidden="true" data-testid="activity-weeks">
      <span v-for="(week, column) in grid.weekLevels" :key="column" class="activity-map__bead" :data-level="week.level" />
    </div>

    <template v-else>
      <div class="activity-map__tools">
        <div class="activity-map__chips" role="group" :aria-label="t.projects.activityYears" data-testid="activity-years">
          <button type="button" class="ui-control activity-map__chip" :aria-pressed="shown === 'last-year'" data-testid="activity-year-last" @click="range = 'last-year'">
            {{ t.projects.activityLastYear }}
          </button>
          <button
            v-for="year in years"
            :key="year"
            type="button"
            class="ui-control activity-map__chip"
            :aria-pressed="shown === year"
            :data-testid="`activity-year-${year}`"
            @click="range = year"
          >
            {{ year }}
          </button>
        </div>
        <InfoButton :label="t.projects.activityMap" :body="t.projects.activityInfo" data-testid="activity-info" />
      </div>

      <div class="activity-map__grid" data-testid="activity-grid">
        <span v-for="{ column, month } in grid.months" :key="`m${column}`" class="activity-map__month" :style="{ gridColumn: column + 2 }">{{ monthName(month) }}</span>
        <span v-for="(name, row) in weekdays" :key="`w${row}`" class="activity-map__weekday" :style="{ gridRow: row + 2 }">{{ name }}</span>
        <template v-for="(week, column) in grid.weeks" :key="column">
          <div v-for="(cell, row) in week" :key="row" class="activity-map__cell" :style="{ gridColumn: column + 2, gridRow: row + 2 }">
            <span v-if="cell?.upcoming" class="activity-map__bead" :data-level="cell.level" :data-testid="`activity-day-${cell.day}`" />
            <AppTooltip v-else-if="cell" :name="tip(cell.day, cell.count)" :announce="false">
              <button
                type="button"
                class="activity-map__bead activity-map__day"
                :data-level="cell.level"
                :aria-pressed="day === cell.day"
                :aria-label="tip(cell.day, cell.count)"
                :data-testid="`activity-day-${cell.day}`"
                @click="press(cell.day)"
              />
            </AppTooltip>
          </div>
        </template>
      </div>

      <div class="activity-map__legend" aria-hidden="true">
        <span>{{ t.projects.activityLess }}</span>
        <span v-for="level in [0, 1, 2, 3, 4]" :key="level" class="activity-map__bead activity-map__key" :data-level="level" />
        <span>{{ t.projects.activityMore }}</span>
      </div>
    </template>
  </section>
</template>

<style scoped>
/* The map's panel (ProjectsLibrary card): `board`, `radius-md`, padding 8 10, the full width of the main column. */
.activity-map {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  box-sizing: border-box;
  padding: var(--space-8) var(--space-10);
  background: var(--board);
  border-radius: var(--radius-md);
}

.activity-map__head,
.activity-map__tools {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}

.activity-map__title {
  min-width: 0;
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.activity-map__toggle {
  margin-left: auto;
}

.activity-map__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.activity-map__chip {
  box-sizing: border-box;
  padding: var(--space-2) var(--space-10);
  font: var(--type-meta);
  color: var(--ink);
  background: none;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
  cursor: pointer;
}

.activity-map__chip[aria-pressed='true'] {
  color: var(--accent-strong);
  background: var(--elevated);
  border-color: var(--accent);
}

@media (hover: hover) {
  .activity-map__chip[aria-pressed='false']:hover {
    background: var(--hover-fill);
  }
}

/* A day is a bead, as the `bead` icon draws one: a body with 38% corners, 1px inside a `bead-seam` cell, its hole in the
 * middle in `bead-seam`, lit from the top left and darker toward its edge. A day with nothing is an empty bead. */
.activity-map__bead {
  --bead-color: var(--bead-empty);
  position: relative;
  display: block;
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  background: var(--bead-seam);
  border: 0;
  border-radius: var(--activity-bead-radius);
}

.activity-map__bead::before {
  content: '';
  position: absolute;
  inset: 1px;
  border-radius: var(--activity-bead-radius);
  background: radial-gradient(
    circle at 32% 28%,
    color-mix(in srgb, var(--bead-color) 70%, white),
    var(--bead-color) 45%,
    color-mix(in srgb, var(--bead-color) 70%, black) 100%
  );
}

.activity-map__bead::after {
  content: '';
  position: absolute;
  inset: 38%;
  background: var(--bead-seam);
  border-radius: var(--radius-full);
}

.activity-map__bead[data-level='1'] {
  --bead-color: var(--activity-bead-1);
}

.activity-map__bead[data-level='2'] {
  --bead-color: var(--activity-bead-2);
}

.activity-map__bead[data-level='3'] {
  --bead-color: var(--activity-bead-3);
}

.activity-map__bead[data-level='4'] {
  --bead-color: var(--activity-bead-4);
}

.activity-map__weeks {
  display: grid;
  grid-template-columns: repeat(var(--activity-weeks), minmax(0, 1fr));
}

.activity-map__grid {
  display: grid;
  grid-template-columns: auto repeat(var(--activity-weeks), minmax(0, 1fr));
  grid-template-rows: auto repeat(7, auto);
}

.activity-map__month,
.activity-map__weekday {
  font: var(--type-meta-tiny);
  color: var(--muted);
  white-space: nowrap;
}

.activity-map__month {
  grid-row: 1;
  overflow: visible;
}

.activity-map__weekday {
  grid-column: 1;
  align-self: center;
  padding-right: var(--space-6);
}

.activity-map__cell :deep(.app-tooltip) {
  display: block;
}

.activity-map__day {
  cursor: pointer;
}

.activity-map__day[aria-pressed='true'] {
  outline: 2px solid var(--focus-ring);
  outline-offset: 1px;
  z-index: 1;
}

.activity-map__day:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 1px;
}

.activity-map__legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-4);
  font: var(--type-meta-tiny);
  color: var(--muted);
}

.activity-map__key {
  width: var(--space-12);
}
</style>
