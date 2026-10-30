import type { PublicRuntimeConfig } from 'nuxt/schema'
import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'

import type { PlaceRepository } from '../domain/repositories/PlaceRepository'
import { PlaceHttpApi } from '../infrastructure/repositories/PlaceHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const PlaceRepositoryKey: InjectionKey<PlaceRepository> = Symbol('PlaceRepository')

/**
 * 現在の Nuxt app / SSR request の Vue scope に Repository を登録する。
 * UseCase instance や mutable Query state は共有しない。
 */
export function registerPlaceRepository(
    vueApp: App,
    publicConfig: PublicRuntimeConfig,
    repository: PlaceRepository = createPlaceRepository(publicConfig),
): void {
  vueApp.provide(PlaceRepositoryKey, repository)
}

/**
 * setup 時に現在の provider binding を取得する。execute 中には呼ばない。
 */
export function usePlaceRepository(): PlaceRepository {

  const repository = inject(PlaceRepositoryKey)
  if (repository === undefined) {
    throw new Error('PlaceRepository is not provided.')
  }
  return repository
}

function createPlaceRepository(_publicConfig: PublicRuntimeConfig): PlaceRepository {
  return new PlaceHttpApi(createHttpApiClient())
}
