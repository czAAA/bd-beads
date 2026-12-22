# Deploy

How the app and its backend reach Cloudflare (ticket 71, spec 385, [ADR 0014](adr/0014-mvp-stays-local-only-hosted-phase-deferred.md)). What to watch once it runs, and when to switch a feature off or pay for more, is the runbook, `docs/operations.md` (private docs repo, linked in by `scripts/link-docs.sh`).

## What runs where

One Cloudflare account runs two Workers from one `wrangler.jsonc`:

| | dev | production |
|---|---|---|
| Worker | `bd-beads-dev` | `bd-beads` |
| Deployed | on every push to `main` | on the merge of a release commit, after dev; a manual run redeploys the newest release |
| Address | `https://dev.openbeads.com`, and `https://bd-beads-dev.bd4beads.workers.dev` | `https://openbeads.com`, and `https://bd-beads.bd4beads.workers.dev` for the deploy's smoke check (ticket 391) |
| D1 `core` (binding `CORE`) | `bd-beads-dev-core` | `bd-beads-core` |
| D1 `blobs` (binding `BLOBS_DB`) | `bd-beads-dev-blobs` | `bd-beads-blobs` |
| R2 (binding `BLOBS`) | `bd-beads-dev` | `bd-beads` |
| Access | always | until the public release; `/api/health` after it too (ticket 391) |

Each Worker serves the Homepage (`/`) and the editor (`/app/`) as static assets at its root (ticket 1052, ADR 0097; `public/_redirects` sends the old `/homepage/` to `/`, read by Cloudflare and never served), and runs its code only for `/api/*` (`run_worker_first`), so loading the app never counts as a Worker request and keeps working when `/api` is down or switched off. The code is `worker/` (`CODING_STANDARDS.md`). The two databases are apart so a full `blobs` can't stop sign-in ([ADR 0049](adr/0049-core-and-blobs-are-separate-d1-databases.md)).

## Deploying by hand

Needs `npx wrangler login` on the machine (wizard phase H2). From the repo root, after `npm ci`:

```sh
DEPLOY_BASE=/ npm run build
npx wrangler d1 migrations apply CORE --env dev --remote
npx wrangler d1 migrations apply BLOBS_DB --env dev --remote
npx wrangler deploy --env dev --var VERSION:$(git rev-parse HEAD)
# Health answers only through Access (tickets 395, 391): sign in with the CI service token, or open the address in a signed-in browser.
curl -s -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  https://bd-beads-dev.bd4beads.workers.dev/api/health   # or https://dev.openbeads.com/api/health
```

Production is the same with `--env production`, from a clean checkout of the newest release commit (`git checkout $(node scripts/release.ts production origin/main)`), never from `main`'s head. `npx wrangler deploy --dry-run --env <env>` checks the config and the bundle without touching Cloudflare.

## Deploying through GitHub

`.github/workflows/deploy.yml` does the same as the steps above; each Worker's deploy is `.github/workflows/deploy-worker.yml`, which it calls:

