import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'

import { UiError } from '~/framework/error/UiError'
import { ToastNotifications } from '~/ui/feedback/ToastNotifications'
import LoadingOverlay from '~/ui/components/LoadingOverlay.vue'

describe('UI feedback SSR boundary', () => {
  it('DOM のない複数 SSR app で通知は no-op、Overlay は安全に描画される', async () => {
    expect(typeof window).toBe('undefined')
    const render = () => renderToString(createSSRApp({
      setup() {
        const notifications = ToastNotifications.use()
        notifications.success('SSR では通知しない')
        notifications.error(UiError.from(new Error('秘密')))
        return () => h(LoadingOverlay, { active: true, fullScreen: true }, () => '画面')
      },
    }))
    for (const html of await Promise.all([render(), render()])) {
      expect(html).toContain('inert')
      expect(html).not.toContain(' open')
      expect(html).not.toContain('Toastify')
      expect(html).not.toContain('秘密')
    }
  })
})
