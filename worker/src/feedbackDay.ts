import { numberVar, type Env } from './env'

// The per-minute limits stop a burst; this stops a slow flood, which would fill the docs repo with issues under every
// warn level.

/** UTC, as the table keys it. */
function dayOf(now: Date): string {
  return now.toISOString().slice(0, 10)
}

/** One statement, so two Reports at once can't both take the last place; past the limit it writes nothing, so a
 * flood costs no rows. A limit that isn't a number refuses: the safe reading of a mistyped dashboard variable. */
export async function takeReport(env: Env, now: Date): Promise<boolean> {
  const limit = numberVar(env, 'FEEDBACK_DAILY_LIMIT')
  if (!(limit >= 0)) return false
  const row = await env.CORE.prepare(
    `INSERT INTO feedback_days (day, reports) VALUES (?1, 1)
     ON CONFLICT (day) DO UPDATE SET reports = reports + 1 WHERE reports <= ?2
     RETURNING reports`,
  )
    .bind(dayOf(now), limit)
    .first<{ reports: number }>()
  return row !== null && row.reports <= limit
}

/** On the row `takeReport` made with the same `now`. A count that fails is only logged: the Report itself still goes
 * through. */
export async function countLostScreenshot(env: Env, now: Date): Promise<void> {
  try {
    await env.CORE.prepare('UPDATE feedback_days SET lost_screenshots = lost_screenshots + 1 WHERE day = ?1').bind(dayOf(now)).run()
  } catch (error) {
    console.error('feedback: lost screenshot not counted', error)
  }
}

/** `reports` is the limit plus one once a Report was refused. */
export async function feedbackToday(env: Env, now: Date): Promise<{ reports: number; lostScreenshots: number }> {
  const row = await env.CORE.prepare('SELECT reports, lost_screenshots AS lostScreenshots FROM feedback_days WHERE day = ?1')
    .bind(dayOf(now))
    .first<{ reports: number; lostScreenshots: number }>()
  return row ?? { reports: 0, lostScreenshots: 0 }
}