- **When it runs.** A push to `main` deploys dev. When the pushed commit is a release commit, production follows (Releasing to production, below). A manual run (Actions → Deploy → Run workflow, on `main`) redeploys production only. A run from any other ref fails at once, and the `production` environment refuses it too.
- **What it does.** One build, from `main`'s whole history (`fetch-depth: 0`), then for each Worker each database's migrations, then the code with `VERSION` set to the commit that was built, then a smoke check. The smoke check retries `/api/health` for up to two minutes, until it answers `ok` with that commit. It takes the address from Wrangler's own record of the deploy. Health answers only through Access, before the release and after it (tickets 395, 391), so both checks send the Access service token (`CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`, in the `production` environment, given to the check steps alone); without it a deploy fails. Production keeps its `workers.dev` address for this check.
- **Every file `sw.js` lists is checked twice** (ticket 1204). The worker installs all of its list or nothing, so one listed file the host doesn't serve stops every device that has the app from updating, with no sign of it. `scripts/precache-guard.ts` does both. Before the deploy it refuses a build that lacks a listed file. After the health check it asks the deployed Worker for each one, asks again for half a minute for any a location doesn't have yet, and fails on a last answer other than 200. The build travels between jobs as an artifact, uploaded with `include-hidden-files: true`: without it a folder named with a dot (`.well-known`) is left out.
- **The browser check** (ticket 1205). After dev's smoke checks, the job `Install check (dev)` runs `node scripts/install-check.ts dist <dev's address>`: in headless Chromium (the Playwright version `package.json` pins) it opens `<address>/app/`, waits (up to two minutes, once) for a service worker that is active and controls the page, checks that this build's cache (the `const CACHE` name in the build's own `sw.js`) is among the page's caches, so an older worker from another location doesn't pass, then goes offline, reloads and expects the editor. A failure prints the worker's states (`installing > redundant`...), every failed or non-2xx request, including the worker's own, and the console errors. A release reaches production only after it passed; a manual run skips it, as it skips dev. It is its own job and holds only the Access service token, never the Cloudflare token; the token's two headers go to the address's own origin alone (a route on that origin) and are never printed. It adds about two minutes to a deploy (an estimate: the job's install and Chromium download, then seconds for the check; the first real run will show it). It proves a first install on Chromium, not an update from the Version before, and not production: that gets the build dev proved. To run it by hand against a build: `DEPLOY_BASE=/ npm run build`, serve `dist` with a static server that answers 404 for a missing file (not `vite preview`, which answers the Homepage), then `node scripts/install-check.ts dist http://localhost:<port>`.
- **Custom domains.** Each Worker's `routes` entry in `wrangler.jsonc` is a Custom Domain, so a deploy keeps it. `PUBLIC_ORIGIN` is the origin sign-in is tried on; Google's callback and the allowed origins come from it, never from the request's host. Each hostname has its own Access application (ticket 400), so a tester is added to both policies.
- **Concurrency.** Push runs of the Deploy workflow go one at a time, each whole run, from build to production (ticket 1390): the per-Worker lock alone was let go once dev's deploy ended, so a push right after a release put its build on dev during the release's browser check, which then failed and skipped production (release 1.31.2). Manual runs have a group of their own and never wait behind a push run. Inside, dev and production deploys each still queue on their own and are never cancelled halfway through. GitHub keeps only one waiting run per group, so a newer push replaces a run that is still waiting; if that was a release's, it shows as cancelled, its production deploy doesn't run, and a manual run puts it there.
- **What it skips.** A push that changes only Markdown deploys nothing. A release always changes the release record, so it never skips.

## Releasing to production

Production holds only Production releases (spec 1043, ADR 0096). A release is a pull request that adds a release to the release record, `src/data/releases.json` (its shape is in `docs/agents/pull-requests.md`, Production releases); the commit its merge puts on `main` is a **release commit**. `scripts/release.ts` is the only place that knows which commit that is: `node scripts/release.ts is-release <commit>` says whether a commit adds a release, and `node scripts/release.ts production <ref>` names the commit production may get, the newest release commit on `<ref>`'s first-parent line (`main`'s head until a first release exists).

- **Making a release.** When the owner says "release", an agent runs `npm run release` on a branch from fresh `main` and opens the release PR (`docs/agents/pull-requests.md`, The release PR); the owner merges it.
- **A release reaches production by its merge.** The push builds once and deploys dev from it. Once dev's smoke check has passed, production is deployed from the same build and checked the same way. If dev fails, production is left as it was.
- **Production refuses any other commit.** Before any migration, production's job asks the script for the newest release commit on `main` as it is then, and fails if the build is of any other commit. So a deploy that waited behind a newer release can't put the older one back.
- **Redeploying a release.** A manual run (Actions → Deploy → Run workflow, on `main`) checks out the newest release commit, builds it, and deploys it to production; it never takes `main`'s head, and dev is untouched. Use it to repair production (a failed deploy, a release whose dev deploy was replaced, a dashboard change to undo). Going back to an older release is not a redeploy: it is a new release. Until a first release exists, a manual run deploys `main`'s head, as before releases; if `main` moves while it waits, it refuses, and a second run takes the new head.
- **A release shows on GitHub.** Once production's deploy of a release commit has passed its smoke check, the workflow's GitHub Release job tags that commit `vX.Y.Z` and makes the GitHub Release `openbeads X.Y.Z`, marked Latest, whose notes are that release's section of `CHANGELOG.md` (ticket 1134). `node scripts/changelog.ts --newest-release <file>` gives both: the record's newest Version, refused unless it is plain `X.Y.Z`, and its section from the same generator. The job reads the release commit's record and notes with the generator from `main`, so a manual run on an older release works too. It runs on its own, outside the `production` environment, with only the run's own token, and it is the only job that may write to the repo. A failed deploy, or a push that is not a release commit, makes neither. Run again (a re-run, a manual production run), it finds the tag and the Release and changes nothing; if a tag of that name is on another commit, it fails and leaves the tag. A tag ruleset on `v*` lets a tag be created but never deleted or moved, so a release tag means for good "this Version is exactly this code"; only an admin can bypass it.

