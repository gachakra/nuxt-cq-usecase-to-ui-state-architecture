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
 * GTM を選んだ場合も SDK は読み込まず、実際の記録時に既存 dataLayer を再利用する。
 * 開発用の明示的な擬似同意なしには dataLayer の取得・初期化すら行わない。
 *
 * 実際の本番 Consent はユーザー単位の同意管理と Google Consent Mode を
 * 別途設計する必要があるため、環境変数のみで本番送信を許可しない。
 */
export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig().public

  let adapter: TrackingAdapter
  if (config.trackingAdapter === TrackingAdapterMode.Gtm) {
    const gtmWindow = window as Window & { dataLayer?: GtmDataLayer }
    // 同意が得られて実際に記録するときだけ、dataLayer を取得・初期化する。
    // Getter / Setter / push の失敗は createTracking() の no-throw 境界で隔離される。
    // GTM が監視する既存配列は置換せず、Script も読み込まない。
    const dataLayer: GtmDataLayer = {
        push(message) {
          const target: GtmDataLayer = (gtmWindow.dataLayer ??= [])
          return target.push(message)
        },
    }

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
