import type { ComponentInternalInstance } from 'vue'

/** Only a Tooltip around a button: the Tooltip they show belongs to whoever uses them too. */
const WRAPPERS = ['IconButton']

/** Vue's own bookkeeping, not part of its public types. */
const writer = (instance: ComponentInternalInstance): ComponentInternalInstance | null => (instance.vnode as unknown as { ctx: ComponentInternalInstance | null }).ctx

const nameOf = (instance: ComponentInternalInstance): string => instance.type.__name ?? ''

/** Space-separated: the `<AppTooltip>` writer and, if it is a wrapper, the wrapper's writer. */
export function tooltipOwners(self: ComponentInternalInstance | null): string {
  const names: string[] = []
  for (let owner = self && writer(self); owner; owner = writer(owner)) {
    names.push(nameOf(owner))
    if (!WRAPPERS.includes(nameOf(owner))) break
  }
  return names.join(' ')
}
