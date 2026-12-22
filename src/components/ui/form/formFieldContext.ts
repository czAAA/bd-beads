import type { InjectionKey } from 'vue'

/** The field's id, and the ids of the hint and error shown, for its `aria-describedby`. */
export interface FormFieldContext {
  controlId: () => string | undefined
  describedBy: () => string | undefined
}

export const FORM_FIELD: InjectionKey<FormFieldContext> = Symbol('formField')
