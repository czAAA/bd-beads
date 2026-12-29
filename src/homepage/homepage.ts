import { createApp, h } from 'vue'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/design-values.css'
import '../styles/controls.css'
import '../styles/contrast.css'
import '../style.css'
import '../styles/boxHandoff.css'
import { followDeviceTheme } from '../theme/theme'
import { currentThemePick } from '../theme/useThemePick'
import { followAddressLocale, pagesBase } from '../i18n/addressLocale'
import { loadLocale } from '../i18n/useI18n'
import { browserDevicePreferences } from '../services/devicePreferences'
import { browserLibraryStore } from '../services/libraryStore'
import { browserAppUpdates, startOfflineShell } from '../services/offlineShell'
import { browserOpeningNote } from '../services/openingNote'
import { browserShelfStore } from '../services/shelfStore'
import { browserDeletedStore } from '../services/deletedStore'
import { browserActivityLogStore } from '../services/activityLogStore'
import { browserSinceFileStore } from '../services/sinceFileStore'
import type { Shelf } from '../domain/shelf'
import { downloadFile } from '../services/fileDownload'
import { packLibraryFile } from '../services/projectFileCodec'
import { useProjectLibrary } from '../composables/project/useProjectLibrary'
import { libraryFileName } from '../domain/projectFile'
import { firstProjectAddress, firstStarterAddress, newProjectAddress, projectAddress, savedProjectsAddress } from '../domain/openingAddress'
import type { Project } from '../domain/project'
import type { SealedProject } from '../domain/sealedProject'
import { signInAddress } from '../domain/account'
import { browserAccount } from '../services/account'
import { browserFeedback } from '../services/feedback'
import { notesFromBase } from '../services/notesFile'
import { browserPictureStore } from '../services/pictureStore'
import { leaveWithBox } from './boxHandoff'
import { keepDemoCopy, type DemoSnapshot } from './demoCopy'
import { editorUrl, hasArrived, markArrived, shouldOpenEditor, WHATS_NEW_HASH } from './homepageRoute'
import HomePage from './HomePage.vue'
import { browserInstallApp } from '../services/installApp'
import { keepPreviewsAsked } from '../services/previewFeatures'

// Its own page beside the editor, so it starts the same way main.ts does.
followDeviceTheme(window, document.documentElement, currentThemePick)

const base = import.meta.env.BASE_URL
// A language's code in the address is the device's language from now on, read before it is loaded.
followAddressLocale(browserDevicePreferences.get('locale'))
// `?preview=academy` works on any page.
keepPreviewsAsked()
/** Under the address's language folder when it names one, so the way in keeps the code. */
const editor = () => editorUrl(pagesBase())

/** The content leaves first and the canvas box grows into the editor's. */
async function goToEditor(address = editor()) {
  await leaveWithBox(document.querySelector('.homepage'))
  location.assign(address)
}

/** Begun with the page and not waited for: the page shows after the count alone. */
const libraryStarted = browserLibraryStore.start()

/** Opened once the library has started. A gated Project, or one that didn't open, stays stored. */
let library: ReturnType<typeof useProjectLibrary> | undefined
const openLibrary = async () => {
  if ((await libraryStarted) === 'unopened') throw new Error('The library could not be opened')
  return (library ??= useProjectLibrary(browserLibraryStore, { held: browserOpeningNote.read()?.id }))
}

/** At the demo's view, as every way in leaves. */
async function openDemoCopy(snapshot: DemoSnapshot) {
  let opened: Awaited<ReturnType<typeof openLibrary>>
  try {
    opened = await openLibrary()
  } catch {
    // The Projects couldn't be opened: the editor's own address says so, with Reload.
    await goToEditor()
    return
  }
  const id = await keepDemoCopy(snapshot, { library: opened, pictures: browserPictureStore, makerName: browserDevicePreferences.get('makerName').value })
  await goToEditor(projectAddress(editor(), id, snapshot.view))
}

/** A sealed Project is written from its stored form. */
async function exportAll(projects: Project[], sealed: SealedProject[], shelf: Shelf) {
  await downloadFile(libraryFileName(), await packLibraryFile(projects, sealed.map((project) => project.stored), new Map(), shelf, browserActivityLogStore.read()), 'application/json')
}

// The browser may offer its install dialog early.
browserInstallApp()

// Only the language in use is fetched before the page starts.
void Promise.all([loadLocale(browserDevicePreferences.get('locale').value), browserLibraryStore.count()]).then(([, counted]) => {
  // A maker with Projects who opens the main address as a tab's first page lands in the editor.
  if (shouldOpenEditor(counted, hasArrived())) {
    location.replace(editor())
    return
  }
  markArrived()
  createApp({
    render: () =>
      h(HomePage, {
        // An unknown count is shown as none, with the Saved Projects list saying why.
        projectCount: counted === 'unopened' ? 0 : counted,
        libraryUnopened: counted === 'unopened',
        feedback: browserFeedback,
        shelfStore: browserShelfStore,
        deletedStore: browserDeletedStore,
        activityLogStore: browserActivityLogStore,
        downloadFile,
        pictureStore: browserPictureStore,
        sinceFiles: browserSinceFileStore,
        notes: notesFromBase(base),
        atWhatsNew: location.hash === WHATS_NEW_HASH,
        updates: browserAppUpdates,
        // A signed-in person's change of language or theme here is sent as the editor sends it.
        account: browserAccount,
        // Decoded only when the Menu shows Saved Projects or Open editor from here keeps the demo's Project.
        openLibrary,
        onMakeFirstProject: () => goToEditor(firstProjectAddress(editor())),
        onStartFromStarter: () => goToEditor(firstStarterAddress(editor())),
        onOpenEditor: () => goToEditor(),
        onCreateAccount: () => goToEditor(signInAddress(editor())),
        onOpenSavedProjects: () => goToEditor(savedProjectsAddress(editor())),
        // The Menu's rows only the editor can do.
        onNewProject: () => goToEditor(newProjectAddress(editor())),
        onOpenProject: (id: string) => goToEditor(projectAddress(editor(), id)),
        onOpenDemoCopy: openDemoCopy,
        onExportAll: exportAll,
      }),
  }).mount('#app')

  // A first visit that lands here still downloads the offline copy of the whole app.
  startOfflineShell(base)
})
