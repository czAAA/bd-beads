import { computed } from 'vue'
import { useConvertImageWizardState } from './useConvertImageWizard'
import { useConvertColorsReach } from './useConvertColorsReach'
import { catalogName } from '../../domain/palette'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { MIN_IMAGE_COLORS } from '../../domain/imageConversion'
import { plural, pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'

/** What the Colors slider and the lines under it read (DS-2), on the Colors step. */
export function useConvertColorsReadings() {
  const { t, locale } = useI18n()
  const wizard = useConvertImageWizardState()
  const words = computed(() => t.value.convertImage.wizard)

  /** The Colors slider's end (DS-2, ticket 0904): what is woven; a larger count is typed in the neighbours' card. */
  const COLORS_SLIDER_END = 40
  const colorsEnd = computed(() => Math.min(COLORS_SLIDER_END, wizard.colorsMax.value))
  /** The Colors slider's marks (DS-2), on the doubling scale. */
  const COLORS_MARKS = [5, 10, 20]
  const colorsMarks = computed(() =>
    COLORS_MARKS.filter((value) => value > MIN_IMAGE_COLORS && value < colorsEnd.value).map((value) => ({ value, label: String(value) })),
  )
  /** The most Finishes the line under Colors names; more are counted (DS-2). */
  const NAMED_FINISHES = 3
  /** Under Colors, where they are matched (DS-1): the catalog's real beads, or the picture's own. */
  const matchedLine = computed(() => {
    const source = wizard.source.value
    if (source === 'exact') return words.value.matchedExact
    const bead = catalogName(source).toLocaleLowerCase(locale.value)
    const on = wizard.finishesApplied.value
    // With Finishes on (ticket 0901, DS-2): their names, or past three their count, so the line stays two lines at most.
    if (on.length > NAMED_FINISHES) return fillBlanks(pluralForm(locale.value, on.length, words.value.finish.matchedMany), { bead }, { count: on.length })
    if (on.length > 0) {
      const names = on.map((finish) => t.value.palette.beadColors.finishes[finish].toLocaleLowerCase(locale.value))
      return fillBlanks(words.value.finish.matched, { bead, finishes: names.join(words.value.finish.separator) })
    }
    return fillBlanks(words.value.matchedBead, { bead })
  })
  /** The Colors value: the count, or with fewer found than asked both numbers, "12 → 7" (tickets 0928, 1253). */
  const colorsValue = computed(() => colorsReading(words.value.fewerFound.short))
  /** What the value says to a screen reader: with fewer found than asked, "12 asked · 7 found". */
  const colorsValueText = computed(() => colorsReading(words.value.fewerFound.asked))
  function colorsReading(fewer: string) {
    const asked = wizard.maxColors.value
    const found = wizard.foundColorCount.value
    if (found >= asked) return plural(locale.value, asked, words.value.colorsCount)
    return fillBlanks(fewer, { asked: groupThousands(asked, locale.value), found: groupThousands(found, locale.value) })
  }
  /** The last count that changes the beads (ticket 0928): the track is accent only up to it. */
  const colorsReach = useConvertColorsReach({ count: wizard.maxColors, found: wizard.foundColorCount, beadsAt: wizard.beadsAtColors, beadsShown: wizard.beadsShown })
  /** "40+" where the picture has more colors than the slider reaches, else "max 9" (DS-2). */
  const colorsMaxLabel = computed(() =>
    wizard.colorsMax.value > colorsEnd.value
      ? fillBlanks(words.value.neighbours.pastEnd, { value: colorsEnd.value })
      : fillBlanks(words.value.maxLabel, { value: groupThousands(wizard.colorsMax.value, locale.value) }),
  )

  /** Under Exact a color is not a bead to buy, so the slider's Info says what it is instead (tickets 0863, 0894). */
  const colorsInfo = computed(() => {
    const exact = wizard.source.value === 'exact'
    const capped = wizard.colorsCapped.value
    const hint = exact ? (capped ? words.value.colorsHintExactCapped : words.value.colorsHintExact) : capped ? words.value.colorsHintCapped : words.value.colorsHint
    return { label: fillBlanks(words.value.whatDoes, { name: words.value.colorsLabel }), body: fillBlanks(hint, { n: groupThousands(wizard.colorsMax.value, locale.value) }) }
  })

  /** Why fewer colors come out than asked: too few codes in the Finishes on (ticket 0901), else the picture has no more
   * to give in the catalog matched to (ticket 0928); none under Exact, whose colors are the picture's own. */
  const fewerLine = computed(() => {
    const source = wizard.source.value
    const colors = plural(locale.value, wizard.usedColorCount.value, words.value.colorsCount)
    const finish = words.value.finish
    if (wizard.finishesShort.value) return fillBlanks(finish.colorsShort, { colors, codes: plural(locale.value, wizard.codesLeft.value, finish.codesLeft) })
    if (source === 'exact' || wizard.foundColorCount.value >= wizard.maxColors.value) return undefined
    return fillBlanks(words.value.fewerFound.allGiven, { colors, bead: catalogName(source) })
  })

  return { colorsInfo, fewerLine, colorsEnd, colorsMarks, matchedLine, colorsValue, colorsValueText, colorsReach, colorsMaxLabel }
}
