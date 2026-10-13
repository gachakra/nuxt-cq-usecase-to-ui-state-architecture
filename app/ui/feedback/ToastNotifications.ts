import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import type { UiError } from '~/framework/error/UiError'

/**
 * 通知ごとの消去時間。省略 / false は明示 Close、時間指定は最低 15 秒とする。
 */
export interface ToastNotificationOptions {
  readonly autoClose?: false | number
}

/**
 * Page / watcher が利用する UI feedback API。
 * 通知 state、identity、timer、rendering は client library が所有する。
 * SSR は stateless no-op とし、request 間に通知を共有しない。
 */
export interface ToastNotifications {

  success(message: string, options?: ToastNotificationOptions): void

  error(error: UiError, options?: ToastNotificationOptions): void
}

const key: InjectionKey<ToastNotifications> = Symbol('ToastNotifications')
const serverNotifications: ToastNotifications = {
  success() {},
  error() {},
}

/**
 * app instance ごとの registration / acquisition boundary。
 * client plugin が登録し、SSR は DOM / library import を伴わない fallback を利用する。
 */
export const ToastNotifications = {
  register(app: App, notifications: ToastNotifications): void {
    app.provide(key, notifications)
  },

  use(): ToastNotifications {
    return inject(key, serverNotifications)
  },
}
