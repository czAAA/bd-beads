import { proxyRefs, type ShallowUnwrapRef } from 'vue'

type Handed<Flows> = { [Name in keyof Flows]: ShallowUnwrapRef<Flows[Name]> }

/** The flows a shell part is handed whole: it reads their refs without `.value`, in its script as in its template.
 * Always on the flow (`frameFlow.settingFrame`): a ref destructured from it stops following. */
export function handFlows<Flows extends Record<string, object>>(flows: Flows): Handed<Flows> {
  return Object.fromEntries(Object.entries(flows).map(([name, flow]) => [name, proxyRefs(flow)])) as Handed<Flows>
}
