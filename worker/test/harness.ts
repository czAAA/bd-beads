import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Readable } from 'node:stream'
import { build } from 'esbuild'
import { Miniflare, type Request as MiniflareRequest } from 'miniflare'
import { unstable_readConfig, unstable_splitSqlQuery } from 'wrangler'

/** Miniflare is used directly: `@cloudflare/vitest-pool-workers` supports Vitest 4 only (docs/testing/worker.md). */
const root = resolve(import.meta.dirname, '../..')

/** Turnstile, GraphQL Analytics or Healthchecks. */
export interface Outbound {
  url: string
  method: string
  headers: Record<string, string>
  body: string
}

export interface StartOptions {
  /** Default dev. */
  env?: 'dev' | 'production'
  /** `fixture` adds the tests' own routes and daily hook to the deployed module. */
  entry?: 'worker' | 'fixture'
  /** Over the config's own and `TEST_LEVELS`; `undefined` leaves one unset. */
  vars?: Record<string, string | number | undefined>
  /** Each call is recorded in `outbound` first. Default: `{}`. */
  reply?: (call: Outbound) => Response | Promise<Response>
  /** Besides the environment's own, which they replace by name. */
  ratelimits?: Record<string, { limit: number; period: 10 | 60 }>
  /** Binds this database to something that isn't one, so every query on it throws. */
  brokenDatabase?: 'CORE' | 'BLOBS_DB'
  /** Keeps dev's Access check on; off by default, so the other tests need no Access token. */
  access?: boolean
}

type D1 = Awaited<ReturnType<Miniflare['getD1Database']>>
type R2 = Awaited<ReturnType<Miniflare['getR2Bucket']>>

export interface RunningWorker {
  /** Also takes a full URL, such as another hostname of the Worker. Routed as the platform would: assets or the
   * Worker. */
  fetch(path: string, init?: RequestInit): Promise<Response>
  /** As if at `time`; says how the run ended ('ok' or 'exception'). */
  scheduled(time: Date): Promise<string>
  blobsDb: D1
  coreDb: D1
  r2: R2
  outbound: Outbound[]
  logs: string[]
  dispose(): Promise<void>
}

/** Set in the dashboard, not in `wrangler.jsonc`, so made up here: a test that needs another passes it in `vars`. */
const TEST_LEVELS: Record<string, number> = {
  FEEDBACK_DAILY_LIMIT: 30,
  OPENS_DAILY_LIMIT: 50,
  UPLOAD_CAP_D1_BYTES: 1_990_000,
  UPLOAD_CAP_R2_MB: 90,
  BLOBS_STORAGE_LIMIT_MB: 50,
  WARN_API_REQUESTS: 1000,
  WARN_D1_ROWS_WRITTEN: 1000,
  WARN_BLOBS_DB_MB: 25,
  WARN_CORE_DB_MB: 25,
  WARN_R2_STORAGE_MB: 25,
  WARN_WORKER_ERRORS: 10,
}

/** A changing request must name it in `Origin`. */
export const ORIGIN = 'http://localhost'

/** Wrangler's own type for it is too loose here. */
interface WranglerEnvironment {
  compatibility_date?: string
  compatibility_flags: string[]
  vars: Record<string, string | number | Record<string, string>>
  d1_databases: Array<{ binding: string; database_name?: string; migrations_dir?: string }>
  r2_buckets: Array<{ binding: string; bucket_name?: string }>
  assets?: { binding?: string; run_worker_first?: boolean | string[] }
  triggers: { crons?: string[] }
  ratelimits?: Array<{ name: string; simple: { limit: number; period: 10 | 60 } }>
}

const bundles = new Map<string, Promise<string>>()

