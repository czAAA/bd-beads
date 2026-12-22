import { onScopeDispose } from 'vue'
import type { AppSignIn } from '../../services/offlineShell'
import type { FlowDeps } from './flowDeps'

export interface SignInPromptDeps extends Pick<FlowDeps, 'messages' | 'showToast'> {
  signIn: AppSignIn
}

/** An app opened from the device never meets the host's sign-in page (ADR 0045), so without this toast the check for
 * a newer version and Send feedback fail with nothing saying why. It says Renew access: "Sign in" is the openbeads
 * account's alone. */
export function useSignInPrompt({ signIn, messages, showToast }: SignInPromptDeps) {
  const stopListening = signIn.onRunOut(() => {
    const t = messages()
    showToast('sign-in', t.shell.accessRunOut, 'info', { label: t.shell.renewAccess, run: signIn.signIn }, { persistent: true })
  })
  onScopeDispose(stopListening)
}
