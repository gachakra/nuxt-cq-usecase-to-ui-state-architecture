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
    // Sticky Header の下へ通知を置き、狭幅でも Navigation と閉じる操作を両方利用できるようにする。
    // 上下の余白を残して通知領域を縦スクロールできる高さに収める。
    style: {
      top:                'calc(var(--app-header-height, 0px) + 1em)',
      maxHeight:          'calc(100dvh - var(--app-header-height, 0px) - 2em)',
      overflowY:          'auto',
      overscrollBehavior: 'contain',
    },
    theme: 'light',
  }
  app.use(Vue3Toastify, options)
  app.onUnmount(() => clearContainers(false))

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
