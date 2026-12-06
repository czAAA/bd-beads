<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import type { Project } from '../../domain/project'
import type { Motif } from '../../domain/shelf'
import { fillBlanks } from '../../domain/fillBlanks'
import { importedPictures, importProjects, whyNotOpened, type UnopenedFile } from '../../domain/projectFile'
import { projectFileAccept, readImportedFile } from '../../composables/import/readImportedFile'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'

const props = withDefaults(
  defineProps<{
    /** Every Project saved on this device, sealed ones too (ticket 0716): their ids, for spotting import collisions. */
    projects: readonly Pick<Project, 'id'>[]
    // Icons only, each name kept as tooltip and accessible name: the Menu's look and the empty canvas's (ticket 142;
    // `writing.md`, Fitting longer text).
    compact?: boolean
    /** A second, simultaneously-mounted instance (the Menu's, alongside the empty canvas's) needs its own
     * testids. */
    testidPrefix?: string
    /** Shown at the right of the button (the file type, in a panel's row). */
    value?: string
  }>(),
  {
    compact: false,
    testidPrefix: '',
    value: undefined,
  },
)

const emit = defineEmits<{
  /** The Projects a file turned out to hold, ready to be saved locally, already given fresh ids where they collided,
   * and their reference images' pictures by those ids (ticket 0790). */
  import: [projects: Project[], pictures: ReadonlyMap<string, Blob>, shelf: Motif[], motifFile: boolean]
}>()

const fileInputId = useId()

const { t } = useI18n()
const importFile = controlAction('import-file')

const importedCount = ref<number | null>(null)
/** Why the last file didn't open, if it didn't: each says what to do instead (ticket 0859). */
const failure = ref<UnopenedFile>()
const failureText = computed(() => {
  const { transfer } = t.value
  return failure.value && { picture: transfer.pictureFile, damaged: transfer.damagedFile, 'not-project': transfer.notProjectFile }[failure.value]
})
const accept = projectFileAccept()

async function onImportFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) {
    return
  }

  importedCount.value = null
  failure.value = undefined

  let read: { added: Project[]; pictures: ReadonlyMap<string, Blob>; shelf: Motif[]; motifFile: boolean }
  try {
    const contents = await readImportedFile(file)
    const added = importProjects(contents.projects, props.projects, fillBlanks(t.value.form.unnamedProject, { number: 1 }))
    read = { added, pictures: importedPictures(contents.projects, added, contents.pictures), shelf: contents.shelf, motifFile: contents.motifFile }
  } catch {
    // Only a file that didn't read is blamed: what the app does with the Projects is no fault of the file.
    failure.value = whyNotOpened(file)
    return
  } finally {
    // Clear the input so re-picking the same file still counts as a change.
    input.value = ''
  }
  importedCount.value = read.motifFile ? null : read.added.length
  emit('import', read.added, read.pictures, read.shelf, read.motifFile)
}

</script>

<template>
  <!--
    The Import control and its outcome (tickets 117, 142, 169): from a Project file. It is a text button (Button card) that is a label around a visually hidden file input, so the browser's own
    file picker opens from it, and keyboard focus on the input shows on the label. Icon-only (`compact`) wraps the
    same label in the design system's own Tooltip instead of a native `title`, so its background matches every other
    icon control's. A fragment, so the control and its one-line result sit in the header's own row.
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

  <!--
    A line of its own under the control, no shadow and no close (ImportResult card); role="status" / "alert" so it
    is announced as it appears, since the file picker has already closed by then. The Menu panel stays open after an
    import so this is where the person reads the result (ticket 523).
  -->
  <p v-if="importedCount !== null" class="project-import__result" role="status" data-testid="import-result">
    {{ t.transfer.importedLabel }}: {{ importedCount }}
  </p>
  <p v-if="failureText" class="project-import__error" role="alert" data-testid="import-error">
    <AppIcon name="warning" :size="16" />{{ failureText }}
  </p>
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

/* On a line of its own under the control, wrapping (ticket 0859): an error says what to do, in a sentence or two. */
.project-import__result,
.project-import__error {
  display: flex;
  flex: 1 0 100%;
  align-items: flex-start;
  gap: var(--space-6);
  margin: 0;
  font: var(--type-body);
  color: var(--body);
}

.project-import__error :deep(svg) {
  flex: none;
  margin-top: var(--space-2);
}

.project-import__error {
  color: var(--danger);
}

@media (prefers-reduced-motion: reduce) {
  .project-import__button:active {
    transform: none;
  }
}
</style>
