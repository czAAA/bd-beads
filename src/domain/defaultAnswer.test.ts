import { describe, expect, it } from 'vitest'
import { defaultAnswer, type DefaultRule } from './defaultAnswer'

describe('the answer a question starts on (ticket 1475)', () => {
  const rules: DefaultRule<number, 'big' | 'even' | 'other'>[] = [
    { answer: 'big', when: (asked) => asked > 10 },
    { answer: 'even', when: (asked) => asked % 2 === 0 },
  ]

  it.each([
    [12, 'big'],
    [4, 'even'],
    [3, 'other'],
  ])('is the first rule that holds, else the one given: %i starts on %s', (asked, answer) => {
    expect(defaultAnswer(rules, asked, 'other')).toBe(answer)
  })
})
