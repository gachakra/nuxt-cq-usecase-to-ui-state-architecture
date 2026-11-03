import { defineNuxtPlugin } from '#imports'

import { TrackingInMemoryAdapter } from '~/contexts/Analytics/kernel/Tracking/TrackingInMemoryAdapter'
import { registerTracking } from '~/contexts/Analytics/kernel/Tracking/useTracking'

/** Client app ごとに記録先を構成する。記録は browser のメモリ内で完結する。 */
export default defineNuxtPlugin((nuxtApp) => {
  registerTracking(nuxtApp.vueApp, new TrackingInMemoryAdapter())
})
