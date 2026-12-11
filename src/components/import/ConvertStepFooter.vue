<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { CONVERT_STEPS, type ConvertStep } from '../../composables/import/useConvertSteps'
import { useElementSize } from '../../composables/ui/useElementSize'
import { blankParts } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'

// The bar of steps under Convert image (StepFooter card, ticket 1353): numbered circles on a line that fills as steps
// are done, then Back and Next, on the last step Convert with where the beads go. On a phone it is two rows.
const props = defineProps<{ phone: boolean }>()
const emit = defineEmits<{ convert: [] }>()

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const steps = computed(() => words.value.steps)
const has = computed(() => wizard.hasPicture.value)
const last = computed(() => wizard.stepIndex.value === CONVERT_STEPS.length - 1)

const chips = computed(() =>
  CONVERT_STEPS.map((step: ConvertStep, at) => {
    const current = step === wizard.step.value
    const shut = !wizard.canGoTo(step)
    const done = !current && !shut && wizard.visitedSteps.value.has(step)
    const state = current ? 'current' : shut ? 'shut' : done ? 'done' : 'ahead'
    // The line fills up to the current step, and up to any done one past it.
    const filled = done || at <= wizard.stepIndex.value
    return { step, number: at + 1, current, shut, done, filled, state, name: steps.value.names[step], line: steps.value.lines[step] }
  }),
)

/** The line beside the buttons: where the beads go on the last step, or why Next is off before a picture. */
const note = computed(() => {
  if (!has.value) return [{ text: words.value.addPictureFirst, value: false }]
  if (!last.value) return undefined
  const name = wizard.projectName.value
  return wizard.addsToCanvas ? blankParts(steps.value.addsTo, { project: name }) : blankParts(steps.value.newProject, { name })
})

// Names are measured, not counted: where the row doesn't fit with them, every step shows its number only.
const rootEl = ref<HTMLElement>()
const { width } = useElementSize(rootEl, { box: 'border-box' })
const numbersOnly = ref(false)
watch(
  [width, locale, () => props.phone, note, wizard.step],
  async () => {
    numbersOnly.value = false
    await nextTick()
    const root = rootEl.value
    if (root && root.scrollWidth > root.clientWidth) numbersOnly.value = true
  },
  { immediate: true, flush: 'post' },
)
</script>

<template>
  <div ref="rootEl" class="step-footer" :class="{ 'step-footer--phone': phone, 'step-footer--numbers': phone || numbersOnly }" data-testid="convert-step-footer">
    <ol class="step-footer__steps">
      <li v-for="chip in chips" :key="chip.step" class="step-footer__item" :class="{ 'step-footer__item--filled': chip.filled }">
        <span v-if="chip.number > 1" class="step-footer__link" aria-hidden="true" />
        <AppTooltip :name="chip.name" :body="chip.line" :disabled="chip.shut" :disabled-body="words.addPictureFirst" placement="top" :announce="false">
          <button
            type="button"
            class="ui-control step-footer__step"
            :class="`step-footer__step--${chip.state}`"
            :aria-label="`${chip.number} · ${chip.name}`"
            :aria-current="chip.current ? 'step' : undefined"
            :aria-disabled="chip.shut || undefined"
            :data-testid="`convert-step-${chip.step}`"
            @click="wizard.goToStep(chip.step)"
          >
            <span class="step-footer__circle">
              <AppIcon v-if="chip.done" name="check" :size="12" />
              <template v-else>{{ chip.number }}</template>
            </span>
            <span class="step-footer__name">{{ chip.name }}</span>
          </button>
        </AppTooltip>
      </li>
    </ol>
    <p v-if="note" class="step-footer__note" :class="{ 'step-footer__note--reason': !has }" data-testid="convert-step-note">
      <template v-for="(part, at) in note" :key="at">
        <b v-if="part.value">{{ part.text }}</b>
        <template v-else>{{ part.text }}</template>
      </template>
    </p>
    <div class="step-footer__buttons">
      <AppButton variant="text" size="sm" icon="arrow-left" :disabled="wizard.stepIndex.value === 0" data-testid="convert-back" @click="wizard.backStep">{{ steps.back }}</AppButton>
      <AppButton
        v-if="last"
        variant="primary"
        size="sm"
        :disabled="!has || wizard.reading.value || wizard.reducing.value"
        :disabled-body="words.addPictureFirst"
        :label="steps.convert"
        data-testid="convert-image-create"
        @click="emit('convert')"
      >
        {{ steps.convert }}
      </AppButton>
      <AppButton
        v-else
        variant="primary"
        size="sm"
        trailing-icon="arrow-right"
        :disabled="!has"
        :disabled-body="words.addPictureFirst"
        :label="steps.next"
        data-testid="convert-next"
        @click="wizard.nextStep"
      >
        {{ steps.next }}
      </AppButton>
    </div>
  </div>
