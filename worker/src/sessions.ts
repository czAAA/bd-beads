import type { RequestContext } from './api'
import { readCookie, setCookie } from './cookies'
import type { Env } from './env'
import { ApiError } from './errors'
import { base64url, randomId, sha256 } from './secrets'

// Every route that acts for an account takes it from here, never from the request, so no account reaches another's.

/** Before its `__Host-` prefix. */
const SESSION_COOKIE = 'openbeads-session'
/** 90 days from the sign-in, not made longer by use. */
const SESSION_SECONDS = 90 * 24 * 60 * 60

export interface Account {
  id: string
  email: string
  plan: string
}

/** Only the hash is kept, so a copy of the table signs nobody in. */
async function hashOf(id: string): Promise<string> {
  return base64url(await sha256(id))
}

/** Null with no session, an unknown one or one past its time. */
async function sessionAccount({ request, env }: Pick<RequestContext, 'request' | 'env'>): Promise<Account | null> {
  const id = readCookie(request, env, SESSION_COOKIE)
  if (!id) return null
  return env.CORE.prepare(
    `SELECT accounts.id, accounts.email, accounts.plan FROM sessions JOIN accounts ON accounts.id = sessions.account_id
     WHERE sessions.id_hash = ?1 AND sessions.expires_at > ?2`,
  )
    .bind(await hashOf(id), Date.now())
    .first<Account>()
}

export async function requireAccount(rc: Pick<RequestContext, 'request' | 'env'>): Promise<Account> {
  const account = await sessionAccount(rc)
  if (!account) throw new ApiError('signed-out')
  return account
}

/** Returns the `Set-Cookie` that holds its id. */
export async function startSession(env: Env, accountId: string, now: number): Promise<string> {
  const id = randomId()
  await env.CORE.prepare('INSERT INTO sessions (id_hash, account_id, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(await hashOf(id), accountId, now, now + SESSION_SECONDS * 1000)
    .run()
  return setCookie(env, SESSION_COOKIE, id, SESSION_SECONDS)
}

/** No other session ends. Returns the `Set-Cookie` that clears the cookie. */
export async function endSession({ request, env }: Pick<RequestContext, 'request' | 'env'>): Promise<string> {
  const id = readCookie(request, env, SESSION_COOKIE)
  if (id) await env.CORE.prepare('DELETE FROM sessions WHERE id_hash = ?1').bind(await hashOf(id)).run()
  return clearedSession(env)
}

export function clearedSession(env: Env): string {
  return setCookie(env, SESSION_COOKIE, '', 0)
}

/** So the table doesn't grow. */
export async function deleteEndedSessions(env: Env, now: Date): Promise<void> {
  await env.CORE.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now.getTime()).run()
}
