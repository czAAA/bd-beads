// Ticket 1429: `scripts/tailnet.sh start` runs this first, so no checkout shows the tailnet a Vite with a known hole. A
// checkout keeps the `node_modules` it was made with, whatever its package-lock.json says by now.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** Vite 8.3.0 to 8.3.6 lets anyone who reaches the dev server run code on this machine (GHSA-p4f5-76q4-ffq7). */
const WITH_THE_HOLE = /^8\.3\.[0-6]$/

/** Why a checkout may not be served, from the Vite its package-lock.json names and the one installed; null when it may. */
export function viteRefusal(locked: string | undefined, installed: string | undefined): string | null {
  if (locked && WITH_THE_HOLE.test(locked)) {
    return `this checkout's package-lock.json has Vite ${locked}, which lets anyone on the tailnet run code here (GHSA-p4f5-76q4-ffq7): merge main first, then run npm ci`
  }
  if (!locked || installed !== locked) return `the installed Vite is ${installed ?? 'missing'}, package-lock.json has ${locked ?? 'none'}: run npm ci`
  return null
}

/** A JSON file of the checkout, or undefined when it is missing. */
function read(path: string): { version?: string; packages?: Record<string, { version?: string }> } | undefined {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return undefined
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '..')
  const refused = viteRefusal(read(join(root, 'package-lock.json'))?.packages?.['node_modules/vite']?.version, read(join(root, 'node_modules/vite/package.json'))?.version)
  if (refused) {
    console.error(`not serving: ${refused}`)
    process.exit(1)
  }
}
