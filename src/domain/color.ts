import { clamp } from './clamp'

// The one module that reads, writes, mixes and compares a hex (ADR 0002).

export interface Rgb {
  r: number
  g: number
  b: number
}

export const WHITE: Readonly<Rgb> = { r: 255, g: 255, b: 255 }
export const BLACK: Readonly<Rgb> = { r: 0, g: 0, b: 0 }

/** `#rgb` or `#rrggbb`; undefined for anything else. */
export function fromHex(hex: string): Rgb | undefined {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)
  if (!match) {
    return undefined
  }
  const digits = match[1]!.length === 3 ? [...match[1]!].map((digit) => digit + digit).join('') : match[1]!
  const value = Number.parseInt(digits, 16)
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff }
}

/** Every hex a Project stores is well formed; anything else reads as black. */
export function channelsOf(hex: string): Rgb {
  return fromHex(hex) ?? { r: 0, g: 0, b: 0 }
}

/** Lowercase, each channel rounded and held inside 0 to 255, so a mix can be written straight back. */
export function toHex({ r, g, b }: Rgb): string {
  const byte = (channel: number) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, '0')
  return `#${byte(r)}${byte(g)}${byte(b)}`
}

/** Undefined for anything but `#rrggbb`, the short `#rgb` form included. */
export function normalizeHex(hex: string): string | undefined {
  const lower = hex.trim().toLowerCase()
  return lower.length === 7 && fromHex(lower) ? lower : undefined
}

/** `amount` is 0 to 1; the channels come out unrounded. */
export function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const channel = (a: number, b: number) => a * (1 - amount) + b * amount
  return { r: channel(from.r, to.r), g: channel(from.g, to.g), b: channel(from.b, to.b) }
}

/** WCAG 2's, 0 for black to 1 for white. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const linear = (channel: number) => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

/** WCAG 2's, 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [high, low] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

/** Where black and white have the same contrast ratio with a color: sqrt(1.05 * 0.05) - 0.05. Above it a dark mark
 * or letter reads better, below it a light one (`--print-letter-balance`). */
export const BLACK_WHITE_BALANCE = 0.1791

/** 0 to 255, weighed as CSS grayscale() does, with no gamma. */
export function luma({ r, g, b }: Rgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** `l` is lightness, 0 for black to 1 for white; `a` runs green to red and `b` blue to yellow. Equal steps look
 * about equally different, which RGB's don't. */
export interface Oklab {
  l: number
  a: number
  b: number
}

/** The sRGB transfer curve undone, from 0 to 255. */
function linear(channel: number): number {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** Convert a color once to compare it with many. */
export function toOklab({ r, g, b }: Rgb): Oklab {
  const red = linear(r)
  const green = linear(g)
  const blue = linear(b)
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return {
    l: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  }
}

/** ΔEOK, 1 from black to white. Plain RGB distance misjudges hue. */
export function colorDistance(a: Oklab, b: Oklab): number {
  return Math.sqrt((a.l - b.l) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2)
}

/** D65 white; `l` is lightness L*, 0 for black to 100 for white. */
export interface Cielab {
  l: number
  a: number
  b: number
}

/** D65's white in XYZ. */
const D65 = { x: 0.95047, y: 1, z: 1.08883 }
/** Where CIELAB's cube root gives way to a straight line near black. */
const LAB_EPSILON = 216 / 24389
const LAB_KAPPA = 24389 / 27

export function toCielab({ r, g, b }: Rgb): Cielab {
  const [red, green, blue] = [linear(r), linear(g), linear(b)]
  const f = (t: number) => (t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116)
  const fx = f((0.4124564 * red + 0.3575761 * green + 0.1804375 * blue) / D65.x)
  const fy = f((0.2126729 * red + 0.7151522 * green + 0.072175 * blue) / D65.y)
  const fz = f((0.0193339 * red + 0.119192 * green + 0.9503041 * blue) / D65.z)
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) }
}

/** Held inside 0 to 255, unrounded. */
export function fromCielab({ l, a, b }: Cielab): Rgb {
  const fy = (l + 16) / 116
  const inverse = (t: number) => (t ** 3 > LAB_EPSILON ? t ** 3 : (116 * t - 16) / LAB_KAPPA)
  const [x, y, z] = [inverse(fy + a / 500) * D65.x, inverse(fy) * D65.y, inverse(fy - b / 200) * D65.z]
  const encoded = (value: number) => clamp((value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055) * 255, 0, 255)
  return {
    r: encoded(3.2404542 * x - 1.5371385 * y - 0.4985314 * z),
    g: encoded(-0.969266 * x + 1.8760108 * y + 0.041556 * z),
    b: encoded(0.0556434 * x - 0.2040259 * y + 1.0572252 * z),
  }
}
