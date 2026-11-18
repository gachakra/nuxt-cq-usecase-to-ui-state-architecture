import { registerCostEstimateRepository } from '~/contexts/TravelPlanner/kernel/CostEstimate/providers/costEstimateRepository'
import { registerBudgetSettingRepository } from '~/contexts/TravelPlanner/capabilities/Budgeting/providers/budgetSettingRepository'
import { registerBudgetQuery } from '~/contexts/TravelPlanner/capabilities/Budgeting/providers/budgetQuery'
import { BudgetHttpApi } from '~/contexts/TravelPlanner/capabilities/Budgeting/infrastructure/BudgetHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'
import { defineNuxtPlugin, useRuntimeConfig } from '#imports'

import { registerTravelPlanRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanRepository'
import { registerPlaceRepository } from '~/contexts/TravelPlanner/kernel/Place/providers/placeRepository'
import { registerTravelPlanVisitRepository } from '~/contexts/TravelPlanner/kernel/TravelPlan/providers/travelPlanVisitRepository'

/**
 * 全Repository dependencyを現在のNuxt appのVue DI scopeへ登録するcomposition root。
 *
 * Nuxtがclient appごと、SSRではrequestごとにpluginを実行するため、Repository instanceを
 * module scopeで共有せずにapplication-level injectionとして利用できる。
 * Budgeting だけは採用済みの限定例外として、同じ BudgetHttpApi を二つの独立 Port へ登録する。
 * 各 Provider の InjectionKey と、UseCase から見える依存契約は分離したまま維持する。
 */
export default defineNuxtPlugin((nuxtApp) => {

  const vueApp = nuxtApp.vueApp
  const publicConfig = useRuntimeConfig().public

  registerTravelPlanRepository(vueApp, publicConfig)
  registerPlaceRepository(vueApp, publicConfig)
  registerCostEstimateRepository(vueApp, publicConfig)
  // Domain Repository と Application Read Port は独立した契約だが、HTTP Adapter は共有する。
  const budgetHttpApi = new BudgetHttpApi(createHttpApiClient())
  registerBudgetSettingRepository(
      vueApp,
      publicConfig,
      budgetHttpApi
  )
  registerBudgetQuery(
      vueApp,
      publicConfig,
      budgetHttpApi
  )
  registerTravelPlanVisitRepository(vueApp, publicConfig)
})
