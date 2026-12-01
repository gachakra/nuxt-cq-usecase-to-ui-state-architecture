import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { CostEstimateRepository } from '../domain/repositories/CostEstimateRepository'
import { CostEstimateHttpApi } from '../infrastructure/repositories/CostEstimateHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const key: InjectionKey<CostEstimateRepository> = Symbol('CostEstimateRepository')

/**
 * Request / current Nuxt app ごとの infrastructure-backed Port を登録する。
 * UseCase instance 自体は共有しない。
 */
export function registerCostEstimateRepository(
    app: App,
    _config: PublicRuntimeConfig,
    repository: CostEstimateRepository = new CostEstimateHttpApi(createHttpApiClient())
): void {
  app.provide(key, repository)
}

/**
 * 現在の provider scope の Port を取得する。未登録は構成不備として通知する。
 */
export function useCostEstimateRepository(): CostEstimateRepository {

  const repository = inject(key)
  if (repository === undefined) {
    throw new Error('CostEstimateRepository is not provided.')
  }
  return repository
}