</template>

<style scoped>
.step-footer {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-12);
  box-sizing: border-box;
  min-width: 0;
  min-height: var(--convert-step-foot-height);
  padding: 0 var(--space-24) env(safe-area-inset-bottom);
  overflow: hidden;
  background: var(--canvas);
  border-top: 1px solid var(--panel-rule);
}

.step-footer__steps {
  display: flex;
  flex: 1 0 auto;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* A step with the line up to it: the line takes the free width. */
.step-footer__item {
  display: flex;
  flex: 1 0 auto;
  align-items: center;
}

.step-footer__item:first-child {
  flex-grow: 0;
}

.step-footer__link {
  position: relative;
  flex: 1 0 var(--space-8);
  height: var(--convert-step-link);
  margin: 0 var(--space-6);
  background: var(--line-soft);
}

/* The fill grows along the line as the step is reached. */
.step-footer__link::after {
  position: absolute;
  inset: 0;
  content: '';
  background: var(--accent-2);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--duration-base) var(--ease-standard);
}

.step-footer__item--filled .step-footer__link::after {
  transform: scaleX(1);
}

.step-footer__step {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--space-32);
  padding: var(--space-4);
  font: var(--type-meta);
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-md);
}

.step-footer__circle {
  display: grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: var(--space-24);
  height: var(--space-24);
  font: var(--type-meta-small);
  border: 2px solid var(--line);
  border-radius: var(--radius-full);
}

.step-footer__name {
  white-space: nowrap;
}

.step-footer__step--done .step-footer__circle,
.step-footer__step--current .step-footer__circle {
  color: var(--on-accent);
  background: var(--accent-2);
  border-color: var(--accent-2);
}

.step-footer__step--current {
  font-weight: 500;
  color: var(--ink);
  cursor: default;
}

.step-footer__step--current .step-footer__circle {
  outline: 2px solid var(--accent-2);
  outline-offset: 2px;
}

.step-footer__step--shut {
  color: var(--faint);
}

.step-footer__step--shut .step-footer__circle {
  border-color: var(--line-soft);
}

.step-footer__step--ahead:hover,
.step-footer__step--done:hover {
  color: var(--ink);
}

.step-footer__step--ahead:hover .step-footer__circle,
.step-footer__step--done:hover .step-footer__circle {
  border-color: var(--ink);
}

/* Still short of room with numbers only: the line beside the buttons wraps, and the links close up. */
.step-footer--numbers .step-footer__note {
  flex: 0 1 auto;
  min-width: 0;
}

.step-footer--numbers:not(.step-footer--phone) .step-footer__link {
  margin: 0 var(--space-2);
}

/* Numbers only: the name stays for a screen reader and the Tooltip. */
.step-footer--numbers .step-footer__name {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.step-footer__note {
  flex: 0 0 auto;
  max-width: 17rem;
  margin: 0;
  font: var(--type-meta);
  color: var(--muted);
  text-align: right;
  overflow-wrap: anywhere;
}

.step-footer__note--reason {
  color: var(--body);
}

.step-footer__note b {
  font-weight: 500;
  color: var(--ink);
}

.step-footer__buttons {
  display: flex;
  flex: none;
  gap: var(--space-8);
  margin-left: auto;
}

/* A phone: the circles spread over the width, each a touch target, then the line, then Back and Next. */
.step-footer--phone {
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-8);
  padding: var(--space-10) var(--space-16) calc(var(--space-12) + env(safe-area-inset-bottom));
}

.step-footer--phone .step-footer__steps {
  flex: none;
}

.step-footer--phone .step-footer__item {
  flex: 1 1 auto;
}

.step-footer--phone .step-footer__item:first-child {
  flex: 0 0 auto;
}

/* The line runs between the circles, through the targets' own room. */
.step-footer--phone .step-footer__link {
  flex-basis: 0;
  margin: 0 calc((var(--space-24) - var(--touch-target)) / 2 + var(--space-4));
}

.step-footer--phone .step-footer__step {
  justify-content: center;
  width: var(--touch-target);
  min-height: var(--touch-target);
  padding: 0;
}

.step-footer--phone .step-footer__note {
  max-width: none;
  text-align: center;
}

.step-footer--phone .step-footer__buttons {
  justify-content: space-between;
  margin-left: 0;
}

.step-footer--phone .step-footer__buttons :deep(.app-button) {
  min-height: var(--touch-target);
}

@media (prefers-reduced-motion: reduce) {
  .step-footer__link::after {
    transition: none;
  }
}
</style>
