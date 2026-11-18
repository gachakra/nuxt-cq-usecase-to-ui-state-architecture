// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import type { App } from 'vue'

import { HeaderNavigationDestination } from '~/contexts/Analytics/kernel/Tracking/HeaderNavigationDestination'
import { useTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'
import trackingPlugin from '~/plugins/tracking.client'

const { runtime } = vi.hoisted(() => ({
    runtime: {
        trackingAdapter:        'in-memory',
        trackingGtmDemoConsent: false,
    },
}))

vi.mock('#imports', () => ({
    defineNuxtPlugin: (plugin: unknown) => plugin,
    useRuntimeConfig:  () => ({ public: runtime }),
}))

const browser = window as Window & { dataLayer?: Array<{ event: string }> }
const install = trackingPlugin as unknown as (app: { vueApp: App }) => void

beforeEach(() => {
  runtime.trackingAdapter = 'in-memory'
  runtime.trackingGtmDemoConsent = false
  delete browser.dataLayer
})

describe('Tracking Client plugin', () => {
  it('in-memory が既定でdataLayerを作成しない', () => {
    const app = createApp({})
    install({ vueApp: app })
    app.runWithContext(useTracking).planCreateSucceeded()

    expect(browser.dataLayer).toBeUndefined()
  })

  it('gtmで既存のdataLayerを上書きせず登録する', () => {
    runtime.trackingAdapter = 'gtm'
    runtime.trackingGtmDemoConsent = true
    const originalLayer = [{ event: 'existing_event' }]
    browser.dataLayer = originalLayer
    const app = createApp({})

    install({ vueApp: app })
    app.runWithContext(useTracking).headerNavigationClicked(HeaderNavigationDestination.PlaceList)

    expect(browser.dataLayer).toBe(originalLayer)
    expect(originalLayer).toEqual([
      { event: 'existing_event' },
      { event: 'header_place_list_clicked' },
    ])
  })

  it('gtmでも擬似同意がなければdataLayerへ送らない', () => {
    runtime.trackingAdapter = 'gtm'
    const app = createApp({})
    install({ vueApp: app })
    app.runWithContext(useTracking).headerNavigationClicked(HeaderNavigationDestination.Home)

    expect(browser.dataLayer).toBeUndefined()
  })

  it('gtmでdataLayerが存在しない場合、許可された初回記録時にだけ生成する', () => {
    runtime.trackingAdapter = 'gtm'
    runtime.trackingGtmDemoConsent = true
    const app = createApp({})

    install({ vueApp: app })
    expect(browser.dataLayer).toBeUndefined()

    app.runWithContext(useTracking).planCreateSucceeded()
    expect(browser.dataLayer).toEqual([{ event: 'plan_create_succeeded' }])
  })

  it('gtmの未同意時には例外を投げるgetterにもアクセスしない', () => {
    runtime.trackingAdapter = 'gtm'
    const getter = vi.fn(() => { throw new Error('dataLayer getter unavailable') })
    Object.defineProperty(browser, 'dataLayer', {
        configurable: true,
        get: getter,
    })

    try {
      const app = createApp({})
      expect(() => install({ vueApp: app })).not.toThrow()
      expect(() => app.runWithContext(useTracking).planCreateRequested()).not.toThrow()
      expect(getter).not.toHaveBeenCalled()
    }
    finally {
      delete browser.dataLayer
    }
  })

  it('gtmの同意時もgetter例外が元のUI操作に伝播しない', () => {
    runtime.trackingAdapter = 'gtm'
    runtime.trackingGtmDemoConsent = true
    const getter = vi.fn(() => { throw new Error('dataLayer getter unavailable') })
    Object.defineProperty(browser, 'dataLayer', {
        configurable: true,
        get: getter,
    })

    try {
      const app = createApp({})
      expect(() => install({ vueApp: app })).not.toThrow()
      expect(getter).not.toHaveBeenCalled()
      expect(() => app.runWithContext(useTracking).planCreateSucceeded()).not.toThrow()
      expect(getter).toHaveBeenCalledOnce()
    }
    finally {
      delete browser.dataLayer
    }
  })

  it('gtmの同意時も書込不可dataLayerによるTypeErrorを隔離する', () => {
    runtime.trackingAdapter = 'gtm'
    runtime.trackingGtmDemoConsent = true
    Object.defineProperty(browser, 'dataLayer', {
        configurable: true,
        value: undefined,
        writable: false,
    })

    try {
      const app = createApp({})
      expect(() => install({ vueApp: app })).not.toThrow()
      expect(() => app.runWithContext(useTracking).planCreateSucceeded()).not.toThrow()
    }
    finally {
      delete browser.dataLayer
    }
  })

  it('gtmの同意時もsetter例外が元のUI操作に伝播しない', () => {
    runtime.trackingAdapter = 'gtm'
    runtime.trackingGtmDemoConsent = true
    const setter = vi.fn(() => { throw new Error('dataLayer setter unavailable') })
    Object.defineProperty(browser, 'dataLayer', {
        configurable: true,
        get() { return undefined },
        set: setter,
    })

    try {
      const app = createApp({})
      expect(() => install({ vueApp: app })).not.toThrow()
      expect(setter).not.toHaveBeenCalled()
      expect(() => app.runWithContext(useTracking).planCreateSucceeded()).not.toThrow()
      expect(setter).toHaveBeenCalledOnce()
    }
    finally {
      delete browser.dataLayer
    }
  })

  it('未知の設定値では安全なin-memoryへフォールバックする', () => {
    runtime.trackingAdapter = 'unsupported'
    const app = createApp({})
    install({ vueApp: app })
    app.runWithContext(useTracking).planCreateSucceeded()

    expect(browser.dataLayer).toBeUndefined()
  })
})
