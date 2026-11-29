/** One answer of a ChoiceButton. */
export interface Choice {
  id: string
  label: string
  /** A destructive answer: the button is danger-filled while it holds it. */
  danger?: boolean
  disabled?: boolean
  /** Why a disabled answer is disabled and how to enable it, behind an info button beside it. */
  help?: { label: string; body: string }
}
