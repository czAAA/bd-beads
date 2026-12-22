import { onScopeDispose, shallowRef, type ShallowRef } from 'vue'
import { browserInstallApp, type InstallWay } from '../../services/installApp'

/** Kept current as the browser offers its dialog or the app gets installed. `installedApart`: an Installed app with
 * a Project library of its own. */
export function useInstallApp(): { way: Readonly<ShallowRef<InstallWay>>; installedApart: boolean; prompt: () => void } {
  const app = browserInstallApp()
  const way = shallowRef(app.way())
  onScopeDispose(app.subscribe(() => (way.value = app.way())))
  return { way, installedApart: app.installedApart(), prompt: () => app.prompt() }
}
