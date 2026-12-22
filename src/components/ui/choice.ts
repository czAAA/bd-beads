export interface Choice {
  id: string
  label: string
  danger?: boolean
  disabled?: boolean
  /** Why a disabled answer is disabled and how to enable it. */
  help?: { label: string; body: string }
}
