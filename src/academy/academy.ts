import { createApp, h } from 'vue'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/design-values.css'
import '../styles/controls.css'
import '../styles/contrast.css'
import '../style.css'
import { followDeviceTheme } from '../theme/theme'
import { currentThemePick } from '../theme/useThemePick'
import { followAddressLocale } from '../i18n/addressLocale'
import { loadLocale } from '../i18n/useI18n'
import { browserAccount } from '../services/account'
import { browserDevicePreferences } from '../services/devicePreferences'
import { browserFeedback } from '../services/feedback'
import { browserLibraryStore } from '../services/libraryStore'
import { keepPreviewsAsked, previewFeatureOn } from '../services/previewFeatures'
import type { Project } from '../domain/project'
import PageNotFound from '../components/shell/PageNotFound.vue'
import AcademyPage from './AcademyPage.vue'
import { academySlugOf } from './academyRoute'
import { articleIn } from './articles'

// The Academy's pages (ticket 1392, ADR 0111): the index and each Article, built pages beside the Homepage and the
// editor. Where the Academy is not on (openbeads.com until it launches) or the address names no Article, the page is
// the not-found page, as the host's own for an address with none.
followDeviceTheme(window, document.documentElement, currentThemePick)
followAddressLocale(browserDevicePreferences.get('locale'))
keepPreviewsAsked()

const base = import.meta.env.BASE_URL
const slug = academySlugOf(location.pathname, base)
const found = previewFeatureOn('academy') && (slug === '' || articleIn(slug, 'en') !== undefined)

void Promise.all([loadLocale(browserDevicePreferences.get('locale').value), found ? browserLibraryStore.count() : 0]).then(([, counted]) => {
  if (!found) {
    createApp({ render: () => h(PageNotFound, { homepage: base }) }).mount('#app')
    return
  }
  createApp({
    render: () =>
      h(AcademyPage, {
        slug,
        projectCount: counted === 'unopened' ? 0 : counted,
        libraryUnopened: counted === 'unopened',
        feedback: browserFeedback,
        account: browserAccount,
        onLeave: (address: string) => location.assign(address),
        // A live demo's Open editor from here (ticket 1397), loaded with the demo.
        onOpenDemoCopy: async (project: Project) => (await import('./demoHandoff')).openDemoCopy(project),
      }),
  }).mount('#app')
})
