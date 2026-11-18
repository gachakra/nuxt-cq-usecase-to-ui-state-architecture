import { renderToString } from '@vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'

import { UiError } from '~/framework/error/UiError'
import { Toast } from '~/ui/support/feedback/Toast'
import LoadingOverlay from '~/ui/parts/LoadingOverlay.vue'

// SSR の public contract が browser library を import した場合はテストを失敗させる。
vi.mock('vue3-toastify', () => {
  throw new Error('SSR must not import the Toast browser library.')
})

describe('UI feedback SSR boundary', () => {
  it('未登録の複数 SSR request では warning なしの no-op、Overlay は安全に描画される', async () => {
    expect(import.meta.server).toBe(true)
    expect(import.meta.client).toBe(false)
    expect(typeof window).toBe('undefined')
    const warning = vi.fn()
    const render = () => {
      const app = createSSRApp({
          setup() {

            const toast = Toast.use()
            toast.success('SSR では通知しない')
            toast.error(UiError.from(new Error('秘密')))
            return () => h(
                LoadingOverlay,
                { active: true, fullScreen: true },
              () => '画面'
            )
          },
      })
      app.config.warnHandler = warning
      return renderToString(app)
    }
    for (const html of await Promise.all([render(), render()])) {
      expect(html).toContain('inert')
      expect(html).not.toContain(' open')
      expect(html).not.toContain('Toastify')
      expect(html).not.toContain('秘密')
    }
    expect(warning).not.toHaveBeenCalled()
  })

  it('登録済み SSR request は同じ adapter を返し、別 request へ登録を漏らさない', async () => {
    const error = UiError.from(new Error('internal detail'))
    const firstAdapter: Toast = { success: vi.fn(), error: vi.fn() }
    const secondAdapter: Toast = { success: vi.fn(), error: vi.fn() }
    const warning = vi.fn()
    const render = (adapter?: Toast) => {
      const app = createSSRApp({
          setup() {

            const toast = Toast.use()
            if (adapter) expect(toast).toBe(adapter)
            toast.success('SSR success')
            toast.error(error)
            return () => h('p', 'SSR')
          },
      })
      app.config.warnHandler = warning
      if (adapter) Toast.register(app, adapter)
      return renderToString(app)
    }

    await Promise.all([render(firstAdapter), render(), render(secondAdapter), render()])
    for (const adapter of [firstAdapter, secondAdapter]) {
      expect(adapter.success).toHaveBeenCalledExactlyOnceWith('SSR success')
      expect(adapter.error).toHaveBeenCalledExactlyOnceWith(error)
    }
    expect(warning).not.toHaveBeenCalled()
  })
})
