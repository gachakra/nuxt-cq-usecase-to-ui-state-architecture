// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { clearContainers, getAllToast, queue } from 'vue3-toastify'
import { createRouter, createWebHistory, RouterView } from 'vue-router'

import { UiError } from '~/framework/error/UiError'
import { createCommandExecution } from '~/framework/cq-execution/command/createCommandExecution'
import { watchCommandExecution } from '~/framework/cq-execution/command/watchCommandExecution'
import { createToastAdapter } from '~/ui/support/feedback/createToastAdapter'
import { Toast } from '~/ui/support/feedback/Toast'

const apps: VueWrapper[] = []
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  clearContainers(false)
  document.body.innerHTML = ''
  vi.clearAllTimers()
  vi.useRealTimers()
})

function mountFeedbackApp() {

  let notifications!: Toast
  const router = createRouter({
    history: createWebHistory(),
    routes:  [
      { path: '/', component: { template: '<p>Overview</p>' } },
      { path: '/travel-plan/edit', component: { template: '<p>Edit</p>' } },
    ],
  })
  const wrapper = mount(defineComponent({
    components: { RouterView },
    setup() {
      notifications = Toast.use()
    },
    template: '<RouterView />',
  }), {
    attachTo: document.body,
    global:   {
      plugins: [router, {
        install(app) {
          Toast.register(app, createToastAdapter(app))
        },
      }],
    },
  })
  apps.push(wrapper)
  return { wrapper, notifications, router }
}

function toastElement(message: string): HTMLElement {
  return Array
      .from(document.querySelectorAll<HTMLElement>('.Toastify__toast'))
      .find(element => element.textContent?.includes(message))!
}

async function settle(): Promise<void> {
  await nextTick()
  await vi.advanceTimersByTimeAsync(1)
  await nextTick()
}

async function closeToast(element: HTMLElement): Promise<void> {

  // happy-dom は CSS animation を実行しないので、入場 / 退場の終了 event を送る。
  element.dispatchEvent(new Event('animationend'))
  element.querySelector<HTMLButtonElement>('button')!.click()
  await settle()
  element.dispatchEvent(new Event('animationend'))
  await vi.advanceTimersByTimeAsync(500)
  await nextTick()
}

