import Vue3Toastify, { clearContainers, toast } from 'vue3-toastify'
import type { ToastContainerOptions } from 'vue3-toastify'
import type { App } from 'vue'

import { Numbers } from '~/support/Number/Numbers'
import type { Toast, ToastNotificationOptions } from '~/ui/support/feedback/Toast'

/**
 * vue3-toastify を Toast contract へ適応する browser-only adapter を生成・初期化する。
 * Nuxt の .client plugin が current browser app の初期化時に一度だけ呼ぶ。
 * 既存 library state の終了、app.use による初期化、app.onUnmount への cleanup 登録を伴う。
 * Library が current browser app の通知 identity / timer / rendering を所有する。
 * 新しい app の初期化と app unmount で library の通知を終了し、Page unmount では残す。
 * Toast.use は登録済み API の取得だけを行い、この factory を呼ばない。
 * SSR から初期化せず、独自の通知 state / 重複排除 / 件数管理を追加しない。
 */
export function createToastAdapter(app: App): Toast {

  clearContainers(false)

  const containerClassName = 'app-toast-stack'
  const containerSelector = `.${containerClassName}`
  const closeButtonSelector = '.Toastify__close-button'

  // 表示領域の縮小で、すでに Focus のある Close が隠れる場合だけ通知内の scroll を補う。
  const containerResizeObserver = new ResizeObserver(([entry]) => {
    const container = entry?.target
    const close = document.activeElement
    if (!(container instanceof HTMLElement) || !(close instanceof HTMLElement)
        || !container.contains(close) || !close.matches(closeButtonSelector)) {
      return
    }

    const viewport = container.getBoundingClientRect()
    const button = close.getBoundingClientRect()
    const maxVisibleTop = Math.max(viewport.top, viewport.bottom - button.height)
    const visibleTop = Math.min(Math.max(button.top, viewport.top), maxVisibleTop)
    if (button.top !== visibleTop) {
      container.scrollTop += button.top - visibleTop
    }
  })

  function observeFocusedClose(event: FocusEvent): void {

    containerResizeObserver.disconnect()
    const target = event.target
    if (!(target instanceof HTMLElement) || !target.matches(closeButtonSelector)) {
      return
    }

    const container = target.closest(containerSelector)
    if (container) {
      containerResizeObserver.observe(container)
    }
  }

  const options: ToastContainerOptions = {
    autoClose:             false,
    clearOnUrlChange:      false,
    closeButton:           true,
    closeOnClick:          true,
    dangerouslyHTMLString: false,
    multiple:              true,
    newestOnTop:           true,
    pauseOnFocusLoss:      true,
    pauseOnHover:          true,
    position:              'top-right',
    containerClassName,
    toastClassName:        'app-toast',
    bodyClassName:         'app-toast-body',
    theme:                 'light',
  }
  app.use(Vue3Toastify, options)
  document.addEventListener('focusin', observeFocusedClose)
  app.onUnmount(() => {
    document.removeEventListener('focusin', observeFocusedClose)
    containerResizeObserver.disconnect()
    clearContainers(false)
  })

  function notify(
      type: 'success' | 'error',
      message: string,
      notificationOptions?: ToastNotificationOptions,
  ): void {
    const requestedDuration = notificationOptions?.autoClose ?? (type === 'success' ? 2500 : false)
    const autoClose = Numbers.isFinite(requestedDuration) && requestedDuration > 0 ? requestedDuration : false

    // 文言から toastId を作らず、発生ごとの identity を library に生成させる。
    // limit を設定しないため、件数による待機や既存通知の押し出しは行わない。
    toast[type](message, { autoClose, role: type === 'error' ? 'alert' : 'status' })
  }

  return {
    success: (message, notificationOptions) => notify(
        'success',
        message,
        notificationOptions
    ),
    error:   (error, notificationOptions) => notify(
        'error',
        error.userMessage,
        notificationOptions
    ),
  }
}
