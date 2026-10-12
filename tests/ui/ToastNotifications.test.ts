// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { getToastStore, ToastContainer } from 'vue-toastflow'
import type { ToastStore } from 'vue-toastflow'
import { createRouter, createWebHistory, RouterView } from 'vue-router'

import { UiError } from '~/framework/error/UiError'
import { createToastNotifications } from '~/ui/feedback/createToastNotifications'
import type { ToastNotifications } from '~/ui/feedback/ToastNotifications'

const apps: VueWrapper[] = []
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  document.body.innerHTML = ''
  vi.clearAllTimers()
  vi.useRealTimers()
})

function mountFeedbackApp() {

  let notifications!: ToastNotifications
  let store!: ToastStore
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', component: { template: '<p>Overview</p>' } },
      { path: '/travel-plan/edit', component: { template: '<p>Edit</p>' } },
    ],
  })
  const wrapper = mount(defineComponent({
    components: { RouterView, ToastContainer },
    template: '<RouterView /><ToastContainer />',
  }), {
    attachTo: document.body,
    global: {
      plugins: [router, {
        install(app) {
          notifications = createToastNotifications(app)
          store = getToastStore()
        },
      }],
    },
  })
  apps.push(wrapper)
  return { wrapper, notifications, store, router }
}

function visible(store: ToastStore) {
  return store.getState().toasts.filter(item => item.phase !== 'leaving' && item.phase !== 'clear-all')
}

function toastElement(message: string): HTMLElement {
  return Array.from(document.querySelectorAll<HTMLElement>('.tf-toast'))
    .find(element => element.textContent?.includes(message))!
}

async function settle(): Promise<void> {
  await nextTick()
  await vi.advanceTimersByTimeAsync(1)
  await nextTick()
}

describe('ToastNotifications / vue-toastflow 実 library', () => {
  it('Success / UI-safe Error と Close を表示し、本文 click や時間経過で消さない', async () => {
    const { notifications, store } = mountFeedbackApp()
    notifications.success('保存成功')
    notifications.error(UiError.from(new Error('秘密の内部詳細')))
    await settle()
    const success = toastElement('保存成功')
    expect(success.parentElement?.getAttribute('role')).toBe('status')
    expect(document.querySelector('.tf-toast-wrapper[role="alert"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain('秘密の内部詳細')
    expect(success.querySelector('button')?.getAttribute('aria-label')).toBe('Close notification')
    success.click()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(visible(store)).toHaveLength(2)
    expect(visible(store).every(item => item.duration === Infinity)).toBe(true)
    success.querySelector<HTMLButtonElement>('button')!.click()
    await settle()
    expect(visible(store)).toHaveLength(1)
  })

  it('時間指定を最低 15 秒にし、Hover 中は実 timer を停止、解除後は残り時間を使う', async () => {
    const { notifications, store } = mountFeedbackApp()
    notifications.success('時間指定', { autoClose: 1000 })
    await settle()
    const element = toastElement('時間指定')
    expect(visible(store)[0]?.duration).toBe(15_000)
    await vi.advanceTimersByTimeAsync(5000)
    element.dispatchEvent(new Event('mouseenter'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(visible(store)).toHaveLength(1)
    element.dispatchEvent(new Event('mouseleave'))
    await vi.advanceTimersByTimeAsync(9998)
    expect(visible(store)).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(10)
    expect(visible(store)).toHaveLength(0)
  })

  it('同じ tick の追加も表示 3 件まで、超過は FIFO、未読通知は queue でも coalesce する', async () => {
    const { notifications, store } = mountFeedbackApp()
    for (const message of ['1件目', '2件目', '3件目', '4件目', '5件目']) {
      notifications.success(message)
    }
    expect(visible(store)).toHaveLength(3)
    expect(store.getState().queue).toHaveLength(2)
    notifications.success('1件目')
    notifications.success('4件目')
    await settle()
    expect(visible(store)).toHaveLength(3)
    expect(store.getState().queue).toHaveLength(2)
    toastElement('1件目').querySelector<HTMLButtonElement>('button')!.click()
    await vi.advanceTimersByTimeAsync(500)
    await nextTick()
    expect(visible(store)).toHaveLength(3)
    expect(toastElement('4件目')).toBeDefined()
    expect(toastElement('5件目')).toBeUndefined()
    expect(store.getState().queue).toHaveLength(1)
  })

  it('SPA route の Page 破棄後も root の表示と queue を維持する', async () => {
    const { notifications, store, router, wrapper } = mountFeedbackApp()
    await router.push('/')
    notifications.success('保存')
    for (const message of ['通知2', '通知3', '待機']) notifications.success(message)
    await settle()
    const original = toastElement('保存')
    await router.push('/travel-plan/edit')
    await settle()
    expect(wrapper.text()).toContain('Edit')
    expect(wrapper.text()).not.toContain('Overview')
    expect(toastElement('保存')).toBe(original)
    expect(visible(store)).toHaveLength(3)
    expect(store.getState().queue).toHaveLength(1)
  })

  it('app instance を隔離し、新しい runtime は空で開始、古い adapter は元の app を参照する', async () => {
    const first = mountFeedbackApp()
    first.notifications.success('前の app')
    await settle()
    const second = mountFeedbackApp()
    expect(visible(second.store)).toHaveLength(0)
    expect(second.store.getState().queue).toHaveLength(0)
    first.notifications.success('元の app に追加')
    await settle()
    expect(visible(first.store)).toHaveLength(2)
    expect(visible(second.store)).toHaveLength(0)
    first.wrapper.unmount()
    apps.splice(apps.indexOf(first.wrapper), 1)
    expect(first.store.getState().toasts).toHaveLength(0)
  })

  it('app unmount で通知 / queue / timer を終了する', async () => {
    const { wrapper, notifications, store } = mountFeedbackApp()
    for (let index = 0; index < 4; index += 1) notifications.success(`終了${index}`, { autoClose: 15_000 })
    await settle()
    wrapper.unmount()
    apps.splice(apps.indexOf(wrapper), 1)
    expect(store.getState().toasts).toHaveLength(0)
    expect(store.getState().queue).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(store.getState().toasts).toHaveLength(0)
  })
})
