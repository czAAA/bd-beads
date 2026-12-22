import { vi } from 'vitest'

/** Both spy on Storage.prototype, so a test needs `vi.restoreAllMocks()` afterwards. */

/** Pass `key` to count only that key's writes. */
export function spyOnStorageWrites(key?: string) {
  const setItem = vi.spyOn(Storage.prototype, 'setItem')
  setItem.mockClear()

  return {
    get count(): number {
      return setItem.mock.calls.filter(([writtenKey]) => key === undefined || writtenKey === key).length
    },
  }
}

/** Like a browser out of quota, only for `key` when given. Returns the spy so a test can restore real writes mid-run
 * and watch the app recover. */
export function refuseStorageWrites(key?: string) {
  const realSetItem = Storage.prototype.setItem

  return vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(function (this: Storage, writtenKey: string, value: string) {
      if (key === undefined || writtenKey === key) {
        throw new DOMException('exceeded the quota', 'QuotaExceededError')
      }
      realSetItem.call(this, writtenKey, value)
    })
}
