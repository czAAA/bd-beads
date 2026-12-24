<script setup lang="ts">
import { useId } from 'vue'
import { projectFileAccept } from '../../composables/import/readImportedFile'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import LibraryCard from '../project/LibraryCard.vue'

withDefaults(
  defineProps<{
    // Icons only, each name kept as tooltip and accessible name.
    compact?: boolean
    /** For a second instance mounted at the same time (the Menu's, alongside the empty canvas's). */
    testidPrefix?: string
    value?: string
    detail?: string
  }>(),
  {
    detail: undefined,
    compact: false,
    testidPrefix: '',
    value: undefined,
  },
)

const emit = defineEmits<{
  files: [files: File[]]
}>()

const fileInputId = useId()

const { t } = useI18n()
const importFile = controlAction('import-file')
const accept = projectFileAccept()

function onImportFiles(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  // Clear the input so re-picking the same files still counts as a change.
  input.value = ''
  if (files.length > 0) emit('files', files)
}
</script>

<template>
  <!-- A label around a visually hidden file input, so the browser's own file picker opens from it, and keyboard
       focus on the input shows on the label. -->
  <AppTooltip v-if="compact" :name="importFile.name(t)" :body="importFile.body?.(t)" :announce="false">
    <label class="project-import__button project-import__button--compact" :for="fileInputId">
      <input
        :id="fileInputId"
        type="file"
        multiple
        class="project-import__input"
        :data-testid="`${testidPrefix}import-file`"
        :aria-label="t.transfer.importLabel"
        :accept="accept"
        @change="onImportFiles"
      />
      <AppIcon name="import" :size="15" />
    </label>
  </AppTooltip>
  <LibraryCard v-else-if="detail" icon="import" :name="importFile.name(t)" :detail="detail" :html-for="fileInputId">
    <input
      :id="fileInputId"
      type="file"
      multiple
      class="project-import__input"
      :data-testid="`${testidPrefix}import-file`"
      :accept="accept"
      @change="onImportFiles"
    />
  </LibraryCard>
  <AppTooltip v-else :name="importFile.name(t)" :body="importFile.body?.(t)" :announce="false">
    <label class="project-import__button" :for="fileInputId">
      <input
        :id="fileInputId"
        type="file"
        multiple
        class="project-import__input"
        :data-testid="`${testidPrefix}import-file`"
        :accept="accept"
        @change="onImportFiles"
      />
      <AppIcon name="import" :size="15" />
      <span class="project-import__label">{{ t.transfer.importLabel }}</span>
      <span v-if="value" class="project-import__value">{{ value }}</span>
    </label>
  </AppTooltip>
</template>

<style scoped>
.project-import__button {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  height: var(--control-height);
  margin: 0;
  padding: 0 var(--space-6);
  font: var(--type-control);
  color: var(--ink);
  white-space: nowrap;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    transform var(--duration-instant) var(--ease-standard);
}

.project-import__button--compact {
  justify-content: center;
  width: var(--control-height);
  padding: 0;
}

@media (hover: hover) {
  .project-import__button:hover {
    background: var(--hover-fill);
  }
}

.project-import__button:active {
  background: var(--press-fill);
  transform: scale(var(--press-scale));
}

.project-import__label {
  flex: 1 1 auto;
  text-align: left;
}

.project-import__value {
  flex: none;
  margin-left: auto;
  font: var(--type-meta);
  color: var(--muted);
}

/* Visually hidden, not display: none, so it stays focusable and reachable by keyboard and screen reader. */
.project-import__input {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.project-import__button:has(:focus-visible) {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

@media (prefers-reduced-motion: reduce) {
  .project-import__button:active {
    transform: none;
  }
}
</style>
