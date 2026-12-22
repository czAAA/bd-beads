export async function gzipJson(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const piped = new Response(text).body!.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(piped).arrayBuffer())
}
