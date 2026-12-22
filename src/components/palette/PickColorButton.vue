<script setup lang="ts">
import { controlAction } from '../../composables/shell/controlRegistry'
import { useColorPick } from '../../composables/tools/usePalette'
import IconButton from '../ui/IconButton.vue'
import { useClosePopoverOnPick } from '../shell/pickContext'

defineProps<{ disabled?: boolean }>()
const colorPick = useColorPick()
const closePanel = useClosePopoverOnPick()
const action = controlAction('pick-color')

function onClick() {
  const arming = !colorPick!.picking.value
  colorPick!.toggle()
  if (arming) closePanel()
}
</script>

<template>
  <IconButton
    v-if="colorPick"
    variant="toolbox"
    size="lg"
    :icon-size="22"
    :action="action"
    :deps="{}"
    :pressed="colorPick.picking.value"
    :disabled="disabled"
    data-testid="pick-color-button"
    @click="onClick"
  />
</template>
