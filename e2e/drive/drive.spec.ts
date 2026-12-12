import { resolve } from 'node:path'
import { test } from '@playwright/test'
import * as app from '../support/app'
import { fixturePicture } from '../support/picture'
import type { Project } from '../../src/domain/project'

// Not a check: runs the script `scripts/drive.sh` was given, with the app's e2e helpers in hand (ticket 1367).
test('drive', async ({ page }) => {
  const script = process.env.DRIVE_SCRIPT
  if (!script) throw new Error('Run it with npm run drive -- <script.ts>')
  page.on('pageerror', (error) => console.log(`page error: ${error.message}`))
  const open = (projects: Project[] = []) => app.openApp(page, projects)
  const convert = async (picture: Buffer = fixturePicture()) => {
    await open()
    await app.openNewProjectForm(page)
    await app.convertPicture(page, picture)
  }
  const step = (name: Parameters<typeof app.goToConvertStep>[1]) => app.goToConvertStep(page, name)
  const shot = async (name: string) => {
    const path = resolve('test-results/drive-shots', `${name}.png`)
    await page.screenshot({ path })
    console.log(`shot: ${path}`)
  }
  const loaded = await import(script)
  // A script outside the package loads as CommonJS, which wraps its default export once more.
  await (loaded.default?.default ?? loaded.default)({ page, app, open, convert, step, shot })
})
