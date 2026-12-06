<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'

// A Project, library or Motif file dropped anywhere on the app goes to Import file (ticket 1313; ProjectsLibrary
// card, 2A Veil). Pictures are left to Convert image's drop; a drop a control has taken, or any while a dialog shows,
// is left alone.
const props = defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ file: [file: File] }>()

const { t } = useI18n()
const over = ref(false)

const isPicture = (file: { type: string }) => file.type.startsWith('image/')
const carriesFile = (transfer: DataTransfer | null) => [...(transfer?.items ?? [])].some((item) => item.kind === 'file' && !isPicture(item))

function onDragOver(event: DragEvent) {
  if (props.disabled || !carriesFile(event.dataTransfer)) return
  event.preventDefault()
  over.value = true
}

function onDragLeave(event: DragEvent) {
  // Leaving the window, not moving from one element to another.
  if (!event.relatedTarget) over.value = false
}

function onDrop(event: DragEvent) {
  over.value = false
  if (props.disabled || event.defaultPrevented) return
  const file = [...(event.dataTransfer?.files ?? [])].find((each) => !isPicture(each))
  if (!file) return
  event.preventDefault()
  emit('file', file)
}

onMounted(() => {
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
})
</script>

<template>
  <div class="import-drop" :class="{ 'import-drop--over': over && !disabled }" aria-hidden="true" data-testid="import-drop-overlay">
    <div class="import-drop__card">
      <AppIcon name="import" :size="34" />
      <span class="import-drop__title">{{ t.transfer.dropTitle }}</span>
      <span class="import-drop__line">{{ t.transfer.dropLine }}</span>
    </div>
  </div>
</template>

<style scoped>
/* The veil (ProjectsLibrary card): the window dims under the canvas color at 70%, a dashed accent frame 12px in from
 * its edge and one card in the middle. Only its opacity changes; nothing under it moves. */
.import-drop {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-modal) - 1);
  display: grid;
  place-items: center;
  pointer-events: none;
  background: color-mix(in srgb, var(--canvas) 70%, transparent);
  opacity: 0;
  visibility: hidden;
  transition:
    opacity var(--duration-fast) var(--ease-standard),
    visibility 0s linear var(--duration-fast);
}

.import-drop--over {
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}

.import-drop::before {
  position: absolute;
  inset: var(--space-12);
  content: '';
  border: 2px dashed var(--accent);
  border-radius: var(--radius-lg);
}

.import-drop__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-8);
  padding: var(--space-24) var(--space-32);
  color: var(--accent-strong);
  background: var(--elevated);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
}

.import-drop__title {
  font: var(--type-title);
  color: var(--ink);
}

.import-drop__line {
  font: var(--type-small);
  color: var(--muted);
}

@media (prefers-reduced-motion: reduce) {
  .import-drop {
    transition: none;
  }
}
</style>
