import { databaseSize } from './d1'
import type { Env } from './env'
import { ApiError, json } from './errors'
import { disabledFeatures, FEATURE_OFF_RETRY_SECONDS, type FeatureName } from './features'

export interface RequestContext {
  request: Request
  env: Env
  url: URL
  params: Record<string, string>
  /** Set by the size-cap guard, in bytes. */
  bodyCap?: number
}

/** Refuses by throwing an `ApiError`. Guards run in order, before the handler. */
export type Guard = (rc: RequestContext) => void | Promise<void>

export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** Under /api, with `:name` segments for parameters. */
  path: string
  /** The `api` switch always applies, so a route names only its own feature. */
  feature?: FeatureName
  guards?: Guard[]
  handler(rc: RequestContext): Response | Promise<Response>
  /** For a page load (Google's way back), which returns to the app instead of answering JSON. */
  refuse?(error: ApiError, request: Request, env: Env): Response
}

/** They change nothing, so they skip the Origin check. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function match(route: Route, method: string, pathname: string): Record<string, string> | null {
  // HEAD gets what GET would (monitors often probe with it); the runtime drops the body.
  if (route.method !== method && !(route.method === 'GET' && method === 'HEAD')) return null
  const want = route.path.split('/')
  const got = pathname.split('/')
  if (want.length !== got.length) return null
  const params: Record<string, string> = {}
  for (const [index, segment] of want.entries()) {
    if (!segment.startsWith(':')) {
      if (segment !== got[index]) return null
      continue
    }
    const value = decoded(got[index])
    if (value === null) return null
    params[segment.slice(1)] = value
  }
  return params
}

/** Null for a broken percent-escape (`%E0%A4%A`): it is answered `not-found`, never a crash the watchdog would
 * count. */
function decoded(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

/** Health skips the kill switches, so a switched-off feature never looks like a dead Worker. Only `ApiError`s become
 * refusals; anything else is rethrown as the crash it is. */
export async function handleApi(request: Request, env: Env, routes: Route[]): Promise<Response> {
  const url = new URL(request.url)
  let route: Route | undefined
  try {
    if (!SAFE_METHODS.has(request.method) && request.headers.get('Origin') !== url.origin) {
      throw new ApiError('forbidden-origin')
    }
    const found = routes
      .map((route) => ({ route, params: match(route, request.method, url.pathname) }))
      .find((candidate) => candidate.params !== null)
    route = found?.route
    if (found?.route !== healthRoute) {
      const off = disabledFeatures(env)
      const feature = off.has('api') ? 'api' : found?.route.feature
      if (feature && off.has(feature)) throw new ApiError('feature-off', { feature }, FEATURE_OFF_RETRY_SECONDS)
    }
    if (!found) throw new ApiError('not-found')
    const rc: RequestContext = { request, env, url, params: found.params ?? {} }
    for (const guard of found.route.guards ?? []) await guard(rc)
    return await found.route.handler(rc)
  } catch (error) {
    if (error instanceof ApiError) return route?.refuse?.(error, request, env) ?? error.toResponse()
    throw error
  }
}

/** Reads each database once, so "up" means "can reach its storage". Behind Access on both Workers with no bypass: CI
 * reaches it with a service token. */
export const healthRoute: Route = {
  method: 'GET',
  path: '/api/health',
  async handler({ env }) {
    const body = { worker: env.WORKER_NAME, version: env.VERSION ?? 'unknown' }
    try {
      await Promise.all([databaseSize(env.CORE), databaseSize(env.BLOBS_DB)])
    } catch (error) {
      console.error('Health: a database could not be read', error)
      return json({ ok: false, ...body }, 503)
    }
    return json({ ok: true, ...body })
  },
}
