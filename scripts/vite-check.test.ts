import { describe, expect, it } from 'vitest'
import { viteRefusal } from './vite-check.ts'

describe('the Vite a checkout is served with on the tailnet (ticket 1429)', () => {
  it('serves when the installed Vite is the one in package-lock.json', () => {
    expect(viteRefusal('8.4.4', '8.4.4')).toBeNull()
    expect(viteRefusal('8.3.7', '8.3.7')).toBeNull()
  })

  it.each(['8.3.4', undefined])('says to run npm ci when the installed one is %s', (installed) => {
    expect(viteRefusal('8.4.4', installed)).toMatch(/run npm ci$/)
  })

  it.each(['8.3.0', '8.3.6'])('says to merge main first when package-lock.json itself has %s, installed or not', (locked) => {
    expect(viteRefusal(locked, locked)).toContain('merge main first')
    expect(viteRefusal(locked, undefined)).toContain('merge main first')
  })
})
