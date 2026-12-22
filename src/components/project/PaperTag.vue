<script setup lang="ts">
defineProps<{
  /** The words the tag shows. */
  label: string
  pressTestid: string
  active?: boolean
}>()
const emit = defineEmits<{ press: [] }>()

/** A press on anything that isn't itself a control (a Tooltip's wrapper takes the press from the button behind it,
 * the icons, the gaps) opens the tag too. */
function onTagClick(event: MouseEvent) {
  if ((event.target as Element).closest('button, input, textarea, select, form, a, [role="menu"], [role="menuitem"]')) return
  emit('press')
}
</script>

<template>
  <div class="paper-tag" :class="{ 'paper-tag--active': active }" @click="onTagClick">
    <button type="button" class="ui-control paper-tag__press" :data-testid="pressTestid" :aria-label="label" :aria-pressed="active" @click="emit('press')" />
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

.paper-tag__press {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
}

@media (hover: hover) {
  .paper-tag__press:hover {
    background: var(--hover-fill);
  }
}

.paper-tag__press:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: calc(-1 * var(--focus-width) - var(--focus-offset));
}
</style>
