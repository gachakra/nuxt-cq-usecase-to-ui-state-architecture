// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

import RemoveItemButton from '~/ui/parts/RemoveItemButton.vue'

describe('RemoveItemButton', () => {
  it('対象を含むラベルを持つ native button として描画し、click だけを通知する', () => {
    const button = mount(RemoveItemButton, {
        props: { label: 'ハイライト 1 を削除' },
    })

    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('aria-label')).toBe('ハイライト 1 を削除')
    expect(button.attributes('title')).toBe('ハイライト 1 を削除')
    expect(button.get('[aria-hidden="true"]').exists()).toBe(true)
    const nativeClick = new MouseEvent('click', { bubbles: true, detail: 0 })
    button.element.dispatchEvent(nativeClick)
    expect(button.emitted('click')).toEqual([[nativeClick]])
    button.unmount()
  })

  it('disabled 中は native click と直接 dispatch のどちらも通知せず、解除後に再び通知する', async () => {
    const button = mount(RemoveItemButton, {
        props: { label: '清水寺を訪問予定から削除', disabled: true },
    })

    expect(button.element.disabled).toBe(true)
    button.element.click()
    button.element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(button.emitted('click')).toBeUndefined()

    await button.setProps({ disabled: false })
    button.element.click()
    expect(button.emitted('click')).toHaveLength(1)
    expect(button.emitted('click')![0]![0]).toBeInstanceOf(MouseEvent)
    button.unmount()
  })

  it('Form 内でも項目の取り除きだけを通知し、submit を開始しない', () => {
    const click = vi.fn()
    const submit = vi.fn()
    const wrapper = mount(defineComponent({
        components: { RemoveItemButton },
        setup:      () => ({ click, submit }),
        template:   '<form @submit.prevent="submit"><RemoveItemButton label="ハイライト 1 を削除" @click="click" /></form>',
    }), { attachTo: document.body })

    const button = wrapper.get<HTMLButtonElement>('button')
    button.element.focus()
    expect(document.activeElement).toBe(button.element)
    button.element.click()
    expect(click).toHaveBeenCalledOnce()
    expect(submit).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
