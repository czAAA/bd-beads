import type { RequestContext } from './api'
import { ApiError } from './errors'

/** Nothing is read until a store reads it, so an R2 upload passes straight through: a Worker has 128 MB, an upload
 * may be 90. */
export interface Upload {
  body: ReadableStream<Uint8Array>
  /** Null when the body is sent in chunks without a Content-Length. */
  size: number | null
  cap: number
}

/** A handler takes its body only through this or `readBody`. */
export function upload(rc: RequestContext): Upload {
  const declared = rc.request.headers.get('Content-Length')
  return {
    body: rc.request.body ?? new Response(new Uint8Array()).body!,
    size: declared === null ? null : Number(declared),
    cap: rc.bodyCap ?? Number.POSITIVE_INFINITY,
  }
}

/** Refused once streamed bytes pass the cap, whatever the declared length said. Holds the body in memory: only for a
 * D1 blob or a JSON request, never an R2 upload. */
export async function readBody(source: Upload): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = source.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > source.cap) {
      await reader.cancel()
      throw new ApiError('too-large', { cap: source.cap })
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export async function readJson(rc: RequestContext): Promise<unknown> {
  const bytes = await readBody(upload(rc))
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new ApiError('bad-request')
  }
}
