import { computed, shallowRef, type Ref } from 'vue'
import { clamp } from '../../domain/clamp'
import type { PixelData } from '../../domain/imageConversion'
import {
  LIGHTING_SLIDER_LEAST,
  LIGHTING_SLIDER_MOST,
  litPicture,
  SLIDERS_AT_REST,
  slidersAtRest,
  type LightingSlider,
  type LightingSliders,
} from '../../domain/lightingSliders'

/** The Lighting popover's Brightness, Contrast and Saturation (DS-3, ticket 0908), set by hand before the picture becomes
 * beads. At 0 for every picture and not remembered (`reset`), so flat art's colors are never changed behind anyone's back. */
export function useConvertLighting(image: Ref<PixelData | undefined>) {
  const sliders = shallowRef<LightingSliders>(SLIDERS_AT_REST)
  /** The picture the beads are sampled from: adjusted, or the picture itself while the sliders are at rest. */
  const picture = computed(() => {
    const original = image.value
    if (!original || slidersAtRest(sliders.value)) return original
    return litPicture(original, sliders.value)
  })
  /** A slider set to a whole number within its ends. */
  function setSlider(name: LightingSlider, value: number) {
    const kept = Math.round(clamp(value, LIGHTING_SLIDER_LEAST, LIGHTING_SLIDER_MOST))
    if (kept !== sliders.value[name]) sliders.value = { ...sliders.value, [name]: kept }
  }
  return {
    sliders,
    setSlider,
    /** A slider's reset: back to 0, the others as they are. */
    resetSlider: (name: LightingSlider) => setSlider(name, 0),
    /** A new picture opens with the sliders at 0. */
    reset: () => {
      sliders.value = SLIDERS_AT_REST
    },
    picture,
  }
}
