// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import LoadingIndicator from '~/ui/parts/LoadingIndicator.vue'

describe('LoadingIndicator', () => {
  it('7つの円を decorative indicator として描画する', () => {
    const wrapper = mount(LoadingIndicator)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.findAll('.loading-indicator__circle')).toHaveLength(7)
    expect(wrapper.attributes('style')).toContain('--indicator-size: 70px')
    expect(wrapper.attributes('style')).toContain('--indicator-duration: 1200ms')
    wrapper.unmount()
  })

  it('表示する場所ごとに size / duration を指定できる', () => {
    const wrapper = mount(LoadingIndicator, { props: { size: 36, animationDuration: 1500 } })
    expect(wrapper.attributes('style')).toContain('--indicator-size: 36px')
    expect(wrapper.attributes('style')).toContain('--indicator-duration: 1500ms')
    wrapper.unmount()
  })
})
