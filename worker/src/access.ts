import type { Env } from './env'
import { ApiError } from './errors'
import { fetchWithin, logOutsideFailure } from './outside'

/** `askedAt` counts failed tries too. One copy per isolate. */
let teamKeys: { team: string; keys: Map<string, CryptoKey>; askedAt: number } | null = null
/** Sooner when a token names a key not seen, at most once a minute. */
const KEYS_KEPT_MS = 60 * 60 * 1000
const REFETCH_AT_MOST_EVERY_MS = 60 * 1000
/** Clock difference between Access and the Worker. */
const LEEWAY_SECONDS = 60

/** Checked in the Worker too, so a mistake in the Access setup can't open dev. Null lets the request through; only
 * dev sets `ACCESS_AUD`. */
export async function accessRefusal(request: Request, env: Env): Promise<Response | null> {
  if (!env.ACCESS_AUD) return null
  const audience = env.ACCESS_AUD[new URL(request.url).hostname]
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion')
  const valid = !!audience && !!env.ACCESS_TEAM_DOMAIN && !!jwt && (await validToken(jwt, env.ACCESS_TEAM_DOMAIN, audience))
  return valid ? null : new ApiError('access-required').toResponse()
}

interface Claims {
  iss?: unknown
  aud?: unknown
  exp?: unknown
  nbf?: unknown
}

async function validToken(jwt: string, team: string, audience: string): Promise<boolean> {
  const parts = jwt.split('.')
  if (parts.length !== 3) return false
  const [head, body, signature] = parts
  const header = decodeJson(head) as { alg?: unknown; kid?: unknown } | null
  const claims = decodeJson(body) as Claims | null
  if (!header || !claims || header.alg !== 'RS256' || typeof header.kid !== 'string') return false
  const key = await signingKey(team, header.kid)
  const bytes = base64urlBytes(signature)
  if (!key || !bytes) return false
  const signed = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes, new TextEncoder().encode(`${head}.${body}`))
  if (!signed) return false
  const now = Date.now() / 1000
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  return (
    claims.iss === team &&
    audiences.includes(audience) &&
    typeof claims.exp === 'number' &&
    claims.exp + LEEWAY_SECONDS > now &&
    (claims.nbf === undefined || (typeof claims.nbf === 'number' && claims.nbf - LEEWAY_SECONDS <= now))
  )
}

/** Null when there is none or they can't be fetched. */
async function signingKey(team: string, kid: string): Promise<CryptoKey | null> {
  const kept = teamKeys?.team === team ? teamKeys : null
  const age = kept ? Date.now() - kept.askedAt : Number.POSITIVE_INFINITY
  const known = age < KEYS_KEPT_MS ? kept?.keys.get(kid) : undefined
  if (known || age < REFETCH_AT_MOST_EVERY_MS) return known ?? null
  teamKeys = { team, keys: kept?.keys ?? new Map(), askedAt: Date.now() }
  try {
    teamKeys.keys = await fetchKeys(team)
  } catch (error) {
    logOutsideFailure("Access: the team's keys could not be fetched", error)
    return null
  }
  return teamKeys.keys.get(kid) ?? null
}

async function fetchKeys(team: string): Promise<Map<string, CryptoKey>> {
  const response = await fetchWithin(`${team}/cdn-cgi/access/certs`)
  if (!response.ok) throw new Error(`certs answered ${response.status}`)
  const { keys } = await response.json<{ keys: Array<JsonWebKey & { kid: string }> }>()
  const imported = await Promise.all(
    keys.map(async (jwk) => {
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
      return [jwk.kid, key] as const
    }),
  )
  return new Map(imported)
}

function base64urlBytes(text: string): Uint8Array | null {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}

/** Null when it is neither base64url nor JSON. */
export function decodeJson(text: string): unknown {
  const bytes = base64urlBytes(text)
  if (!bytes) return null
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}
