// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

import Button from '~/ui/parts/Button.vue'
import { ButtonVariant } from '~/ui/parts/ButtonVariant'

describe('Button', () => {
  it.each(Object.values(ButtonVariant))('%s の CSS と slot を維持する', (variant) => {
    const button = mount(Button, { props: { variant }, slots: { default: '保存' } })
    expect(button.classes()).toEqual(['ui-button', `ui-button--${variant}`])
    expect(button.text()).toBe('保存')
    expect(button.attributes('type')).toBe('button')
    button.unmount()
  })

  it.each([{ busy: true }, { disabled: true }, { busy: true, disabled: true }])(
      '%j は click を抑止する', async (props) => {
        const onClick = vi.fn()
        const button = mount(Button, { props, attrs: { onClick } })
        expect(button.element.disabled).toBe(true)
        expect(button
            .find('.button-spinner')
            .exists()).toBe(props.busy === true)
        await button.trigger('click')
        expect(onClick).not.toHaveBeenCalled()
        button.unmount()
      },
  )

  it('通常 click / submit と busy 解除を維持する', async () => {
    const click = vi.fn()
    const submit = vi.fn()
    const wrapper = mount(defineComponent({
        components: { Button },
        props:      { busy: Boolean },
        setup:      () => ({ click, submit }),
        template:   '<form @submit.prevent="submit"><Button type="submit" :busy="busy" @click="click">送信</Button></form>',
    }), { attachTo: document.body })
    wrapper.get('button').element.click()
    expect(click).toHaveBeenCalledOnce()
    expect(submit).toHaveBeenCalledOnce()
    await wrapper.setProps({ busy: true })
    wrapper.get('button').element.click()
    expect(submit).toHaveBeenCalledOnce()
    await wrapper.setProps({ busy: false })
    wrapper.get('button').element.click()
    expect(submit).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})
