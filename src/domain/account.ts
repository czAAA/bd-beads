// One verified email address and a plan. No name and no picture: neither is stored (ADR 0014).

type AccountPlan = 'free' | 'pro'

export interface Account {
  email: string
  plan: AccountPlan
}

/** A plan this build doesn't know reads as the Free account: nothing here depends on the plan yet. */
export function parseAccount(value: unknown): Account | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { email, plan } = value as { email?: unknown; plan?: unknown }
  if (typeof email !== 'string' || !email.includes('@')) return undefined
  return { email, plan: plan === 'pro' ? 'pro' : 'free' }
}

/** As `worker/src/signIn.ts` marks the editor's address. */
type SignInReturn = 'signed-in' | SignInRefusal
/** `cancelled`: they said no at Google. `paused`: new accounts are paused (the `sign-up` switch). */
type SignInRefusal = 'cancelled' | 'failed' | 'paused'
/** Each is the key of its words in `account`. */
export type SignInNotice = SignInRefusal | 'checkNotLoaded' | 'googleDidNotOpen'

/** `sign-in` is the Homepage's Create free account asking for the Sign in Subpanel. */
export type AccountMark = SignInReturn | 'sign-in'

const MARKS: readonly AccountMark[] = ['signed-in', 'cancelled', 'failed', 'paused', 'sign-in']
export const SIGN_IN_RETURN_PARAM = 'account'

export function parseSignInReturn(search: string): AccountMark | undefined {
  const mark = new URLSearchParams(search).get(SIGN_IN_RETURN_PARAM)
  return MARKS.find((known) => known === mark)
}

export function signInAddress(editor: string): string {
  return `${editor}?${SIGN_IN_RETURN_PARAM}=sign-in`
}

export function waitOf(seconds: number): { unit: 'seconds' | 'minutes'; count: number } {
  return seconds > 60 ? { unit: 'minutes', count: Math.ceil(seconds / 60) } : { unit: 'seconds', count: Math.max(1, Math.ceil(seconds)) }
}
