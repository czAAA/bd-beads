// On iPhone/iPad the share sheet is preferred: in-app browsers ignore download links. Sharing must start in the click,
// so nothing awaits before `navigator.share`.

const JSON_TYPE = 'application/json'

function isIosFamily(): boolean {
  // iPadOS 13+ reports itself as a Mac, so a Mac with a touch screen is an iPad.
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

// The link must be in the document for Firefox to act on the click, and the blob URL must outlive it for Safari: revoke
// on the next tick.
function downloadViaLink(fileName: string, contents: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url))
}

/** `'refused'`: the share sheet needed a fresh tap and got a stale one. */
export type HandOver = 'downloaded' | 'shared' | 'refused' | 'cancelled'

export type DownloadFile = (fileName: string, contents: BlobPart, type?: string) => HandOver | Promise<HandOver> | void

export const downloadFile: DownloadFile = (fileName, contents, type = JSON_TYPE) => {
  if (isIosFamily() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    const file = new File([contents], fileName, { type })
    if (navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file] }).then(
        (): HandOver => 'shared',
        (error: unknown): HandOver => {
          // Closing the share sheet is the person's choice, not a failure; a stale tap is the caller's to ask again
          // for; anything else falls back to a download.
          if (error instanceof DOMException && error.name === 'NotAllowedError') {
            return 'refused'
          }
          if (error instanceof DOMException && error.name === 'AbortError') {
            return 'cancelled'
          }
          downloadViaLink(fileName, contents, type)
          return 'downloaded'
        },
      )
    }
  }

  downloadViaLink(fileName, contents, type)
  return 'downloaded'
}