## Migrations

Each database has its own folder: `worker/migrations/core/` (the day's count of Reports, ticket 1051, and of their lost screenshots, ticket 1430; accounts and sessions, ticket 0078; the Settings kept in step, ticket 1086; the day's count of app opens, `open_days` and `opens`, ticket 1209) and `worker/migrations/blobs/`. A migration is a numbered `.sql` file, applied in order by `wrangler d1 migrations apply <binding>`, before the code that needs it.

**Add, then remove.** A migration only adds: a new table, a new nullable column. A column or table is dropped in a later deploy, once no deployed code reads it. A deploy that fails after its migration then leaves the running code working on the new schema. `wrangler rollback` brings back old code but never undoes a migration; D1 Time Travel does (`docs/operations.md`, restore).

The tests apply every migration before each Worker starts (`docs/testing/worker.md`), so a broken one fails the suite.

## Variables and secrets

**Variables** are declared per environment in `wrangler.jsonc`: the Worker's name and script, the ids its watchdog filters by, the Google OAuth client id and the Turnstile site key (public, one of each for both Workers), `FEEDBACK_REPO` (`czAAA/bd-beads-feedback`, the private repo that holds Reports from the Feedback sheet and nothing else, ADR 0081), and dev's Access team and audience tags (ticket 395). Change one there and deploy. Every limit and warn level (`FEEDBACK_DAILY_LIMIT`, the upload caps, the blob storage limit, the `WARN_*` levels) and `DISABLED_FEATURES` are dashboard variables instead, never in the file (ticket 395): set them in Workers & Pages → the Worker → Settings → Variables and Secrets, and `keep_vars` keeps them on every deploy. A missing one refuses or warns, never lets through (`numberVar`, `worker/src/env.ts`).

**`DISABLED_FEATURES` is never in `wrangler.jsonc`.** It is the kill switch, set by hand in the dashboard (Workers → the Worker → Settings → Variables), comma-separated feature names (`worker/src/features.ts`). Because the file doesn't declare it, deploys leave it alone.

**Secrets** are never in the repo. Each is set per Worker with `npx wrangler secret put <NAME> --env <dev|production>`, which asks for the value hidden:

| Secret | What | Set in |
|---|---|---|
| `TURNSTILE_SECRET_KEY` | Turnstile's secret key | wizard H3c |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | wizard H3b |
| `HEALTHCHECK_URL` | this Worker's Healthchecks.io ping URL | wizard H3d |
| `CF_ANALYTICS_TOKEN` | read-only Account Analytics token, for the watchdog | wizard H3d |
| `GITHUB_TOKEN` | fine-grained GitHub token, Issues and Contents (the screenshots) read and write on `FEEDBACK_REPO` only, never on the docs repo (ticket 1429), one year; renewal dated in the runbook's weekly check | `scripts/wizard-feedback.sh` in the docs repo `czAAA/bd-beads-docs` |

GitHub holds only what CI needs, in the `production` environment (limited to `main`): the secret `CLOUDFLARE_API_TOKEN` (this account only, Workers Scripts edit and D1 edit), the variable `CLOUDFLARE_ACCOUNT_ID`, and the smoke check's `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. The weekly backup runs from the private repo `czAAA/bd-beads-backup` (ticket 396), so only the maintainer can download its copies. Its `production` environment, limited to `main`, holds the secrets `CLOUDFLARE_API_TOKEN` (its own token `bd-beads-backup`, this account only, D1 edit: an export fails on D1 read) and `HEALTHCHECK_BACKUP_URL`, and the variables `CLOUDFLARE_ACCOUNT_ID` and `AGE_PUBLIC_KEY`.

