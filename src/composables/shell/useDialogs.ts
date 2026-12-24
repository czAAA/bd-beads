import { computed, shallowRef, type Ref, type WritableComputedRef } from 'vue'

type DialogId =
  | 'delete-all'
  | 'reset-progress'
  | 'remove-frame'
  | 'remove-line'
  | 'technique-change'
  | 'remove-color'
  | 'remove-section'
  | 'replace-bead'
  | 'import-switch'
  | 'import-clash'
  | 'switch-project'
  | 'delete-all-projects'
  | 'shelf-import'
  | 'place-motif'
  | 'leave-converter'
  | 'convert-step-info'
  | 'feedback'
  | 'open-large-project'
  | 'remove-reference-image'
  | 'delete-account'
  | 'open-elsewhere'

interface Asked {
  id: DialogId
  value: unknown
}

export interface Dialogs {
  /** The one value the shell keeps for every dialog. */
  open: Readonly<Ref<DialogId | undefined>>
  /** Set to ask, `undefined` to close. One flow owns each id. */
  question: <T>(id: DialogId) => WritableComputedRef<T | undefined>
  /** For a dialog that asks about nothing: true while it is asked. */
  flag: (id: DialogId) => WritableComputedRef<boolean>
}

/** One shows at a time, and one asked while another shows waits behind it, still pending for its flow, so it is
 * neither drawn over the other nor lost. */
export function useDialogs(): Dialogs {
  const asked = shallowRef<readonly Asked[]>([])

  const find = (id: DialogId) => asked.value.find((each) => each.id === id)

  function ask(id: DialogId, value: unknown) {
    asked.value = find(id) ? asked.value.map((each) => (each.id === id ? { id, value } : each)) : [...asked.value, { id, value }]
  }

  function close(id: DialogId) {
    if (find(id)) asked.value = asked.value.filter((each) => each.id !== id)
  }

  function question<T>(id: DialogId) {
    return computed<T | undefined>({
      get: () => find(id)?.value as T | undefined,
      set: (value) => (value === undefined ? close(id) : ask(id, value)),
    })
  }

  function flag(id: DialogId) {
    return computed<boolean>({
      get: () => find(id) !== undefined,
      set: (on) => (on ? ask(id, true) : close(id)),
    })
  }

  return { open: computed(() => asked.value[0]?.id), question, flag }
}
