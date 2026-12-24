import { expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mountAt } from '../../testUtils/browserFit'
import InsideEditor from './InsideEditor.vue'

// An Academy Article may hold several demos: a page-wide selector sent every one's popovers to the first.
it('opens a demo’s popover in its own box where a page holds two', async () => {
  const second = ref<InstanceType<typeof InsideEditor>>()
  const box = { style: { display: 'grid', width: '700px', height: '520px' } }
  const Page = defineComponent(() => () => [h('div', box, [h(InsideEditor)]), h('div', box, [h(InsideEditor, { ref: second })])])
  const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024, text: false })
  await second.value!.fresh()
  await second.value!.hand(true, new AbortController().signal).press('pill-color')
  const boxes = [...root.querySelectorAll('[data-testid="inside-editor"]')]
  await expect.poll(() => boxes.map((each) => each.querySelectorAll('.color-popover').length)).toEqual([0, 1])
})
