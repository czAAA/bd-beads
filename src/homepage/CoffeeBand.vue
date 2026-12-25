<script setup lang="ts">
import AppButton from '../components/ui/AppButton.vue'
import { COFFEE_URL } from '../data/coffeeLink'
import { useI18n } from '../i18n/useI18n'

// The coffee screen on a phone; off a phone it is CoffeeSheet.
// Buy me a coffee is inert while its link is empty. No donation-service name, logo or colours.
const { t } = useI18n()

/** One letter a bead: `A` a body bead in the accent, `S` a saucer bead in the ink. */
const CUP = ['.AAAAA..', '.AAAAAAA', '.AAAAA.A', '.AAAAAA.', '..AAA...', 'SSSSSSS.']
const BEAD = 7
const STEP = BEAD + 1
const CUP_TOP = 3 * STEP
const cupBeads = CUP.flatMap((row, r) =>
  [...row].flatMap((letter, c) => (letter === '.' ? [] : [{ x: c * STEP, y: CUP_TOP + r * STEP, saucer: letter === 'S' }])),
)
/** In beads from the cup's top-left. */
const steam = [
  { x: 2 * STEP, y: 1.5 * STEP },
  { x: 3 * STEP, y: 0.3 * STEP },
  { x: 4 * STEP, y: 1.5 * STEP },
]
</script>

<template>
  <div class="coffee" data-testid="homepage-coffee-band">
    <div class="coffee__story">
      <div class="coffee__lead">
        <div class="coffee__cup">
          <svg
            class="coffee-cup"
            :width="8 * STEP"
            :height="9 * STEP"
            :viewBox="`0 0 ${8 * STEP} ${9 * STEP}`"
            aria-hidden="true"
            data-testid="coffee-cup"
          >
            <rect v-for="(bead, i) in steam" :key="`s${i}`" class="coffee-cup__steam" :x="bead.x" :y="bead.y" :width="BEAD" :height="BEAD" rx="1" />
            <rect
              v-for="(bead, i) in cupBeads"
              :key="i"
              :class="bead.saucer ? 'coffee-cup__saucer' : 'coffee-cup__body'"
              :x="bead.x"
              :y="bead.y"
              :width="BEAD"
              :height="BEAD"
              rx="1.5"
            />
          </svg>
        </div>
        <h2 class="coffee__title">{{ t.homepage.coffee.title }}</h2>
      </div>
      <div class="coffee__ask">
        <p class="coffee__text">{{ t.homepage.coffee.text }}</p>
        <AppButton variant="primary" :href="COFFEE_URL || undefined" data-testid="homepage-coffee-button">{{ t.homepage.coffee.button }}</AppButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.coffee {
  --coffee-cup-width: 4.5rem;

  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  padding: 1.25rem 1.125rem;
  background: var(--panel);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

.coffee__story {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-16);
  text-align: center;
}

.coffee__lead {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-8);
  min-width: 0;
}

.coffee__ask {
  display: flex;
  flex-direction: column;
  align-items: center;
  align-self: stretch;
  gap: var(--space-16);
  min-width: 0;
}

.coffee__ask > .app-button {
  align-self: stretch;
  height: var(--touch-target);
}

.coffee__cup {
  flex: none;
  padding: var(--space-6);
}

.coffee-cup {
  flex: none;
  overflow: visible;
  /* The drawing scales, its beads stay square. */
  display: block;
  width: var(--coffee-cup-width);
  height: auto;
}

.coffee-cup__body {
  fill: var(--accent);
}

.coffee-cup__saucer {
  fill: var(--ink);
}

.coffee-cup__steam {
  fill: var(--muted);
  opacity: 0;
  animation: coffee-steam var(--coffee-steam) var(--ease-out) infinite;
}

.coffee-cup__steam:nth-child(2) {
  animation-delay: calc(var(--coffee-steam) / 3);
}

.coffee-cup__steam:nth-child(3) {
  animation-delay: calc(var(--coffee-steam) * 2 / 3);
}

@keyframes coffee-steam {
  0% {
    opacity: 0;
    transform: translateY(4px);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .coffee-cup__steam {
    opacity: 0.8;
    animation: none;
  }
}

.coffee__title {
  min-width: 0;
  margin: 0;
  font: var(--type-serif-heading);
  /* Eases down on the narrowest phones so the title keeps to its lines. */
  font-size: clamp(1.625rem, 8cqw, 2.5rem);
  line-height: 1.05;
  letter-spacing: var(--tracking-serif-heading);
  color: var(--ink);
  text-wrap: balance;
}

.coffee__text {
  max-width: 32rem;
  margin: 0;
  font: var(--type-body);
  color: var(--body);
  text-wrap: pretty;
}
</style>
