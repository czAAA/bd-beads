export interface DefaultRule<Asked, Answer extends string> {
  answer: Answer
  when: (asked: Asked) => boolean
}

export function defaultAnswer<Asked, Answer extends string>(rules: readonly DefaultRule<Asked, Answer>[], asked: Asked, otherwise: Answer): Answer {
  return rules.find((rule) => rule.when(asked))?.answer ?? otherwise
}
