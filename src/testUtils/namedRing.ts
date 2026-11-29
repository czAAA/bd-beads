import { defineComponent, h, onMounted, ref } from 'vue'
import RadialToolbox from '../components/tools/RadialToolbox.vue'
import { RADIAL_PLACES, RADIAL_REACH, RADIAL_RING } from '../domain/radialToolbox'

/** The open Radial toolbox with a mouse on Pick color from Canvas, so its name, the ring's longest, shows over it: what
 * a browser test that measures the name mounts. */
export const NamedRing = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs }) {
    const box = ref<HTMLElement>()
    onMounted(() => {
      const ring = box.value!.querySelector('[data-testid="radial-toolbox"]')!
      const rect = ring.getBoundingClientRect()
      const angle = (RADIAL_PLACES.find((place) => place.id === 'pick-color')!.angle * Math.PI) / 180
      const radius = (rect.width / 2) * (RADIAL_RING.radius / RADIAL_REACH)
      const { x, y } = attrs.center as { x: number; y: number }
      ring.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x + radius * Math.sin(angle), clientY: y - radius * Math.cos(angle) }))
    })
    return () => h('div', { ref: box }, [h(RadialToolbox, attrs as unknown as InstanceType<typeof RadialToolbox>['$props'])])
  },
})
