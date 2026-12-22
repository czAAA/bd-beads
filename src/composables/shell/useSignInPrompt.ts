import { onScopeDispose } from 'vue'
import type { AppSignIn } from '../../services/offlineShell'
import type { FlowDeps } from './flowDeps'

export interface SignInPromptDeps extends Pick<FlowDeps, 'messages' | 'showToast'> {
  signIn: AppSignIn
}

/** The host's sign-in has run out under an app opened from the device, where its sign-in page is never met (ticket
 * 1041, ADR 0045): a toast that stays offers Renew access ("Sign in" is the openbeads account's alone, ticket 0078).
 * Without it the check for a newer version and Send feedback fail with nothing saying why. */
export function useSignInPrompt({ signIn, messages, showToast }: SignInPromptDeps) {
  const stopListening = signIn.onRunOut(() => {
    const t = messages()
    showToast('sign-in', t.shell.accessRunOut, 'info', { label: t.shell.renewAccess, run: signIn.signIn }, { persistent: true })
  })
  onScopeDispose(stopListening)
}
