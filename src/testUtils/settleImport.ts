import { flushPromises } from '@vue/test-utils'

/** Unpacking a gzip runs on streams, which one flushPromises doesn't outwait. */
export async function settleImport(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 30))
  await flushPromises()
}
