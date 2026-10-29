// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'
import { LoadingLabel } from '~/ui/support/feedback/LoadingLabel'

afterEach(() => { document.body.innerHTML = '' })

describe('LoadingOverlay', () => {
  it('label 未指定時は共通の Default 文言を使う', () => {
    const wrapper = mount(LoadingOverlay, {
        attachTo: document.body,
        props:    { active: true, fullScreen: true },
    })
    expect(wrapper.get('dialog').text()).toBe(LoadingLabel.Default)
    wrapper.unmount()
  })

  it('Local は対象 slot を inert にし、領域内の focus を移して解除時に復元する', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    const wrapper = mount(LoadingOverlay, {
        attachTo: document.body,
        props:    { active: false, label: '再取得中' },
        slots:    { default: '<button>対象ボタン</button>' },
    })
    const button = wrapper.get('button').element
    button.focus()
    expect(document.activeElement).toBe(button)

    await wrapper.setProps({ active: true })
    expect(wrapper.attributes('aria-busy')).toBe('true')
    expect(wrapper.get('.loading-overlay__content').attributes('inert')).toBeDefined()
    expect(wrapper.get('.loading-overlay__local').attributes('role')).toBe('status')
    expect(wrapper.get('.loading-overlay__local').text()).toBe('再取得中')
    expect(wrapper.get('.loading-overlay__local').findAll('.loading-indicator__circle')).toHaveLength(7)
    expect(document.activeElement).toBe(wrapper.get('.loading-overlay__local').element)
    expect(wrapper.get('dialog').element.open).toBe(false)
    outside.focus()
    expect(document.activeElement).toBe(outside)
    wrapper.get('.loading-overlay__local').element.focus()

    await wrapper.setProps({ active: false })
    expect(wrapper.get('.loading-overlay__content').attributes('inert')).toBeUndefined()
    expect(wrapper.find('.loading-overlay__local').exists()).toBe(false)
    expect(document.activeElement).toBe(button)

    await wrapper.setProps({ active: true })
    outside.focus()
    await wrapper.setProps({ active: false })
    expect(document.activeElement).toBe(outside)
    wrapper.unmount()
  })

  it('Full-screen は modal を開き、Tab / Escape を抑止して inactive で閉じる', async () => {
    const wrapper = mount(LoadingOverlay, {
        attachTo: document.body,
        props:    { active: true, fullScreen: true, label: '保存しています' },
    })
    const dialog = wrapper.get('dialog').element
    expect(dialog.open).toBe(true)
    expect(wrapper.find('.loading-overlay__local').exists()).toBe(false)
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(wrapper.get('.loading-overlay__dialog').findAll('.loading-indicator__circle')).toHaveLength(7)
    const labelId = dialog.getAttribute('aria-labelledby')!
    expect(document.getElementById(labelId)?.textContent).toBe('保存しています')

    const escape = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    dialog.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(dialog.open).toBe(true)

    await wrapper.setProps({ active: false })
    expect(dialog.open).toBe(false)
    wrapper.unmount()
  })

  it('表示範囲の変更と unmount で native dialog を終了する', async () => {
    const wrapper = mount(LoadingOverlay, {
        attachTo: document.body,
        props:    { active: true },
    })
    const dialog = wrapper.get('dialog').element
    await wrapper.setProps({ fullScreen: true })
    expect(dialog.open).toBe(true)
    await wrapper.setProps({ fullScreen: false })
    expect(dialog.open).toBe(false)
    await wrapper.setProps({ fullScreen: true })
    wrapper.unmount()
    expect(dialog.open).toBe(false)
  })
})
