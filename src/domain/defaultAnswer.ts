/** One reason to start a question on `answer`. */
export interface DefaultRule<Asked, Answer extends string> {
  answer: Answer
  when: (asked: Asked) => boolean
}

/** The answer a question with several starts on: the first rule that holds, else `otherwise`. */
export function defaultAnswer<Asked, Answer extends string>(rules: readonly DefaultRule<Asked, Answer>[], asked: Asked, otherwise: Answer): Answer {
  return rules.find((rule) => rule.when(asked))?.answer ?? otherwise
}
