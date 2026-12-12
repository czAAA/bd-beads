import { defineConfig } from '@playwright/test'
import { baseURL, webServer } from './e2e/support/server'

/** The built app driven by a hand-written script (ticket 1367), run with `npm run drive` (scripts/drive.sh says how
 * to write one), never in CI. WebKit at 2× on the owner's window, where Chromium at 1× hides what Safari shows. */
export default defineConfig({
  testDir: './e2e/drive',
  workers: 1,
  retries: 0,
  timeout: 10 * 60_000,
  reporter: 'line',
  outputDir: './test-results/drive',
  use: {
    baseURL,
    browserName: (process.env.DRIVE_BROWSER ?? 'webkit') as 'webkit' | 'chromium' | 'firefox',
    viewport: { width: 1710, height: 907 },
    deviceScaleFactor: Number(process.env.DRIVE_SCALE ?? 2),
    colorScheme: 'light',
    serviceWorkers: 'block',
    locale: 'en-US',
    // A step that finds no control fails at once instead of waiting out the run.
    actionTimeout: 10_000,
  },
  // Another worktree's preview is never reused: the script would drive its build.
  webServer: { ...webServer, reuseExistingServer: false },
})
