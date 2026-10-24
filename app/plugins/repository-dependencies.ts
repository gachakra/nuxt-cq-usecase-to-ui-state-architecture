import { defineNuxtPlugin, useRuntimeConfig } from '#imports'

import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'

/**
 * 全Repository dependencyを現在のNuxt appのVue DI scopeへ登録するcomposition root。
 *
 * Nuxtがclient appごと、SSRではrequestごとにpluginを実行するため、Repository instanceを
 * module scopeで共有せずにapplication-level injectionとして利用できる。
 */
export default defineNuxtPlugin((nuxtApp) => {

  const vueApp = nuxtApp.vueApp
  const publicConfig = useRuntimeConfig().public

  registerTravelPlanRepository(vueApp, publicConfig)
  registerPlaceRepository(vueApp, publicConfig)
  registerTravelPlanVisitRepository(vueApp, publicConfig)
})