## The pages' security headers

Every page and file of the build is sent with `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and `Referrer-Policy: strict-origin-when-cross-origin` (ticket 1024). No other site can show the app in a frame, and a script that got into a page can load nothing and send nothing outside the app's own origin.

- **Where they are set.** `vite.headers.ts` writes `dist/_headers` at the end of every build; Cloudflare's static assets read that file and send its headers with every page and file. Answers the Worker makes itself (`/api/*`) are not covered by it, so they set `nosniff` in code (`worker/src/errors.ts`).
- **Inline scripts need no step.** The pages' inline scripts (the theme, the Homepage's handoff) must run before first paint, so the policy names each by its hash. The hashes are taken from the built pages, so changing a script changes the policy with it.
- **Adding a source.** A script, frame, font, picture or API from another origin is refused until the policy names it: add it to `securityHeaders` in `vite.headers.ts` and to `vite.headers.test.ts`. Scripts never get `'unsafe-inline'` or `'unsafe-eval'`. Today the only other origin is `https://challenges.cloudflare.com` (Turnstile's script and frame).
- **Checked before deploy.** `vite preview` sends the same headers, so every browser check (`npm run visual`) runs under the policy; `e2e/visual/securityPolicy.spec.ts` says outright that it is in force.
- **Cloudflare features that add a script to the pages** (Rocket Loader, Web Analytics' automatic setup) are refused too. After switching one on for the zone, open dev with the browser's console: a line starting "Refused to" names what the policy stopped.
- **HTTP Strict Transport Security** is the zone's own setting, not this file's: SSL/TLS → Edge Certificates in the dashboard.

## What crawlers read

Most search engines and AI crawlers read a page without running its scripts, so the build writes into the Homepage's page what they need (ticket 1055). `vite.crawler.ts` does it, on every build:

- **The Homepage's head.** Its title and description from the dictionary (`homepage.pageTitle` and `homepage.description`), a canonical link naming its one address, and schema.org data saying it is a free web application (name, category, price 0; no rating, as there are no reviews).
- **The Homepage's copy.** Welcome's heading, line and promises, What's inside's chapters and rows, and the free list are written into `#app` as plain text, from `src/homepage/pageCopy.ts`, which takes them from the same functions the drawn sections use, run through Vite with the app's defines. The copy is out of sight until the app replaces it as it starts, so a visitor never sees it unstyled. It holds nothing the drawn Homepage doesn't show: text a new section adds reaches it only through `pageCopy.ts`.
- **Each language's pages** (ticket 1053). `/<code>/` is the Homepage and `/<code>/app/` the editor in that language, for all seven (`en`, `ru`, `uk`, `be`, `zh`, `es`, `pl`): plain built pages (`ru/index.html`, `ru/app/index.html`), copies of the two Vite writes with the language's `lang` and a `data-locale` mark, so the host needs no rewrite rule. Each language's Homepage has its own title, description, data and copy, a canonical link to its own address, and an `hreflang` link to each language's Homepage and an `x-default` one to `/`. `/en/` names `/` as its address, so the two count as one page. Nothing redirects by the browser's language: a crawler always gets the page it asked for. The service worker keeps every one of them, like every built file, so they open offline.
- **The Academy's pages** (ticket 1392, ADR 0111). `/academy/` and `/academy/<slug>/` for every Article, at the main address and in each language's folder, are copies of `academy/index.html` written by `vite.academy.ts`, so the host needs no rewrite rule and an unknown slug gets `404.html`. Until the Academy launches (ticket 1402) each asks not to be indexed, none is in the sitemap, and the page draws the not-found message except where the preview toggle is on (`src/domain/previewFeatures.ts`: dev, a local build, the tailnet, or a device that opened an address with `?preview=academy`).
- **An address with no page** (`/de/`) gets the built `404.html` (`not_found_handling: "404-page"` in `wrangler.jsonc`), in the device's language, leading to `/`. It asks not to be indexed.
- **The card a shared link shows** (ticket 1056). Every Homepage and every editor (`/app/`, `/<code>/app/`) carries the tags link previews read, Open Graph and the Twitter card (`previewTags` in `vite.crawler.ts`): the language's Homepage title and description (the page's own words, not a second wording), its Homepage's address, its language (`og:locale`, `ru_RU`), and its Welcome picture, `previews/welcome-<code>.png` at 1200 × 630. So an editor address shared shows its language's Homepage card. The pictures are left out of the offline copy (`NOT_PRECACHED` in `vite.pwa.ts`): only another site fetches them. They are made from the real Homepage, on a new device in the light theme, by `npm run store:images` (below); after a change to how the Welcome looks or reads, remake them and commit what changed.
- **Links, pictures and features in the page** (ticket 1203). Each Homepage's hidden copy ends on a `<nav>` with the four links the drawn Homepage has, in its language's words: the editor (`/app/`, `/<code>/app/`, from `editorUrl`), the source, every change (`CHANGELOG_URL`) and Buy me a coffee (`COFFEE_URL`); `homepageCopy` carries the words, `linkAddress` in `vite.crawler.ts` the addresses, so the two can't drift from the app. A link the drawn page doesn't have is not added (no privacy policy, no language list: the app switches language, it doesn't link). Its data also names its pictures, `image` (that language's Welcome) and `screenshot` (the two editor screenshots the manifest lists), each with its size, and `featureList`, the names of What's inside's rows. Still no rating or review.
- **`robots.txt` and `sitemap.xml`.** Everything may be crawled but `/api/`, and the sitemap lists each language's Homepage at its one address (`/` for English), each with `<lastmod>`, the date of the release that is live (the last in `src/data/releases.json`), never the build's own: a date that moves with every deploy teaches a search engine to ignore it. Every editor (`/app/`, `/<code>/app/`) is not disallowed but asks for no index in its own page (`<meta name="robots" content="noindex">`), which a crawler can only read if it may fetch it.
- **`.well-known/security.txt`** (RFC 9116, ticket 1202). It names the same private channel as `SECURITY.md`, GitHub's private vulnerability report, and the policy is `SECURITY.md` itself. Its `Expires` is 364 days after the build, so every deploy moves it on; a site not deployed for a year shows an expired one. Wrangler uploads the `.well-known` folder like any other. The artifact upload does not unless told to (ticket 1204, above). It has no mail contact: a `security@openbeads.com` would need its own Email Routing rule first.
- **The one address** is `https://openbeads.com/` (`SITE_URL` in `vite.crawler.ts`); a fork sets its own with the `SITE_URL` environment variable at build time. Dev's copy names production's address, so a crawler that finds dev is sent there.
- **The policy still holds.** The data is an inline `<script type="application/ld+json">`, never run, so it needs no hash: a browser leaves a data script alone, and the build hashes only the inline scripts that run (no `type`, an empty one, `module` or a JavaScript type; ticket 1212). Hashing it would only grow the policy by about 55 characters per language, towards the 2000 `_headers` allows on a line.
- **Checked by** `vite.crawler.test.ts`, which builds the app and reads every language's built Homepage and editor. Registering the domain with Google Search Console, Bing Webmaster Tools and Yandex Webmaster is the owner's, by hand.

## The human steps

The steps that need the maintainer's login, card or judgment are in `scripts/backend-wizard.sh`, one phase per run (`h1` to `h9`; h6 is ticket 400's domain, h7 ticket 395's service token, h8 the steps before the public release, ticket 391, h9 the backup's token and first run in its private repo, ticket 396), in the order ticket 71 gives. It opens each dashboard, says what to click, sends each secret straight to Wrangler or GitHub, and writes the ids, site keys and hosts it collects (none secret) to `backend-handoff.local` (gitignored) for the agent.

## Adding a tester

Before the public release both Workers sit behind Cloudflare Access, which lets in only the emails its policies list, by a one-time PIN sent to that email (spec 385). To add a tester:

1. [one.dash.cloudflare.com](https://one.dash.cloudflare.com/) → Access controls → Applications.
2. Open the sign-in application of each host the tester needs then its Allow policy (not the Service Auth policy, which lets in CI's service token).
3. Under Include → Emails, add the tester's address, and save. The policy is shared, so one edit can cover both hosts; check that both applications list it.
4. Send the tester the address. They type their email at the Access page and the PIN that arrives.

To remove a tester, delete the address the same way; their open session ends when it expires (24 hours by default), or at once by revoking their session in the Zero Trust dashboard's user list. Dev stays behind Access for good; production drops it at the public release (ticket 391).

## A fork's own copy

Nothing in the code names this account, so a fork deploys its own copy with its own accounts (spec 385):

1. **Cloudflare.** Its own account. Create the four D1 databases (`npx wrangler d1 create <name>`, a `core` and a `blobs` per Worker) and the two R2 buckets (`npx wrangler r2 bucket create <name>`).
2. **`wrangler.jsonc`.** For each environment: the Worker's `name` and `WORKER_SCRIPT`, `CF_ACCOUNT_ID`, each database's `database_name` and `database_id` (in `d1_databases` and in `CORE_DATABASE_ID` / `BLOBS_DATABASE_ID`), the bucket's `bucket_name`, and the fork's own `GOOGLE_CLIENT_ID` and `TURNSTILE_SITE_KEY`. For dev, its Access team as `ACCESS_TEAM_DOMAIN` and each dev host's Access Audience tag in `ACCESS_AUD`: without the right ones, dev refuses every request (ticket 395). Then, after the first deploy, each Worker's limits and warn levels as dashboard variables (above), at values of the fork's choosing: until they are set, uploads and Reports are refused and the watchdog reports each level as not a number.
3. **Outside services.** Its own Google OAuth client, Turnstile widget, Healthchecks.io checks, and Access applications with a service token for CI (phase `h7`). `scripts/backend-wizard.sh` walks each one; its phases work for any account.
4. **Secrets.** The five in the table above, per Worker, with `wrangler secret put`.
5. **GitHub.** A `production` environment limited to `main`, holding `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. Without them the deploy workflow fails at its first Wrangler step and touches nothing. GitHub keeps a fork's workflows off until its Actions tab turns them on. The weekly backup is not in this repo but in the maintainer's private one, so a fork gets no backup and sets up its own if it wants one (`wrangler d1 export` of both databases, encrypted, in a private repo).
6. **First deploy.** By hand (above) or through the workflow; the smoke check reads the address from Wrangler, so nothing else names a host.

## The installed app's icons and screenshots

`public/manifest.webmanifest` is what a browser's install dialog and a store listing read (ticket 1057): the description in the Homepage's words, the categories, the PNG icons at 192 and 512 px and a maskable one, and two screenshots of the editor with a Starter's Project open, one wide (1366 × 768, the Microsoft Store's smallest desktop size) and one tall (820 × 1180). The icons are the design system's `bd-beads-app-icon.svg` (`docs/design/system/assets/Logos/`) drawn by the browser, never redrawn: the maskable one is the same icon at 80% on its own colour, so a round or squircle mask cuts only background. The screenshots are left out of the offline copy (`NOT_PRECACHED` in `vite.pwa.ts`); `vite.pwa.test.ts` checks that every file the manifest names is in the build at the size it says.

**Remaking them.** After a change to the app icon or to how the editor looks, run `npm run store:images` from the repo root (after `npm ci`; `npx playwright install chromium` once on a new machine). It builds the app, serves it on port 4179 (`E2E_PORT` picks another), and writes `public/icons/bd-beads-app-icon-{192,512,maskable-512}.png`, `public/screenshots/editor-{wide,tall}.png` and each language's link preview picture `public/previews/welcome-<code>.png` (ticket 1056) from `e2e/store/storeImages.spec.ts`. Look at the screenshots and pictures, then commit what changed. A new size goes in that spec and in the manifest together; CI never runs it.

**The Microsoft Store.** The listing is packaged from the live site with PWABuilder (pwabuilder.com: enter `https://openbeads.com`, check its report, then Package for stores → Windows). Enrolling as a Microsoft Store developer and submitting the package need the owner's Microsoft account.
