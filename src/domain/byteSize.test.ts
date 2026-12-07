import { describe, expect, it } from 'vitest'
import { formatByteSize } from './byteSize'

describe('formatByteSize (ticket 1318)', () => {
  it('writes base 1000, one decimal from KB up, a no-break space before the unit', () => {
    expect(formatByteSize(0)).toBe('0 B')
    expect(formatByteSize(940)).toBe('940 B')
    expect(formatByteSize(3100)).toBe('3.1 KB')
    expect(formatByteSize(48_200_000)).toBe('48.2 MB')
    expect(formatByteSize(1_400_000_000)).toBe('1.4 GB')
  })

  it('uses the language\'s decimal sign', () => {
    expect(formatByteSize(3100, 'ru')).toBe('3,1 KB')
  })
})
