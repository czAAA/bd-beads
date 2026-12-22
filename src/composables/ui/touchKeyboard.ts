const NON_TEXT_INPUTS = new Set(['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'])

export function isTextField(element: Element): boolean {
  if (element instanceof HTMLTextAreaElement) return true
  if (element instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(element.type)
  const editable = element.getAttribute('contenteditable')
  return editable !== null && editable !== 'false'
}

export function coarsePointer(win: Window = window): boolean {
  return typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches
}

/** A shell that picks where focus goes (a dialog, a panel) then starts on itself instead: the tap that opened it
 * lets the touch focus guard pass. */
export function wouldRaiseKeyboard(element: Element | null | undefined): boolean {
  return !!element && isTextField(element) && coarsePointer()
}