describe('Toast / vue3-toastify 実 library', () => {
  it('Success は2500ms、UI-safe Error は自動消去せず、両方を本文 click で閉じられる', async () => {
    const { notifications } = mountFeedbackApp()
    notifications.success('保存成功')
    notifications.error(UiError.from(new Error('秘密の内部詳細')))
    await settle()
    const success = toastElement('保存成功')
    const error = document.querySelector<HTMLElement>('.Toastify__toast--error')!
    expect(success.querySelector('[role="status"]')).not.toBeNull()
    expect(error.querySelector('[role="alert"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain('秘密の内部詳細')
    expect(success
        .querySelector('button')
        ?.getAttribute('aria-label')).toBe('close')
    expect(getAllToast().find(item => item.type === 'success')?.autoClose).toBe(2500)
    expect(getAllToast().find(item => item.type === 'error')?.autoClose).toBe(false)
    expect(getAllToast().every(item => item.closeOnClick)).toBe(true)
    expect(success.querySelector<HTMLElement>('[role="progressbar"]')!.style.animationDuration).toBe('2500ms')
    // happy-dom は CSS timer を進めない。実時間の消去は実ブラウザでも確認する。
    for (const element of [success, error]) {
      element.dispatchEvent(new Event('animationend'))
      element.click()
      await settle()
      element.dispatchEvent(new Event('animationend'))
      await vi.advanceTimersByTimeAsync(500)
      await nextTick()
    }
    expect(getAllToast()).toHaveLength(0)
  })

  it('Success の CSS timer 完了で成功通知だけを消去し、Error は残す', async () => {
    const { notifications } = mountFeedbackApp()
    notifications.success('自動消去する成功')
    notifications.error(UiError.from(new Error('private error')))
    await settle()
    const element = toastElement('自動消去する成功')
    element.dispatchEvent(new Event('animationend'))
    window.dispatchEvent(new Event('focus'))
    await nextTick()
    element.querySelector('[role="progressbar"]')!.dispatchEvent(new Event('animationend'))
    await settle()
    element.dispatchEvent(new Event('animationend'))
    await vi.advanceTimersByTimeAsync(500)
    await nextTick()
    expect(getAllToast()).toHaveLength(1)
    expect(getAllToast()[0]?.type).toBe('error')
    expect(getAllToast()[0]?.autoClose).toBe(false)
  })

  it.each(['success', 'error'] as const)('%s の時間を個別指定でき、Hover 中は library の CSS timer を停止する', async (type) => {
    const { notifications } = mountFeedbackApp()
    if (type === 'success') notifications.success('時間指定', { autoClose: 1000 })
    else notifications.error(UiError.from(new Error('private error')), { autoClose: 1000 })
    await settle()
    const element = document.querySelector<HTMLElement>('.Toastify__toast')!
    expect(getAllToast()[0]?.autoClose).toBe(1000)
    const progress = element.querySelector<HTMLElement>('[role="progressbar"]')!
    element.dispatchEvent(new Event('animationend'))
    window.dispatchEvent(new Event('focus'))
    await nextTick()
    expect(progress.style.animationDuration).toBe('1000ms')
    expect(progress.style.animationPlayState).toBe('running')
    element.dispatchEvent(new Event('mouseenter'))
    await nextTick()
    expect(progress.style.animationPlayState).toBe('paused')
    element.dispatchEvent(new Event('mouseleave'))
    await nextTick()
    expect(progress.style.animationPlayState).toBe('running')
    progress.dispatchEvent(new Event('animationend'))
    await settle()
    element.dispatchEvent(new Event('animationend'))
    await vi.advanceTimersByTimeAsync(500)
    await nextTick()
    expect(getAllToast()).toHaveLength(0)
  })

  it('Success の false 指定では自動消去しない', async () => {
    const { notifications } = mountFeedbackApp()
    notifications.success('残す成功', { autoClose: false })
    await settle()
    expect(getAllToast()[0]?.autoClose).toBe(false)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(getAllToast()).toHaveLength(1)
  })

  it('非有限・0以下の時間指定では自動消去せず、明示 Close を維持する', async () => {
    const { notifications } = mountFeedbackApp()
    for (const duration of [NaN, Infinity, -Infinity, 0, -1]) {
      notifications.success('非有限の時間指定', { autoClose: duration })
    }
    await settle()
    expect(getAllToast()).toHaveLength(5)
    expect(getAllToast().every(item => item.autoClose === false)).toBe(true)
  })

  it('同じ tick で 10 件追加してもすべて表示し、新しい通知が上、Queue 待機はない', async () => {
    const { notifications } = mountFeedbackApp()
    const messages = Array.from({ length: 10 }, (_, index) => `通知${index}`)
    for (const message of messages) notifications.success(message)
    await settle()
    expect(getAllToast()).toHaveLength(10)
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(10)
    expect(queue.items).toHaveLength(0)
    expect(getAllToast().map(item => item.content)).toEqual([...messages].reverse())
    expect(Array
        .from(document.querySelectorAll('.Toastify__toast [data-testid="toast-content"]'))
        .map(element => element.textContent)).toEqual([...messages].reverse())

    const container = document.querySelector('.Toastify__toast-container--top-right.app-toast-stack')!
    expect(container.querySelectorAll('.Toastify__toast.app-toast .Toastify__toast-body.app-toast-body')).toHaveLength(10)
  })

  it('通知領域が縮むと Focus 中の Close だけを領域内にスクロールする', async () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    let resize!: (entries: { target: Element }[]) => void
    vi.stubGlobal('ResizeObserver', class {
      observe = observe
      disconnect = disconnect

      constructor(callback: typeof resize) {
        resize = callback
      }
    })

    try {
      const { notifications } = mountFeedbackApp()
      notifications.success('表示する通知', { autoClose: false })
      await settle()
      const container = document.querySelector<HTMLElement>('.app-toast-stack')!
      const close = container.querySelector('button')!
      vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ y: 90, height: 60 }))
      vi.spyOn(close, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ y: 120, height: 44 }))
      close.focus()
      expect(observe).toHaveBeenCalledWith(container)

      resize([{ target: container }])
      expect(container.scrollTop).toBe(14)
      expect(document.activeElement).toBe(close)

      const outside = document.body.appendChild(document.createElement('button'))
      outside.focus()
      resize([{ target: container }])
      expect(container.scrollTop).toBe(14)
      expect(disconnect).toHaveBeenCalledTimes(2)
    }
    finally {
      vi.unstubAllGlobals()
    }
  })

  it.each(['success', 'error'] as const)('同じ文言の %s も 2 回通知し、それぞれ独立して閉じられる', async (type) => {
    const { notifications } = mountFeedbackApp()
    const error = UiError.from(new Error('内部の失敗内容'))
    const message = type === 'success' ? '保存しました。' : error.userMessage
    const notify = () => {
      if (type === 'success') notifications.success(message)
      else notifications.error(error)
    }
    notify()
    await settle()
    notify()
    await settle()

    const items = getAllToast()
    expect(items).toHaveLength(2)
    expect(items.map(item => item.content)).toEqual([message, message])
    expect(items[0]!.toastId).not.toBe(items[1]!.toastId)
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(2)
    await closeToast(toastElement(message))
    expect(getAllToast().map(item => item.toastId)).toEqual([items[1]!.toastId])
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(1)
  })

  it('同じ成功文言も 5 回分すべて表示し、押し出し・件数制限・待機を行わない', async () => {
    const { notifications } = mountFeedbackApp()
    for (let index = 0; index < 5; index += 1) notifications.success('保存しました。')
    await settle()
    expect(getAllToast()).toHaveLength(5)
    expect(new Set(getAllToast().map(item => item.toastId)).size).toBe(5)
    expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(5)
    expect(queue.items).toHaveLength(0)
    await closeToast(toastElement('保存しました。'))
    expect(getAllToast()).toHaveLength(4)
    expect(queue.items).toHaveLength(0)
  })

  it('2 回の Command 実行の成功を watcher から 2 件の Toast へ接続する', async () => {
    const { notifications } = mountFeedbackApp()
    const execute = vi.fn(async () => undefined)
    const command = createCommandExecution({ execute })
    const stop = watchCommandExecution(command, {
      onSuccess() {
        notifications.success('保存しました。')
      },
    })

    try {
      await command.execute()
      await command.execute()
      await settle()
      expect(execute).toHaveBeenCalledTimes(2)
      expect(getAllToast().map(item => item.content)).toEqual(['保存しました。', '保存しました。'])
      expect(document.querySelectorAll('.Toastify__toast')).toHaveLength(2)
    } finally {
      stop()
    }
  })

  it('SPA route の Page 破棄後も全件の表示を維持する', async () => {
    const { notifications, router, wrapper } = mountFeedbackApp()
    await router.push('/')
    for (const message of ['保存', '通知2', '通知3', '通知4', '通知5']) notifications.success(message)
    await settle()
    const original = toastElement('保存')
    await router.push('/travel-plan/edit')
    await settle()
    expect(wrapper.text()).toContain('Edit')
    expect(wrapper.text()).not.toContain('Overview')
    expect(toastElement('保存')).toBe(original)
    expect(getAllToast()).toHaveLength(5)
    expect(queue.items).toHaveLength(0)
  })

  it('新しい browser app runtime の初期化で以前の通知を終了し、空の状態で始める', async () => {
    const first = mountFeedbackApp()
    first.notifications.success('前の app')
    await settle()
    mountFeedbackApp()
    expect(getAllToast()).toHaveLength(0)
    expect(queue.items).toHaveLength(0)
    expect(document.querySelector('.Toastify__toast')).toBeNull()
  })

  it('app unmount で通知を終了する', async () => {
    const { wrapper, notifications } = mountFeedbackApp()
    for (let index = 0; index < 4; index += 1) notifications.success(`終了${index}`)
    await settle()
    wrapper.unmount()
    apps.splice(apps.indexOf(wrapper), 1)
    expect(getAllToast()).toHaveLength(0)
    expect(queue.items).toHaveLength(0)
    expect(document.querySelector('.Toastify__toast')).toBeNull()
  })
})
