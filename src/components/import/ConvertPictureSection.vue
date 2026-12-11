<script setup lang="ts">
import { computed, ref } from 'vue'
import { useConvertFileInput } from '../../composables/import/useConvertFileInput'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useMiddleCut } from '../../composables/ui/useMiddleCut'
import { fillBlanks } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import AppMenuItem from '../ui/AppMenuItem.vue'
import AppMessage from '../ui/AppMessage.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import MenuButton from '../ui/MenuButton.vue'
import FileButton from '../ui/form/FileButton.vue'

// The picture on the first two steps' panels (ConvertImage card D1, ticket 1353): the file's name and size, and Replace
// (Choose file, Paste, Take photo on touch).
const emit = defineEmits<{ paste: [] }>()

const { t } = useI18n()
const wizard = useConvertImageWizardState()
const { accept, touch, error, onFileChange } = useConvertFileInput(wizard)
const words = computed(() => t.value.convertImage.wizard)

const replaceEl = ref<HTMLElement>()
/** Replace's Choose file and Take photo open the pickers of the file inputs kept beside the menu. */
const pick = (testid: string) => replaceEl.value?.querySelector<HTMLInputElement>(`input[data-testid="${testid}"]`)?.click()

/** The picture's own size, also when it was read smaller (ticket 0931). */
const size = computed(() => {
  const own = wizard.pictureSize.value
  return own ? fillBlanks(words.value.pictureSize, { width: own.width, height: own.height }) : ''
})
/** The file's name, on a line of its own under the label (ticket 0929): cut in the middle when long, whole in its Tooltip. */
const fileName = computed(() => wizard.fileName.value)
const nameLine = ref<HTMLElement>()
const name = useMiddleCut(nameLine, () => fileName.value)
const replaceItems = computed(() => [words.value.chooseFile, words.value.paste, ...(touch.value ? [words.value.takePhoto] : [])])
</script>

<template>
  <div class="convert-picture" data-testid="convert-picture">
    <div class="convert-picture__head">
      <span class="convert-step__label">{{ words.pictureLabel }}</span>
      <div ref="nameLine" class="convert-picture__name-line">
        <component :is="name.cut.value ? AppTooltip : 'span'" v-bind="name.cut.value ? { name: fileName, announce: false } : {}">
          <span class="convert-picture__name" data-user-text data-testid="convert-file-name" :aria-hidden="name.cut.value || undefined">{{ name.shown.value }}</span>
          <span v-if="name.cut.value" class="convert-picture__whole">{{ fileName }}</span>
        </component>
      </div>
    </div>

    <div class="convert-picture__set">
      <span class="convert-picture__size" data-testid="convert-picture-size">{{ size }}</span>
      <span ref="replaceEl" class="convert-picture__menus">
        <MenuButton :label="words.replace" :items="replaceItems" variant="in-box" align="end" data-testid="convert-replace">
          <AppMenuItem icon="import" data-testid="convert-replace-file" @select="pick('convert-replace-input')">{{ words.chooseFile }}</AppMenuItem>
          <AppMenuItem icon="paste" data-testid="convert-replace-paste" @select="emit('paste')">{{ words.paste }}</AppMenuItem>
          <AppMenuItem v-if="touch" icon="camera" data-testid="convert-replace-photo" @select="pick('convert-replace-photo-input')">{{ words.takePhoto }}</AppMenuItem>
        </MenuButton>
        <span class="convert-picture__inputs" hidden>
          <FileButton :label="words.chooseFile" :accept="accept" tabindex="-1" data-testid="convert-replace-input" @change="onFileChange" />
          <FileButton v-if="touch" :label="words.takePhoto" :accept="accept" capture="environment" tabindex="-1" data-testid="convert-replace-photo-input" @change="onFileChange" />
        </span>
      </span>
    </div>

    <AppMessage v-if="error" tone="danger" placement="notice" :closable="false" data-testid="convert-image-error">{{ error }}</AppMessage>
  </div>
</template>

<style scoped>
.convert-picture {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

/* The label with the file's name right under it, as a label and its value. */
.convert-picture__head {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.convert-picture__set {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  min-width: 0;
}

/* One line, never wider than the panel: a long name is cut in the middle to fit it (useMiddleCut). */
.convert-picture__name-line {
  position: relative;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  font: var(--type-control);
  color: var(--ink);
}

/* The whole name, for a screen reader, while the line shows it cut. */
.convert-picture__whole {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

/* The size never breaks inside its number. */
.convert-picture__size {
  white-space: nowrap;
  font: var(--type-meta);
  color: var(--muted);
}

.convert-picture__menus {
  display: flex;
  flex: none;
  gap: var(--space-4);
}

/* The file inputs Replace's items open: kept, not shown. */
.convert-picture__inputs {
  display: none;
}
</style>
