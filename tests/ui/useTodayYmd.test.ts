// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'

import { useTodayYmd } from '~/ui/support/date/useTodayYmd'

const { hydration } = vi.hoisted(() => ({ hydration: { isHydrating: false } }))

vi.mock('#imports', async () => {
  const { ref } = await import('vue')
  return {
    useNuxtApp: () => hydration,
    useState:   () => ref('2026-11-01'),
  }
})

afterEach(() => {
  hydration.isHydrating = false
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useTodayYmd', () => {
  it('hydration の初回描画に SSR 暦日を使い、mount 後に現在の東京暦日へ追いつく', async () => {
    hydration.isHydrating = true
    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const firstRender = vi.fn()
    const wrapper = mount(defineComponent({
      setup() {
        const today = useTodayYmd()
        return () => {
          firstRender(today.value)
          return h('p', today.value)
        }
      },
    }))

    expect(firstRender).toHaveBeenNthCalledWith(1, '2026-11-01')
    await nextTick()
    expect(wrapper.text()).toBe('2026-11-02')
    wrapper.unmount()
  })

  it('東京の午前0時と復帰時に暦日を更新し、破棄でタイマーと購読を解除する', async () => {
    vi.setSystemTime(new Date('2026-11-01T14:59:59Z'))
    const schedule = vi.spyOn(window, 'setTimeout').mockReturnValue(42)
    const cancel = vi.spyOn(window, 'clearTimeout')
    const removePageListener = vi.spyOn(window, 'removeEventListener')
    const removeVisibilityListener = vi.spyOn(document, 'removeEventListener')
    const wrapper = mount(defineComponent({
      setup() {
        const today = useTodayYmd()
        return () => h('p', today.value)
      },
    }))
    expect(wrapper.text()).toBe('2026-11-01')
    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 1000)

    vi.setSystemTime(new Date('2026-11-01T15:00:00Z'))
    const [tick] = schedule.mock.lastCall!
    if (typeof tick !== 'function') {
      throw new Error('Expected a Tokyo date update callback.')
    }
    tick()
    await nextTick()
    expect(wrapper.text()).toBe('2026-11-02')

    vi.setSystemTime(new Date('2026-11-02T15:10:00Z'))
    window.dispatchEvent(new Event('pageshow'))
    await nextTick()
    expect(wrapper.text()).toBe('2026-11-03')

    wrapper.unmount()
    expect(cancel).toHaveBeenLastCalledWith(42)
    expect(removePageListener).toHaveBeenCalledWith('pageshow', tick)
    expect(removeVisibilityListener).toHaveBeenCalledWith('visibilitychange', tick)
  })
})
