import { describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'

import { UiError } from '~/framework/error/UiError'
import { Toast } from '~/ui/support/feedback/Toast'

describe('Toast client provider contract', () => {
  it('client の provider 未登録は native Error として検出する', () => {
    expect(import.meta.server).toBe(false)
    expect(import.meta.client).toBe(true)
    const app = createApp({})
    const warning = vi.fn()
    app.config.warnHandler = warning

    expect(() => app.runWithContext(() => Toast.use())).toThrowError(
        new Error('Toast provider is not registered in the client app.'),
    )
    expect(warning).not.toHaveBeenCalled()
  })

  it('current app の adapter を同じ instance で返し、別 app の登録を参照しない', () => {
    const first = createApp({})
    const second = createApp({})
    const missing = createApp({})
    const firstAdapter: Toast = { success: vi.fn(), error: vi.fn() }
    const secondAdapter: Toast = { success: vi.fn(), error: vi.fn() }
    Toast.register(first, firstAdapter)
    Toast.register(second, secondAdapter)

    const firstToast = first.runWithContext(() => Toast.use())
    const secondToast = second.runWithContext(() => Toast.use())
    expect(firstToast).toBe(firstAdapter)
    expect(first.runWithContext(() => Toast.use())).toBe(firstAdapter)
    expect(secondToast).toBe(secondAdapter)
    expect(() => missing.runWithContext(() => Toast.use())).toThrowError(
        'Toast provider is not registered in the client app.',
    )

    const error = UiError.from(new Error('internal detail'))
    firstToast.success('保存しました。', { autoClose: 15_000 })
    secondToast.error(error)
    expect(firstAdapter.success).toHaveBeenCalledExactlyOnceWith('保存しました。', { autoClose: 15_000 })
    expect(secondAdapter.error).toHaveBeenCalledExactlyOnceWith(error)
    expect(firstAdapter.error).not.toHaveBeenCalled()
    expect(secondAdapter.success).not.toHaveBeenCalled()
  })
})
