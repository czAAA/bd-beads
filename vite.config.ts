import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { playwright } from '@vitest/browser-playwright'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright'
import { configDefaults, defineConfig } from 'vitest/config'
import { resolveBase } from './vite.base.ts'
import { academyPages } from './vite.academy.ts'
import { crawlerPages } from './vite.crawler.ts'
import { pageHeaders } from './vite.headers.ts'
import { releaseNotesFiles } from './vite.notes.ts'
import { offlineShell } from './vite.pwa.ts'
import { LongFilesFirst } from './vite.sequencer.ts'
import { buildVersion, versionGuard } from './vite.version.ts'
import { testWorkers, thisMachine } from './vite.workers.ts'

/** What needs a page (ticket 420); every other `src/**\/*.test.ts` runs in Node. */
const PAGE_TESTS = ['src/components/**/*.test.ts', 'src/homepage/**/*.test.ts', 'src/App*.test.ts', '**/*.dom.test.ts']

/** Component tests that need a real browser for layout (ticket 552): `*.browser.test.ts`. They run where Chromium is
 * installed and skip themselves where it is not (the Pi); `BD_BROWSER_TESTS=1` makes a missing Chromium an error, `=0`
 * skips them. */
const BROWSER_TESTS = '**/*.browser.test.ts'
/** The browser tests that need a touch screen (ticket 0962): `*.touch.browser.test.ts`, in a page of their own with
 * Playwright's `hasTouch`, as turning touch emulation off again left the shared page with no pointer at all on CI. */
const TOUCH_BROWSER_TESTS = '**/*.touch.browser.test.ts'
/** How long a browser test may take, in ms. */
const BROWSER_TEST_TIMEOUT_MS = 30_000
const browserTestsOn = (): boolean => {
  const mode = process.env.BD_BROWSER_TESTS
  if (mode === '0') return false
  if (mode === '1') return true
  try {
    return existsSync(chromium.executablePath())
  } catch {
    return false
  }
}

/** How many codes each Color catalog holds, by its id (ticket 0742): the Homepage's free list counts them without
 * fetching a catalog, each a lazy chunk of its own. */
const CATALOGS = resolve(import.meta.dirname, 'src/data/colorCatalogs')
const COLOR_CATALOG_CODES = Object.fromEntries(
  readdirSync(CATALOGS)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [file.slice(0, -'.json'.length), (JSON.parse(readFileSync(resolve(CATALOGS, file), 'utf8')) as { codes: unknown[] }).codes.length]),
)

/** The Build's Version, build mark and newest date for the app (ticket 1045). Reading the config never fails (knip
 * reads it too); a build that ships does, through `versionGuard`, when git can't place a note (spec 1043). */
