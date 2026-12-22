import type { VueWrapper } from '@vue/test-utils'
import type { Locale } from '../domain/locale'
import { choosePanelOption } from './choosePanelOption'

export async function chooseLanguage(wrapper: Pick<VueWrapper, 'find'>, locale: Locale): Promise<void> {
  await choosePanelOption(wrapper, 'language-switcher', locale)
}
