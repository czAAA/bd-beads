import { clamp } from './clamp'
import { fromHex, toHex } from './color'

/** Hue in degrees (0 up to 360), saturation and brightness from 0 to 1. */
export interface Hsv {
  h: number
  s: number
  v: number
}

/** Into 0 up to 360. */
export function wrapHue(hue: number): number {
  return ((hue % 360) + 360) % 360
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const hue = wrapHue(h) / 60
  const channel = (n: number) => {
    const k = (n + hue) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return toHex({ r: channel(5) * 255, g: channel(3) * 255, b: channel(1) * 255 })
}

/** Undefined when it is not `#rgb` or `#rrggbb`. A grey has hue 0. */
export function hexToHsv(hex: string): Hsv | undefined {
  const rgb = fromHex(hex)
  if (!rgb) return undefined
  const [r, g, b] = [rgb.r / 255, rgb.g / 255, rgb.b / 255]
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  let hue = 0
  if (delta > 0) {
    if (max === r) hue = ((g - b) / delta) % 6
    else if (max === g) hue = (b - r) / delta + 2
    else hue = (r - g) / delta + 4
  }
  return { h: wrapHue(hue * 60), s: max === 0 ? 0 : delta / max, v: max }
}

/** `#rgb` or `#rrggbb`, with or without the `#`, any case, around spaces; undefined if it is not a color. */
export function parseHexInput(text: string): string | undefined {
  const trimmed = text.trim()
  const rgb = fromHex(trimmed.startsWith('#') ? trimmed : `#${trimmed}`)
  return rgb && toHex(rgb)
}

/** `dx` and `dy` are from the centre (y down), `radius` the edge: hue is the angle from the top, clockwise;
 * saturation the distance, held at the edge beyond it. */
export function wheelPointToHs(dx: number, dy: number, radius: number): { h: number; s: number } {
  return { h: wrapHue((Math.atan2(dx, -dy) * 180) / Math.PI), s: radius > 0 ? clamp(Math.hypot(dx, dy) / radius, 0, 1) : 0 }
}

/** The inverse of `wheelPointToHs`. */
export function hsToWheelPoint(h: number, s: number, radius: number): { dx: number; dy: number } {
  const angle = (wrapHue(h) * Math.PI) / 180
  return { dx: Math.sin(angle) * s * radius, dy: -Math.cos(angle) * s * radius }
}
