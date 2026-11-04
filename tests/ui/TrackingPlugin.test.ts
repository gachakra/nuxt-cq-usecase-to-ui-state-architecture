// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import type { App } from 'vue'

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
    app.runWithContext(useTracking).placeListLinkClicked()

    expect(browser.dataLayer).toBe(originalLayer)
    expect(originalLayer).toEqual([
      { event: 'existing_event' },
      { event: 'place_list_link_clicked' },
    ])
  })

  it('gtmでも擬似同意がなければdataLayerへ送らない', () => {
    runtime.trackingAdapter = 'gtm'
    const app = createApp({})
    install({ vueApp: app })
    app.runWithContext(useTracking).planCreateRequested()

    expect(browser.dataLayer).toEqual([])
  })

  it('未知の設定値では安全なin-memoryへフォールバックする', () => {
    runtime.trackingAdapter = 'unsupported'
    const app = createApp({})
    install({ vueApp: app })
    app.runWithContext(useTracking).planCreateSucceeded()

    expect(browser.dataLayer).toBeUndefined()
  })
})
