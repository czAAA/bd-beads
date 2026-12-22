import { computed } from 'vue'
import { imageInputAccept } from '../../domain/imageConversion'
import { imageLimitsText } from '../../i18n/imageLimits'
import { useI18n } from '../../i18n/useI18n'
import { useMediaQuery } from '../ui/useMediaQuery'
import type { ConvertImageWizard } from './useConvertImageWizard'

/** One way in wherever the converter's file inputs stand. Take photo is offered where a finger is the main pointer. */
export function useConvertFileInput(wizard: ConvertImageWizard) {
  const { t, locale } = useI18n()
  return {
    accept: imageInputAccept(),
    touch: useMediaQuery('(pointer: coarse)'),
    error: computed(() => (wizard.rejection.value ? imageLimitsText(locale.value, t.value.convertImage.errors[wizard.rejection.value]) : undefined)),
    async onFileChange(event: Event) {
      const input = event.target as HTMLInputElement
      const file = input.files?.[0]
      try {
        if (file) await wizard.setFile(file)
      } finally {
        // Clear the input so picking the same file again still counts as a change.
        input.value = ''
      }
    },
  }
}
