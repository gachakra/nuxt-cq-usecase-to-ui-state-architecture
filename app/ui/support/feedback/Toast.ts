import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import type { UiError } from '~/framework/error/UiError'

/**
 * 通知ごとの消去時間。省略時は success が2500ms、error は自動消去しない。
 * false は自動消去なし、正の有限値はその時間（ms）で消去する。
 */
export interface ToastNotificationOptions {
  readonly autoClose?: false | number
}

/**
 * Page / PageModel が Command completion 等から利用する UI feedback API。
 * 通知 state、identity、timer、rendering は client library が所有する。
 * setup 等で取得した API を callback へ渡し、UseCase / Execution は依存しない。
 */
export interface Toast {

  success(message: string, options?: ToastNotificationOptions): void

  error(error: UiError, options?: ToastNotificationOptions): void
}

const key: InjectionKey<Toast> = Symbol('Toast')
// 通知 state を持たないため、SSR request 間で結果や副作用を共有しない。
const serverToast: Toast = {
    success() {},
    error() {},
}

/**
 * app instance ごとの registration / acquisition boundary。
 * client plugin が登録し、SSR の未登録だけ DOM / library import を伴わない no-op にする。
 * browser app の配線ミスを黙って隠さず、未登録は native Error で検出する。
 */
export const Toast = {
    register(app: App, adapter: Toast): void {
      app.provide(key, adapter)
    },

    /**
     * Component setup 等、Vue の有効な injection context で current app の API を取得する。
     * 非同期 completion 内では再取得せず、setup で取得した API を利用する。
     * SSR の provider 未登録は正常系だが、context 外の inject warning は隠さない。
     */
    use(): Toast {

      const toast = inject(key, undefined)
      if (toast !== undefined) {
        return toast
      }

      if (import.meta.server) {
        return serverToast
      }

      throw new Error('Toast provider is not registered in the client app.')
    },
}
