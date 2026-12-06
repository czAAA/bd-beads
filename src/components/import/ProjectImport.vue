<script setup lang="ts">
import { useId } from 'vue'
import { projectFileAccept } from '../../composables/import/readImportedFile'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'

withDefaults(
  defineProps<{
    // Icons only, each name kept as tooltip and accessible name: the Menu's look and the empty canvas's (ticket 142;
    // `writing.md`, Fitting longer text).
    compact?: boolean
    /** A second, simultaneously-mounted instance (the Menu's, alongside the empty canvas's) needs its own
     * testids. */
    testidPrefix?: string
    /** Shown at the right of the button (the file type, in a panel's row). */
    value?: string
    /** A card of the empty library (ticket 1314): the icon over the name and this line. */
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
  /** The picked file, for Import file's one handler to read (ticket 1313): its toast says where it landed. */
  file: [file: File]
}>()

const fileInputId = useId()

const { t } = useI18n()
const importFile = controlAction('import-file')
const accept = projectFileAccept()

function onImportFile(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  // Clear the input so re-picking the same file still counts as a change.
  input.value = ''
  if (file) emit('file', file)
}
</script>

<template>
  <!--
    Import file's control (tickets 117, 142, 169, 1313): a file picked, handed to its one handler. It is a text button (Button card) that is a label around a visually hidden file input, so the browser's own
    file picker opens from it, and keyboard focus on the input shows on the label. Icon-only (`compact`) wraps the
    same label in the design system's own Tooltip instead of a native `title`, so its background matches every other
    icon control's.
  -->
  <AppTooltip v-if="compact" :name="importFile.name(t)" :body="importFile.body?.(t)" :announce="false">
    <label class="project-import__button project-import__button--compact" :for="fileInputId">
      <input
        :id="fileInputId"
        type="file"
        class="project-import__input"
        :data-testid="`${testidPrefix}import-file`"
        :aria-label="t.transfer.importLabel"
        :accept="accept"
        @change="onImportFile"
      />
      <AppIcon name="import" :size="15" />
    </label>
  </AppTooltip>
  <label v-else-if="detail" class="project-import__card" :for="fileInputId" data-wrap-ok>
    <input
      :id="fileInputId"
      type="file"
      class="project-import__input"
      :data-testid="`${testidPrefix}import-file`"
      :accept="accept"
      @change="onImportFile"
    />
    <span class="project-import__card-icon" aria-hidden="true"><AppIcon name="import" :size="20" /></span>
    <span class="project-import__card-name">{{ importFile.name(t) }}</span>
    <span class="project-import__card-detail">{{ detail }}</span>
  </label>
  <AppTooltip v-else :name="importFile.name(t)" :body="importFile.body?.(t)" :announce="false">
    <label class="project-import__button" :for="fileInputId">
      <input
        :id="fileInputId"
        type="file"
        class="project-import__input"
        :data-testid="`${testidPrefix}import-file`"
        :accept="accept"
        @change="onImportFile"
      />
      <AppIcon name="import" :size="15" />
      <span class="project-import__label">{{ t.transfer.importLabel }}</span>
      <span v-if="value" class="project-import__value">{{ value }}</span>
    </label>
  </AppTooltip>
</template>

<style scoped>
/* A text button (Button card) on a label: no fill or border, padding 0 6, hover fill with a fine pointer. */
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

/* The empty library's card (ProjectsLibrary card): the same look as its New Project and Convert image cards. */
.project-import__card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-8);
  box-sizing: border-box;
  height: 100%;
  padding: var(--space-16);
  color: var(--ink);
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  cursor: pointer;
}

.project-import__card:has(:focus-visible) {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.project-import__card-icon {
  display: grid;
  place-items: center;
  width: var(--library-dot-size);
  height: var(--library-dot-size);
  color: var(--on-accent);
  background: var(--accent);
  border-radius: var(--radius-full);
}

.project-import__card-name {
  font: var(--type-control);
}

.project-import__card-detail {
  font: var(--type-small);
  color: var(--muted);
}

@media (hover: hover) {
  .project-import__card:hover {
    border-color: var(--muted);
  }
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
