import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import { createTracking } from './Tracking'
import type { Tracking, TrackingAdapter } from './Tracking'

const key: InjectionKey<Tracking> = Symbol('Tracking')

// 記録先や可変 state を持たないため、複数 app / request で共有できる。
const disabledTracking: Tracking = {
    planCreateRequested() {},
    planCreateSucceeded() {},
    planCreateVisitAdded() {},
    headerNavigationClicked() {},
    placeListDataObserved() {},
}

/** UI の利用する API を app ごとに構成する。Adapter の状態は登録元が所有する。 */
export function registerTracking(app: App, adapter: TrackingAdapter): void {
  app.provide(key, createTracking(adapter))
}

/**
 * Vue setup 等で取得し、操作や完了時の callback で利用する。
 * SSR と client の未登録時は、計測できない状態を no-op として扱う。
 */
export function useTracking(): Tracking {
  if (import.meta.server) {
    return disabledTracking
  }
  return inject(key, disabledTracking)
}
