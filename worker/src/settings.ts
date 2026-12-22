import { parseSettingsChanges } from '../../src/domain/keptSettings'
import type { Route } from './api'
import { readJson } from './body'
import type { Env } from './env'
import { ApiError, json } from './errors'
import { rateLimit, sizeCap, type RateLimitRule } from './guards'
import { requireAccount } from './sessions'

// The later change wins, setting by setting.

/** A person changes a setting a few times in a row at most, and each change is one request. */
const SETTINGS_RATE: RateLimitRule = { binding: 'SETTINGS_RATE', periodSeconds: 60 }
/** Not a tuning knob: two settings are under 300 bytes, so this only keeps a flood's body out of memory. */
const SETTINGS_BODY_CAP_BYTES = 4 * 1024

/** `changedAt` is in epoch milliseconds. */
interface HeldSetting {
  value: string
  changedAt: number
}

export async function settingsOf(env: Env, accountId: string): Promise<Record<string, HeldSetting>> {
  const { results } = await env.CORE.prepare('SELECT name, value, changed_at FROM settings WHERE account_id = ?1')
    .bind(accountId)
    .all<{ name: string; value: string; changed_at: number }>()
  return Object.fromEntries(results.map((row) => [row.name, { value: row.value, changedAt: row.changed_at }]))
}

/** An equal time changes nothing. */
const KEEP_THE_LATER = `INSERT INTO settings (account_id, name, value, changed_at) VALUES (?1, ?2, ?3, ?4)
  ON CONFLICT (account_id, name) DO UPDATE SET value = excluded.value, changed_at = excluded.changed_at
  WHERE excluded.changed_at > settings.changed_at`

/** A time in the future counts as now. Answers with what the account now holds. */
export const settingsRoute: Route = {
  method: 'POST',
  path: '/api/settings',
  feature: 'settings',
  guards: [sizeCap(() => SETTINGS_BODY_CAP_BYTES)],
  async handler(rc) {
    const account = await requireAccount(rc)
    // Counted per account, so it runs once the session has named one. No Turnstile: a token is single-use.
    await rateLimit(SETTINGS_RATE, () => account.id)(rc)
    const changes = parseSettingsChanges(await readJson(rc))
    if (!changes) throw new ApiError('bad-request')
    const now = Date.now()
    const writes = Object.entries(changes).map(([name, { value, changedAt }]) =>
      rc.env.CORE.prepare(KEEP_THE_LATER).bind(account.id, name, value, Math.min(changedAt, now)),
    )
    if (writes.length) await rc.env.CORE.batch(writes)
    return json({ settings: await settingsOf(rc.env, account.id) })
  },
}
