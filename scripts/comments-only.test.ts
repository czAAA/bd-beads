import { describe, expect, it } from 'vitest'
import { codeChange, commentCharacters, listComments } from './comments-only.ts'

const vue = (template: string, script = 'const a = 1', style = '.a { color: red }') =>
  `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n\n<style scoped>\n${style}\n</style>\n`

describe('the check that a change touches comments only (ticket 1445)', () => {
  it.each([
    ['a.ts', '/** What a is. */\nconst a = 1 // one\n// the end\n', 'const a = 1\n'],
    ['a.ts', 'const a = `${/* why */ b}`', 'const a = `${b}`'],
    ['a.css', '/* why */\n.a { color: red /* c */; }', '.a { color: red; }'],
    ['a.vue', vue('<p>\n  <!-- why -->\n  <b v-if="a">x</b>\n  <!-- or -->\n  <i v-else>y</i>\n</p>'), vue('<p>\n  <b v-if="a">x</b>\n  <i v-else>y</i>\n</p>')],
    ['a.vue', `<!-- why -->\n${vue('<p />', '// why\nconst a = 1', '/* why */\n.a { color: red }')}`, vue('<p />')],
  ])('passes a comment taken out of %s', (path, before, after) => {
    expect(codeChange(path, before, after)).toBeNull()
    expect(commentCharacters(path, before)).toBeGreaterThan(0)
    expect(commentCharacters(path, after)).toBe(0)
  })

  it.each([
    ['a.ts', 'const a = 1', 'const a = 2'],
    ['a.ts', 'const a = 1', 'const a = 1\nb()'],
    ['a.ts', 'let a: string', 'let a: number'],
    ['a.ts', "const a = '// one'", "const a = ''"],
    ['a.ts', 'return a', 'return\na'],
    ['a.css', '.a .b { color: red }', '.a.b { color: red }'],
    ['a.css', ".a { content: '/* a */' }", ".a { content: '' }"],
    ['a.vue', vue('<p>a</p>'), vue('<p>b</p>')],
    ['a.vue', vue('<p :a="b" />'), vue('<p :a="c" />')],
    ['a.vue', vue('<p />'), vue('<p />', 'const a = 2')],
    ['a.vue', vue('<p />'), vue('<p />', undefined, '.a { color: blue }')],
    ['a.vue', vue('<p />'), vue('<p />').replace(' scoped', '')],
  ])('fails a line of code changed in %s: %s', (path, before, after) => {
    expect(codeChange(path, before, after)).toMatch(/^the code changed/)
  })

  it('fails when a tag a tool reads goes with its comment', () => {
    expect(codeChange('a.ts', '/** @internal a test names it. */\nexport const a = 1', 'export const a = 1')).toContain('@internal')
    expect(codeChange('a.vue', vue('<!-- eslint-disable-next-line vue/no-v-html -->\n<p />'), vue('<p />'))).toContain('eslint-disable-next-line')
  })

  it('lists each comment with its line of code, a run of // lines as one', () => {
    expect(listComments('a.ts', '// one\n// two\nconst a = 1\nconst b = 2 // three\n')).toEqual([
      '1: // one\n  // two\n  > const a = 1',
      '4: // three\n  > const b = 2',
    ])
  })
})
