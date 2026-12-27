<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '../components/ui/AppIcon.vue'
import AppModal from '../components/ui/AppModal.vue'
import IconButton from '../components/ui/IconButton.vue'
import { useI18n } from '../i18n/useI18n'
import { enlargedScale } from './articlePage'

// The picture is drawn a second time in the dialog, at the size it has in the Article and then enlarged whole, so its
// pen circles, numbers and lines keep their places and widths to it.
defineProps<{
  title: string
  /** A drawing's sign stands beside it, or under it on a phone: over it, it would hide a bead. */
  drawing?: boolean
}>()

const { t } = useI18n()
const picture = ref<HTMLElement>()
const view = ref<HTMLElement>()
const open = ref(false)
const size = ref({ width: 0, height: 0 })
const scale = ref(1)
/** Wider or taller than the dialog has room for, so the keyboard has to reach it to scroll. */
const scrolls = ref(false)

function measure() {
  const [shown, box] = [picture.value, view.value]
  const dialog = box?.closest<HTMLElement>('[role="dialog"]')
  const scrim = dialog?.parentElement
  if (!shown || !box || !dialog || !scrim) return
  const edge = getComputedStyle(scrim)
  const room = {
    width: scrim.clientWidth - parseFloat(edge.paddingLeft) - parseFloat(edge.paddingRight) - (dialog.offsetWidth - box.offsetWidth),
    height: scrim.clientHeight - parseFloat(edge.paddingTop) - parseFloat(edge.paddingBottom) - (dialog.offsetHeight - box.offsetHeight),
  }
  size.value = { width: shown.offsetWidth, height: shown.offsetHeight }
  scale.value = enlargedScale(size.value, room, shown.querySelector('img')?.naturalWidth)
  scrolls.value = size.value.width * scale.value > room.width + 1 || size.value.height * scale.value > room.height + 1
}

async function enlarge(event: MouseEvent) {
  const box = picture.value!.getBoundingClientRect()
  open.value = true
  await nextTick()
  measure()
  await nextTick()
  const from = view.value
  if (!from) return
  // Where it was pressed stays in sight; a press from the keyboard has no place, and starts at the top left.
  from.scrollLeft = ((event.clientX - box.left) / box.width) * from.scrollWidth - from.clientWidth / 2
  from.scrollTop = ((event.clientY - box.top) / box.height) * from.scrollHeight - from.clientHeight / 2
}

onMounted(() => window.addEventListener('resize', measure))
onBeforeUnmount(() => window.removeEventListener('resize', measure))
</script>

<template>
  <button type="button" class="enlargeable" :class="{ 'enlargeable--drawing light-sheet': drawing }" :aria-label="t.academy.enlarge" aria-haspopup="dialog" data-testid="academy-enlarge" @click="enlarge">
    <span ref="picture" class="enlargeable__picture"><slot /></span>
    <span class="enlargeable__sign"><AppIcon name="zoom-in" :size="20" /></span>
  </button>
  <AppModal v-if="open" :title="title" size="picture" initial-focus="dialog" data-testid="academy-enlarged" @cancel="open = false">
    <template #header>
      <IconButton variant="plain" icon="close" :icon-size="20" :label="t.shell.close" data-testid="academy-enlarged-close" @click="open = false" />
    </template>
    <div ref="view" class="enlargeable__view" :class="{ 'enlargeable__view--scrolls': scrolls }" :tabindex="scrolls ? 0 : undefined" :role="scrolls ? 'group' : undefined" :aria-label="scrolls ? title : undefined">
      <div class="enlargeable__large" :class="{ 'enlargeable__large--drawing light-sheet': drawing }" :style="{ width: `${size.width}px`, height: `${size.height}px`, zoom: scale }" data-testid="academy-enlarged-picture"><slot /></div>
    </div>
  </AppModal>
</template>

<style scoped>
.enlargeable {
  position: relative;
  display: block;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-lg);
  cursor: zoom-in;
}

/* A drawing has no dark version: in every theme it lies on a light sheet, as wide as the column (HandDrawn card, Always light). */
.enlargeable--drawing {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  width: auto;
  min-width: 100%;
  max-width: none;
  padding: var(--space-16) 0;
  color: var(--ink);
  background: var(--page-ground);
}

.enlargeable:focus-visible,
.enlargeable__view:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.enlargeable__picture {
  display: block;
}

.enlargeable__sign {
  position: absolute;
  right: var(--space-8);
  bottom: var(--space-8);
  display: grid;
  place-items: center;
  width: var(--space-32);
  height: var(--space-32);
  color: var(--ink);
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
}

@container academy-article (max-width: 30rem) {
  .enlargeable--drawing .enlargeable__sign {
    position: sticky;
    align-self: flex-end;
    margin-top: var(--space-8);
  }
}

/* Only then: whole, it can be a fraction of a pixel taller than its room, and would show a scrollbar for it. */
.enlargeable__view--scrolls {
  overflow: auto;
  overscroll-behavior: contain;
}

.enlargeable__large {
  margin: 0 auto;
}

/* A drawing's light sheet, in every theme. In the light one it is the dialog's own ground. */
.enlargeable__large--drawing {
  --page-ground: var(--canvas);

  color: var(--ink);
  background: var(--page-ground);
  border-radius: var(--radius-lg);
}

/* A step's number stands half outside the picture, which the scroll would cut. */
.enlargeable__view--scrolls .enlargeable__large {
  padding: var(--space-16);
}
</style>
