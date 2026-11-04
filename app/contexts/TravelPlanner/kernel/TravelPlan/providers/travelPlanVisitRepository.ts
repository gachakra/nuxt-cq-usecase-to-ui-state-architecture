import type { PublicRuntimeConfig } from 'nuxt/schema'
import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import type { TravelPlanVisitRepository } from '../domain/repositories/TravelPlanVisitRepository'
import { TravelPlanVisitHttpApi } from '../infrastructure/repositories/TravelPlanVisitHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const TravelPlanVisitRepositoryKey: InjectionKey<TravelPlanVisitRepository> = Symbol('TravelPlanVisitRepository')

/**
 * 現在の app / SSR request の Repository binding。UseCase / Query state の lifetime は所有しない。
 */
export function registerTravelPlanVisitRepository(
    vueApp: App,
    publicConfig: PublicRuntimeConfig,
    repository: TravelPlanVisitRepository = createTravelPlanVisitRepository(publicConfig),
): void {
  vueApp.provide(TravelPlanVisitRepositoryKey, repository)
}

/**
 * UseCase composition 時だけ現在の Repository を取得する。
 */
export function useTravelPlanVisitRepository(): TravelPlanVisitRepository {

  const repository = inject(TravelPlanVisitRepositoryKey)
  if (repository === undefined) {
    throw new Error('TravelPlanVisitRepository is not provided.')
  }
  return repository
}

function createTravelPlanVisitRepository(_publicConfig: PublicRuntimeConfig): TravelPlanVisitRepository {
  return new TravelPlanVisitHttpApi(createHttpApiClient())
}
