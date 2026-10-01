import { $fetch } from '#imports'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import { inject } from 'vue'
import type {
  App,
  InjectionKey,
} from 'vue'

import type { TravelPlanRepository } from '~/contexts/Travel/kernel/TravelPlan/domain/repositories/TravelPlanRepository'
import { TravelPlanHttpApi } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/repositories/TravelPlanHttpApi'
import { HttpApiClient } from '~/support/Http/HttpApiClient'

const TravelPlanRepositoryKey: InjectionKey<TravelPlanRepository>
  = Symbol('TravelPlanRepository')

/**
 * public runtime config に対応する TravelPlanRepository を生成し、指定された Vue app へ登録する。
 *
 * Nuxt plugin が request / Nuxt app instance ごとの `vueApp` と browser-safe な config を渡し、
 * 全 descendant の UseCase composition へ同じ Repository instance を共有する。
 *
 * @param vueApp Repository を登録する現在の Vue application instance。
 * @param publicConfig Repository の具象選択・構成に利用できる public runtime config。
 * @param repository test や明示的な composition で既定の具象を差し替える場合の Repository。
 */
export function registerTravelPlanRepository(
  vueApp: App,
  publicConfig: PublicRuntimeConfig,
  repository: TravelPlanRepository = createTravelPlanRepository(publicConfig),
): void {

  vueApp.provide(
    TravelPlanRepositoryKey,
    repository,
  )
}

/**
 * 現在の Vue provider scope に binding された TravelPlanRepository を取得する。
 *
 * @throws Error Nuxt plugin が Repository を provide していない場合。
 */
export function useTravelPlanRepository(): TravelPlanRepository {

  const repository = inject(TravelPlanRepositoryKey)

  if (repository === undefined) {
    throw new Error('TravelPlanRepository is not provided.')
  }

  return repository
}

/**
 * 現在の Application configuration に対応する TravelPlanRepository を生成する。
 *
 * 具象が増えた場合の selection policy はこの operation 内へ閉じ込める。
 */
function createTravelPlanRepository(
  _publicConfig: PublicRuntimeConfig,
): TravelPlanRepository {

  const httpClient = new HttpApiClient(
    (request, options) => $fetch(request, {
      body: options?.body,
      method: options?.method,
    }),
  )

  return new TravelPlanHttpApi(httpClient)
}
