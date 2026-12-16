import { onScopeDispose, shallowRef, type ShallowRef } from 'vue'
import { browserInstallApp, type InstallWay } from '../../services/installApp'

/** The Menu's Install app (ticket 1385): how this browser installs, kept current as the browser offers its dialog or
 * the app gets installed, and whether this is an Installed app with a Project library of its own. */
export function useInstallApp(): { way: Readonly<ShallowRef<InstallWay>>; installedApart: boolean; prompt: () => void } {
  const app = browserInstallApp()
  const way = shallowRef(app.way())
  onScopeDispose(app.subscribe(() => (way.value = app.way())))
  return { way, installedApart: app.installedApart(), prompt: () => app.prompt() }
}
