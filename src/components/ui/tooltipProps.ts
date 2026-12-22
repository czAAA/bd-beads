/** A disabled control has to say why (`disabledBody`, shown in place of the body) and shows no key chip. */
export type TooltipProps = {
  name: string
  body?: string
  placement?: 'top' | 'bottom'
  /** `end` lines the bubble's right edge up with its trigger's. */
  align?: 'center' | 'end'
  /** Facts about the control's state (the save ring's), under the body. */
  meta?: readonly string[]
  announce?: boolean
  /** A click or tap opens the tip and keeps it open until the next press anywhere. */
  opensOnClick?: boolean
  /** No tip while set, and a showing one hides. */
  suppressed?: boolean
  wide?: boolean
} & (
  | { hotkey?: string; disabled?: false; disabledBody?: undefined }
  | { hotkey?: undefined; disabled: true; disabledBody: string }
)
