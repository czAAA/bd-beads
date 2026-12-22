import { accessRefusal } from './access'
import { handleApi, healthRoute, type Route } from './api'
import type { Env } from './env'
import { feedbackRoute } from './feedback'
import { openedRoute } from './opened'
import { deleteEndedSessions } from './sessions'
import { settingsRoute } from './settings'
import { signInRoutes } from './signIn'
import { runWatchdog, watchdogDeps, type DailyHook } from './watchdog/run'

/** The parts besides those every Worker has. */
interface WorkerParts {
  routes?: Route[]
  daily?: DailyHook[]
}

/** Called only for /api/* (`run_worker_first`) and the Cron Trigger. Built by a function so the tests can add parts
 * of their own. */
export function createWorker({ routes = [], daily = [] }: WorkerParts = {}): ExportedHandler<Env> {
  const all = [healthRoute, feedbackRoute, ...signInRoutes, settingsRoute, openedRoute, ...routes]
  return {
    async fetch(request, env) {
      const refused = await accessRefusal(request, env)
      if (refused) return refused
      if (new URL(request.url).pathname.startsWith('/api/')) return handleApi(request, env, all)
      // Reached only for a path with no static asset; the assets' own 404 answers it.
      return env.ASSETS.fetch(request)
    },
    async scheduled(controller, env) {
      await runWatchdog(env, controller.scheduledTime, watchdogDeps(env, [deleteEndedSessions, ...daily]))
    },
  }
}

export default createWorker()