function versionDefines(): Record<string, string> {
  const { version, mark, date } = buildVersion(import.meta.dirname, false)
  return { __APP_VERSION__: JSON.stringify(version), __BUILD_MARK__: JSON.stringify(mark), __BUILD_DATE__: JSON.stringify(date) }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Production builds (build and preview alike) resolve assets relative to the path the app is served from.
  // `DEPLOY_BASE` sets it per host; the Workers serve the app at the root, so their deploy sets it to `/` (ADR 0014,
  // docs/deploy.md). The dev server always serves from /.
  base: resolveBase(mode, process.env.DEPLOY_BASE),
  // The offline shell (ticket 69, ADR 0045): the service worker, written into the build with the list of every file in it.
  // The pages' security headers (ticket 1024): `_headers` for Cloudflare, and the same from `vite preview`.
  // The notes files (ticket 1047): one per language beside the app, built before the worker lists every file.
  plugins: [vue(), offlineShell(), pageHeaders(), versionGuard(), releaseNotesFiles(), /* What crawlers read (ticket 1055), and each language's pages (ticket 1053). */ crawlerPages(), /* The Academy's (ticket 1392). */ academyPages()],
  // Lets `tailscale serve` reach the dev server from other devices on the tailnet.
  server: { allowedHosts: ['.ts.net'] },
  // What About and a Report show (ticket 1045); the catalogs' code counts the Homepage names (ticket 0742).
  define: { ...versionDefines(), __COLOR_CATALOG_CODES__: JSON.stringify(COLOR_CATALOG_CODES) },
  build: {
    // Five pages: the Homepage, the editor in a folder so a host serves /app/ with no rewrite rules (tickets 77, 1052,
    // ADR 0097), the page for an address with none (1053), the privacy policy (0082) and the Academy (1392). Their
    // language copies (and the Academy's per Article) are written by `crawlerPages` and `academyPages`.
    rollupOptions: {
      input: {
        homepage: resolve(import.meta.dirname, 'index.html'),
        main: resolve(import.meta.dirname, 'app/index.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        academy: resolve(import.meta.dirname, 'academy/index.html'),
      },
    },
  },
  test: {
    // Generous on purpose: a shared CI runner can be several times slower than a dev machine, and a healthy test
    // finishes in milliseconds either way, so this only ever matters on a bad day.
    testTimeout: 15000,
    // By the machine (vite.workers.ts): two where more exhausted the memory (8GB, no swap) and got the run killed, more
    // on a capable one. `BD_TEST_WORKERS` sets the count by hand, as CI does. The browser tests take the same count.
    maxWorkers: testWorkers(thisMachine(), process.env.BD_TEST_WORKERS),
    // A file that plays for minutes (`*.long.browser.test.ts`) starts first, beside its shard's other files.
    sequence: { sequencer: LongFilesFirst },
    projects: [
      {
        // Tests that need no page (ticket 420): domain, rendering, services, pure composables. Plain Node, no jsdom and no
        // per-file isolation, so a file costs its tests and not a fresh page. A page test is named `*.dom.test.ts`, or sits
        // under `src/components/`, `src/homepage/` or is an `src/App*.test.ts` (docs/testing.md, Where a test goes).
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          globals: false,
          isolate: false,
          include: ['**/*.test.ts'],
          exclude: [...configDefaults.exclude, ...PAGE_TESTS, BROWSER_TESTS, 'e2e/**', 'worker/**'],
          setupFiles: ['./src/unitSetup.ts'],
        },
      },
      {
        // Tests that mount a component or touch the page or its storage: one jsdom per worker, shared by every file the
        // worker runs. `src/testSetup.ts` re-arms what each file needs and clears what the last one left.
        extends: true,
        test: {
          name: 'page',
          environment: 'jsdom',
          globals: false,
          isolate: false,
          include: PAGE_TESTS,
          // `npm run test:related` sets SKIP_APP_TESTS: the App imports everything, so `vitest related` would pull in
          // every App.*.test.ts (ticket 418, docs/testing.md).
          exclude: [...configDefaults.exclude, BROWSER_TESTS, ...(process.env.SKIP_APP_TESTS ? ['src/App.test.ts', 'src/App.*.test.ts'] : [])],
          setupFiles: ['./src/unitSetup.ts', './src/testSetup.ts'],
        },
      },
      ...(browserTestsOn()
        ? [
            {
              // Layout facts (text that fits, a Tooltip kept on screen) in a real Chromium, one component at a time at a
              // chosen width and language (ticket 552, docs/testing.md).
              extends: true as const,
              test: {
                name: 'browser',
                // Twice the suite's limit: a CI runner plays three pages on four cores (ci.yml), and a test that
                // lays a component out at every zoom took 9 to 12 s there (ticket 1143).
                testTimeout: BROWSER_TEST_TIMEOUT_MS,
                include: [BROWSER_TESTS],
                exclude: [...configDefaults.exclude, TOUCH_BROWSER_TESTS],
                setupFiles: ['./src/browserSetup.ts'],
                browser: { enabled: true, headless: true, screenshotFailures: false, // Reduced motion, as the e2e has it: animated drawings are measured where they end up.
                  provider: playwright({ contextOptions: { reducedMotion: 'reduce' } }), instances: [{ browser: 'chromium' as const }] },
              },
            },
            {
              // The same on a touch screen (ticket 0962): `(pointer: coarse)` matches, as on an iPad.
              extends: true as const,
              test: {
                name: 'browser-touch',
                testTimeout: BROWSER_TEST_TIMEOUT_MS,
                include: [TOUCH_BROWSER_TESTS],
                setupFiles: ['./src/browserSetup.ts'],
                browser: { enabled: true, headless: true, screenshotFailures: false,
                  provider: playwright({ contextOptions: { reducedMotion: 'reduce', hasTouch: true } }), instances: [{ browser: 'chromium' as const }] },
              },
            },
          ]
        : []),
      {
        // The backend Worker (ticket 71): its tests start workerd through Miniflare, so they run in Node, no DOM.
        extends: true,
        test: { name: 'worker', environment: 'node', globals: false, include: ['worker/**/*.test.ts'], testTimeout: 30000 },
      },
    ],
  },
}))
