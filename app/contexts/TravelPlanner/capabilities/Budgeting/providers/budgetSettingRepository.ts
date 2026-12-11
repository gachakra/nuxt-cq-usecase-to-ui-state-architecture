import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { BudgetSettingRepository } from '../domain/repositories/BudgetSettingRepository'
import { BudgetHttpApi } from '../infrastructure/BudgetHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const key: InjectionKey<BudgetSettingRepository> = Symbol('BudgetSettingRepository')

/**
 * Request / current Nuxt app ごとの infrastructure-backed Port を登録する。
 * UseCase instance 自体は共有しない。
 */
export function registerBudgetSettingRepository(
    app: App,
    _config: PublicRuntimeConfig,
    repository: BudgetSettingRepository = new BudgetHttpApi(createHttpApiClient())
): void {
  app.provide(key, repository)
}

/**
 * 現在の provider scope の Port を取得する。未登録は構成不備として通知する。
 */
export function useBudgetSettingRepository(): BudgetSettingRepository {

  const repository = inject(key)
  if (repository === undefined) {
    throw new Error('BudgetSettingRepository is not provided.')
  }
  return repository
}
