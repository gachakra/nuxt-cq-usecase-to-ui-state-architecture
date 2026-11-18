import type { App } from 'vue'

import { UiError } from '~/framework/error/UiError'
import { Toast } from '~/ui/support/feedback/Toast'
import type { ToastNotificationOptions } from '~/ui/support/feedback/Toast'
import { createToastAdapter } from '~/ui/support/feedback/createToastAdapter'

declare const app: App
const adapter: Toast = createToastAdapter(app)
Toast.register(app, adapter)

const toast: Toast = Toast.use()
const options: ToastNotificationOptions = { autoClose: 15_000 }
toast.success('保存しました。')
toast.success('保存しました。', options)
toast.error(UiError.from(new Error('internal detail')), { autoClose: false })

// @ts-expect-error Error 通知は UiError を要求し、native Error を直接表示しない。
toast.error(new Error('internal detail'))

// @ts-expect-error 通知ごとの時間指定に string は受け付けない。
toast.success('保存しました。', { autoClose: '15000' })
