import { reduceRequested, type ReductionRequest } from '../domain/convertColors'

/** Off the main thread: a noisy photo takes seconds. Answers each request with the id it came with. */
interface Scope {
  onmessage: ((event: { data: { id: number; request: ReductionRequest } }) => void) | null
  postMessage(message: unknown): void
}
const scope = self as unknown as Scope

scope.onmessage = ({ data }) => {
  scope.postMessage({ id: data.id, reduced: reduceRequested(data.request) })
}
