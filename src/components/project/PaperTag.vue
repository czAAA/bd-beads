<script setup lang="ts">
import AppTooltip from '../ui/AppTooltip.vue'

// The paper tag of the Projects library (spec 1284; Shelf card): a card with a cut, holed top-right corner, the whole of
// it one button under its own controls. `refused` keeps the press from doing anything and says why on hover or tap.
const props = defineProps<{
  /** The press's accessible name: the words the tag shows. */
  label: string
  pressTestid: string
  /** The open Project: a 2px accent edge, said as pressed. */
  active?: boolean
  refused?: { name: string; body: string }
}>()
const emit = defineEmits<{ press: [] }>()

function onPress() {
  if (!props.refused) emit('press')
}
</script>

<template>
  <div class="paper-tag" :class="{ 'paper-tag--active': active, 'paper-tag--refused': refused }">
    <component :is="refused ? AppTooltip : 'span'" v-bind="refused ? { name: refused.name, disabled: true, disabledBody: refused.body, announce: false } : {}" class="paper-tag__under">
      <button
        type="button"
        class="ui-control paper-tag__press"
        :data-testid="pressTestid"
        :aria-label="label"
        :aria-pressed="active"
        :aria-disabled="refused ? 'true' : undefined"
        @click="onPress"
      />
    </component>
    <slot />
  </div>
</template>

<style scoped>
.paper-tag {
  --paper-tag-edge: 1px;
  --paper-tag-edge-color: var(--line-strong);
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  background: var(--elevated);
  border: var(--paper-tag-edge) solid var(--paper-tag-edge-color);
  border-radius: var(--radius-lg) 0 var(--radius-lg) var(--radius-lg);
  clip-path: polygon(0 0, calc(100% - var(--paper-tag-cut)) 0, 100% var(--paper-tag-cut), 100% 100%, 0 100%);
}

.paper-tag--active {
  --paper-tag-edge: 2px;
  --paper-tag-edge-color: var(--accent);
}

/* The cut's own edge: the diagonal of the corner square. */
.paper-tag::after {
  content: '';
  position: absolute;
  top: calc(-1 * var(--paper-tag-edge));
  right: calc(-1 * var(--paper-tag-edge));
  width: var(--paper-tag-cut);
  height: var(--paper-tag-cut);
  background: linear-gradient(
    to bottom left,
    transparent calc(50% - 0.5px),
    var(--paper-tag-edge-color) calc(50% - 0.5px),
    var(--paper-tag-edge-color) calc(50% + var(--paper-tag-edge)),
    transparent calc(50% + var(--paper-tag-edge))
  );
  pointer-events: none;
}

/* The hole, the panel showing through. */
.paper-tag::before {
  content: '';
  position: absolute;
  top: calc(var(--paper-tag-hole-inset) - var(--paper-tag-hole) / 2);
  right: calc(var(--paper-tag-hole-inset) - var(--paper-tag-hole) / 2);
  box-sizing: border-box;
  width: var(--paper-tag-hole);
  height: var(--paper-tag-hole);
  background: var(--overlay-fill);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-full);
  pointer-events: none;
}

.paper-tag__under,
.paper-tag > :deep(.app-tooltip) {
  position: absolute;
  inset: 0;
  display: flex;
}

.paper-tag__press {
  flex: 1;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
}

@media (hover: hover) {
  .paper-tag__press:hover:not([aria-disabled='true']) {
    background: var(--hover-fill);
  }
}

.paper-tag__press[aria-disabled='true'] {
  cursor: default;
}

.paper-tag__press:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: calc(-1 * var(--focus-width) - var(--focus-offset));
}
</style>
