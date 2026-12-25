import { fillBlanks } from '../domain/fillBlanks'
import type { Translations } from '../i18n/translations'
import type { IconName } from '../components/ui/icons'
import { controlAction } from '../composables/shell/controlRegistry'

// The Menu's labels the lines point at come from the app, never typed into the copy.

/** The line is for screen readers. */
interface CoffeePromise {
  id: keyof Translations['homepage']['promises']
  icon: IconName
  name: string
  text: string
}

const PROMISES = [
  { id: 'device', icon: 'device' },
  { id: 'offline', icon: 'cloud-off' },
  { id: 'noAds', icon: 'eye-off' },
  { id: 'free', icon: 'check' },
  { id: 'tablets', icon: 'pen-mode' },
  { id: 'mouse', icon: 'mouse' },
  { id: 'shortcuts', icon: 'keyboard' },
] as const satisfies readonly Pick<CoffeePromise, 'id' | 'icon'>[]

/** In the order the sheet's legend and a phone's list show them. */
export function coffeePromises(t: Translations): CoffeePromise[] {
  const blanks = { menu: controlAction('strip-menu').name(t), help: t.panels.menu.help, shortcuts: t.shortcutsHelp.title }
  return PROMISES.map(({ id, icon }) => {
    const copy = t.homepage.promises[id]
    return { id, icon, name: copy.name, text: id === 'shortcuts' ? fillBlanks(copy.text, blanks) : copy.text }
  })
}

/** The line is for screen readers. */
interface CoffeeAct {
  id: 'openSource' | 'sayHello'
  icon: IconName
  name: string
  text: string
}

/** In the order they are shown. */
export function coffeeActs(t: Translations): CoffeeAct[] {
  const sayHello = fillBlanks(t.homepage.sayHello.text, { menu: controlAction('strip-menu').name(t), feedback: t.panels.menu.sendFeedback })
  return [
    { id: 'openSource', icon: 'code', name: t.homepage.openSource.name, text: t.homepage.openSource.text },
    { id: 'sayHello', icon: 'message', name: t.homepage.sayHello.name, text: sayHello },
  ]
}

export function coffeeRows(t: Translations): (CoffeePromise | CoffeeAct)[] {
  return [...coffeePromises(t), ...coffeeActs(t)]
}
