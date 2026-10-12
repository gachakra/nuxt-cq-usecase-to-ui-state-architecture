import { createToastflow, getToastStore } from 'vue-toastflow'
import type { App } from 'vue'

import type { ToastNotificationOptions, ToastNotifications } from '~/ui/feedback/ToastNotifications'

/**
 * Browser app の開始時だけ呼ぶ library adapter。
 * Library が app ごとの Store / timer / FIFO queue / rendering を所有し、
 * 独自の reactive state は追加しない。取得した instance を closure に保持するため、
 * library の global accessor が別 app を指してもこの app の通知へ影響しない。
 * SSR の composition root から呼ばず、.client plugin が初期化する。
 */
export function createToastNotifications(app: App): ToastNotifications {

  app.use(createToastflow({
    closeButton: true,
    closeOnClick: false,
    duration: Infinity,
    maxVisible: 3,
    order: 'oldest',
    overflowScroll: true,
    pauseOnHover: true,
    pauseStrategy: 'resume',
    position: 'top-right',
    preventDuplicates: true,
    queue: true,
    supportHtml: false,
    swipeToDismiss: false,
  }, { css: false }))

  const store = getToastStore()
  app.onUnmount(() => store.destroy())

  function notify(
    type: 'success' | 'error',
    message: string,
    notificationOptions?: ToastNotificationOptions,
  ): void {

    const requestedDuration = notificationOptions?.autoClose
    const duration = typeof requestedDuration === 'number' && Number.isFinite(requestedDuration)
      ? Math.max(15_000, requestedDuration)
      : Infinity

    // Library が表示中 / 待機中の同じ type / message を coalesce する。
    // 表示枠が空くまで待機し、既存の重要通知を黙って evict しない。
    store.show({ title: message, type, duration })
  }

  return {
    success: (message, notificationOptions) => notify('success', message, notificationOptions),
    error: (error, notificationOptions) => notify('error', error.userMessage, notificationOptions),
  }
}
