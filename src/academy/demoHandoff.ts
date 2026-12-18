import { useProjectLibrary } from '../composables/project/useProjectLibrary'
import { projectAddress } from '../domain/openingAddress'
import type { Project } from '../domain/project'
import { keepDemoCopy } from '../homepage/demoCopy'
import { editorUrl } from '../homepage/homepageRoute'
import { pagesBase } from '../i18n/addressLocale'
import { browserDevicePreferences } from '../services/devicePreferences'
import { browserLibraryStore } from '../services/libraryStore'
import { browserOpeningNote } from '../services/openingNote'
import { browserPictureStore } from '../services/pictureStore'

/** A live demo's Open editor from here (ticket 1397), by What's inside's path (Homepage card, ticket 0879): a copy of
 * the demo's Project kept in the beader's library, and the editor opened on it. Where the library couldn't be opened,
 * the editor's own address says so, with Reload. */
export async function openDemoCopy(project: Project): Promise<void> {
  const editor = editorUrl(pagesBase())
  if ((await browserLibraryStore.start()) === 'unopened') {
    location.assign(editor)
    return
  }
  const library = useProjectLibrary(browserLibraryStore, { held: browserOpeningNote.read()?.id })
  const id = await keepDemoCopy({ project }, { library, pictures: browserPictureStore, makerName: browserDevicePreferences.get('makerName').value })
  location.assign(projectAddress(editor, id))
}