function bundle(entry: 'worker' | 'fixture'): Promise<string> {
  let built = bundles.get(entry)
  if (!built) {
    built = build({
      entryPoints: [join(root, entry === 'worker' ? 'worker/src/index.ts' : 'worker/test/fixtureWorker.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
      conditions: ['workerd', 'worker', 'browser'],
      target: 'es2023',
      logLevel: 'silent',
    }).then((result) => result.outputFiles[0].text)
    bundles.set(entry, built)
  }
  return built
}

/** As `wrangler d1 migrations apply` does. */
async function migrate(db: D1, dir: string): Promise<void> {
  for (const file of readdirSync(join(root, dir)).filter((name) => name.endsWith('.sql')).sort()) {
    for (const statement of unstable_splitSqlQuery(readFileSync(join(root, dir, file), 'utf8'))) {
      await db.prepare(statement).run()
    }
  }
}

/** Stands in for the Rate Limiting binding and never starts over: Miniflare's own forgets every count when the clock's
 * minute turns (ticket 1464). */
const RATE_LIMITER = `export default ({ limit }) => {
  const counts = new Map()
  return {
    async limit({ key }) {
      counts.set(key, (counts.get(key) ?? 0) + 1)
      return { success: counts.get(key) <= limit }
    },
  }
}`

/** Call `dispose` when done. */
export async function startWorker(options: StartOptions = {}): Promise<RunningWorker> {
  const config: WranglerEnvironment = unstable_readConfig({ config: join(root, 'wrangler.jsonc'), env: options.env ?? 'dev' })
  const { ACCESS_AUD, ...vars } = config.vars
  if (options.access && ACCESS_AUD !== undefined) vars.ACCESS_AUD = ACCESS_AUD
  const databases = config.d1_databases.filter((db) => db.binding !== options.brokenDatabase)
  const assetsDir = mkdtempSync(join(tmpdir(), 'bd-beads-assets-'))
  writeFileSync(join(assetsDir, 'index.html'), '<!doctype html><title>app</title>')
  const outbound: Outbound[] = []
  const logs: string[] = []
  const limits = {
    ...Object.fromEntries((config.ratelimits ?? []).map((rule) => [rule.name, rule.simple])),
    ...options.ratelimits,
  }
  const miniflare = new Miniflare({
    handleRuntimeStdio(stdout: Readable, stderr: Readable) {
      for (const stream of [stdout, stderr]) {
        stream.on('data', (chunk: Buffer) => logs.push(...String(chunk).split('\n').filter(Boolean)))
      }
    },
    workers: [
      {
        modules: true,
        script: await bundle(options.entry ?? 'worker'),
        compatibilityDate: config.compatibility_date,
        compatibilityFlags: config.compatibility_flags,
        bindings: Object.fromEntries(
          Object.entries({
            ...vars,
            ...TEST_LEVELS,
            ...options.vars,
            ...(options.brokenDatabase ? { [options.brokenDatabase]: 'not a database' } : {}),
          }).filter(([, value]) => value !== undefined),
        ),
        d1Databases: Object.fromEntries(databases.map((db) => [db.binding, db.database_name ?? db.binding])),
        r2Buckets: Object.fromEntries(config.r2_buckets.map((bucket) => [bucket.binding, bucket.bucket_name ?? bucket.binding])),
        wrappedBindings: Object.fromEntries(
          Object.entries(limits).map(([name, { limit }]) => [name, { scriptName: 'rate-limiter', bindings: { limit } }]),
        ),
        assets: {
          directory: assetsDir,
          binding: config.assets?.binding,
          routerConfig: {
            has_user_worker: true,
            invoke_user_worker_ahead_of_assets: false,
            static_routing: { user_worker: Array.isArray(config.assets?.run_worker_first) ? config.assets.run_worker_first : [] },
          },
        },
        outboundService: async (request: MiniflareRequest) => {
          const call = {
            url: request.url,
            method: request.method,
            headers: Object.fromEntries(request.headers),
            body: await request.text(),
          }
          outbound.push(call)
          return options.reply ? options.reply(call) : new Response('{}')
        },
      },
      { name: 'rate-limiter', modules: true, script: RATE_LIMITER },
    ],
  })
  await miniflare.ready
  for (const db of databases) await migrate(await miniflare.getD1Database(db.binding), db.migrations_dir ?? '')
  return {
    fetch: (path, init) =>
      miniflare.dispatchFetch(path.startsWith('/') ? `${ORIGIN}${path}` : path, init as never) as unknown as Promise<Response>,
    async scheduled(time) {
      const worker = await miniflare.getWorker()
      return (await worker.scheduled({ scheduledTime: time, cron: config.triggers.crons?.[0] ?? '' })).outcome
    },
    // A broken BLOBS_DB has no database behind it; a test that breaks it doesn't read it either.
    blobsDb: options.brokenDatabase === 'BLOBS_DB' ? (null as never) : await miniflare.getD1Database('BLOBS_DB'),
    coreDb: options.brokenDatabase === 'CORE' ? (null as never) : await miniflare.getD1Database('CORE'),
    r2: await miniflare.getR2Bucket('BLOBS'),
    outbound,
    logs,
    async dispose() {
      await miniflare.dispose()
      rmSync(assetsDir, { recursive: true, force: true })
    },
  }
}
