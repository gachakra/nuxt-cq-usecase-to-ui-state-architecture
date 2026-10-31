import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { BudgetSettingRepository } from '../domain/repositories/BudgetSettingRepository'
import { BudgetSettingHttpApi } from '../infrastructure/repositories/BudgetSettingHttpApi'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const key: InjectionKey<BudgetSettingRepository> = Symbol('BudgetSettingRepository')

/**
 * Request / current Nuxt app ごとの infrastructure-backed dependency を登録する。
 * UseCase instance 自体は共有しない。
 */
export function registerBudgetSettingRepository(
    app: App,
    _config: PublicRuntimeConfig,
    dependency: BudgetSettingRepository = new BudgetSettingHttpApi(createHttpApiClient())
): void {
  app.provide(key, dependency)
}

/**
 * 現在の provider scope の Port を取得する。未登録は構成不備として通知する。
 */
export function useBudgetSettingRepository(): BudgetSettingRepository {
  const dependency = inject(key)
  if (dependency === undefined) throw new Error('BudgetSettingRepository is not provided.')
  return dependency
}
