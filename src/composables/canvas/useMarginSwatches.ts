import { computed } from 'vue'
import type { Layered } from '../../domain/layerRecord'
import { fillBlanks } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { useBackgroundSwatches } from './useBackgroundSwatches'

/** Auto first, split into the Canvas's own Background and the margin color. */
export function useMarginSwatches(project: () => Layered | undefined) {
  const { t } = useI18n()
  const canvas = useCanvasBackground(project)
  const margin = canvas.margin
  const words = computed(() => t.value.frame.margin)
  const canvasColor = computed(() => canvas.background.value?.color)
  return useBackgroundSwatches(margin, {
    auto: {
      swatch: computed(() => ({ color: margin.auto.value, split: canvasColor.value, name: words.value.auto, label: words.value.autoLabel })),
      choose: () => margin.setChoice('auto'),
    },
    canvasColor: { color: canvasColor, label: (color) => fillBlanks(words.value.canvasColorLabel, { color }) },
  })
}
