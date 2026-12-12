#!/usr/bin/env bash
# Drives the built app by hand (ticket 1367): builds this checkout, serves it on a port of its own and runs your script
# on a page in WebKit at 2x, 1710 x 907. Usage: npm run drive -- <script.ts> [playwright test args]
# The script, kept anywhere (the scratchpad), says only what to do there and imports nothing:
#
#   export default async ({ page, convert, step, shot }) => {
#     await convert()           // the app open on Convert image with the fixture picture; convert(buffer) for your own
#     await step('grid')        // crop, grid, background, colors or colorByColor
#     console.time('turn'); await page.getByTestId('convert-turn-grid').click(); console.timeEnd('turn')
#     await shot('grid')        // test-results/drive-shots/grid.png
#   }
#
# Also given: open(projects) opens the app with those Projects; app is all of e2e/support/app.ts.
# Environment: DRIVE_BROWSER=chromium|firefox, DRIVE_SCALE=1, SKIP_BUILD=1 to serve the dist/ already built.
set -euo pipefail
[ $# -gt 0 ] && [ -f "$1" ] || { echo "Usage: npm run drive -- <script.ts> [playwright test args]" >&2; exit 2; }
DRIVE_SCRIPT=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
shift
cd "$(dirname "$0")/.."
# Always a free port: a preview another worktree left on the default one would be driven in this build's place.
[ -n "${E2E_PORT:-}" ] || E2E_PORT=$(node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
export DRIVE_SCRIPT E2E_PORT
exec npx playwright test -c playwright.drive.config.ts "$@"
