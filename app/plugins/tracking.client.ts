import { defineNuxtPlugin, useRuntimeConfig } from '#imports'

import type { TrackingAdapter } from '~/contexts/Analytics/kernel/Tracking/Tracking'
import { TrackingGtmAdapter } from '~/contexts/Analytics/kernel/Tracking/infrastructure/TrackingGtmAdapter'
import type { GtmDataLayer } from '~/contexts/Analytics/kernel/Tracking/infrastructure/TrackingGtmAdapter'
import { TrackingInMemoryAdapter } from '~/contexts/Analytics/kernel/Tracking/infrastructure/TrackingInMemoryAdapter'
import { registerTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'

const TrackingAdapterMode = {
    InMemory: 'in-memory',
    Gtm:      'gtm',
} as const

/**
 * UI の Tracking Dependency を Client App ごとに構成する Composition Root。
 *
 * 既定は状態を app 間で共有しない InMemory Adapter。
 * GTM を選んだ場合も SDK は読み込まず、既存 dataLayer を再利用する。
 * 開発用の明示的な擬似同意なしには dataLayer に push しない。
 *
 * 実際の本番 Consent はユーザー単位の同意管理と Google Consent Mode を
 * 別途設計する必要があるため、環境変数のみで本番送信を許可しない。
 */
export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig().public

  let adapter: TrackingAdapter
  if (config.trackingAdapter === TrackingAdapterMode.Gtm) {
    const gtmWindow = window as Window & { dataLayer?: GtmDataLayer }
    // GTMが既に監視している配列を置換しない。Scriptのロードも行わない。
    const dataLayer = (gtmWindow.dataLayer ??= [])

    adapter = new TrackingGtmAdapter(
        dataLayer,
        () => import.meta.env.DEV && config.trackingGtmDemoConsent === true,
    )
  }
  else {
    // 未定義や未知の設定値も外部送信しない既定にフォールバックする。
    adapter = new TrackingInMemoryAdapter()
  }

  registerTracking(nuxtApp.vueApp, adapter)
})
