import { deleteBlobsOf } from './blobs'
import type { Env } from './env'
import { disabledFeatures } from './features'
import type { Account } from './sessions'

// The first sign-in with an unknown address makes the account, so there is no separate sign-up.

export interface GoogleIdentity {
  sub: string
  email: string
}

const FIELDS = 'id, email, plan'

/** `paused`: an unknown address while the `sign-up` switch is off; `taken`: its account holds another Google id.
 * Google's id is looked up first, so a person whose address changed is still the same account. */
export async function accountForGoogle(env: Env, identity: GoogleIdentity, now: number): Promise<Account | 'paused' | 'taken'> {
  const email = identity.email.toLowerCase()
  const db = env.CORE
  const known = await db.prepare(`SELECT ${FIELDS} FROM accounts WHERE google_sub = ?1`).bind(identity.sub).first<Account>()
  if (known) {
    if (known.email === email) return known
    // Left as it was when another account already holds the new address: an address belongs to one account.
    const moved = await db.prepare(`UPDATE OR IGNORE accounts SET email = ?2 WHERE id = ?1 RETURNING ${FIELDS}`).bind(known.id, email).first<Account>()
    return moved ?? known
  }
  // An account made by an email link has no Google id and takes this one. One with another id is not reached by its
  // address, which a company or school may have given to a new person.
  const byEmail = await db
    .prepare(`UPDATE accounts SET google_sub = ?2 WHERE email = ?1 AND google_sub IS NULL RETURNING ${FIELDS}`)
    .bind(email, identity.sub)
    .first<Account>()
  if (byEmail) return byEmail
  if (await db.prepare('SELECT id FROM accounts WHERE email = ?1').bind(email).first()) return 'taken'
  if (disabledFeatures(env).has('sign-up')) return 'paused'
  // Two first sign-ins at once make one account: the second insert is ignored and reads the first's row, by Google's id,
  // so an address another id took in between is not reached either.
  await db
    .prepare('INSERT OR IGNORE INTO accounts (id, email, google_sub, plan, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(crypto.randomUUID(), email, identity.sub, 'free', now)
    .run()
  const made = await db.prepare(`SELECT ${FIELDS} FROM accounts WHERE google_sub = ?1`).bind(identity.sub).first<Account>()
  return made ?? 'taken'
}

/** The blobs go first, so none is ever left without an account. Each step is safe to repeat, so a retry finishes a
 * deletion that failed halfway. */
export async function deleteAccount(env: Env, id: string): Promise<void> {
  await deleteBlobsOf(env, id)
  await env.CORE.batch([
    env.CORE.prepare('DELETE FROM sessions WHERE account_id = ?1').bind(id),
    env.CORE.prepare('DELETE FROM settings WHERE account_id = ?1').bind(id),
    env.CORE.prepare('DELETE FROM accounts WHERE id = ?1').bind(id),
  ])
}
