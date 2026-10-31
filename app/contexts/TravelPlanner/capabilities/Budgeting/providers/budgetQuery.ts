import { inject } from 'vue'
import type { App, InjectionKey } from 'vue'
import type { PublicRuntimeConfig } from 'nuxt/schema'
import type { BudgetQuery } from '../usecases/queries/BudgetQuery'
import { BudgetHttpQuery } from '../infrastructure/queries/BudgetHttpQuery'
import { createHttpApiClient } from '~/support/Http/createHttpApiClient'

const key: InjectionKey<BudgetQuery> = Symbol('BudgetQuery')

/**
 * Request / current Nuxt app ごとの infrastructure-backed dependency を登録する。
 * UseCase instance 自体は共有しない。
 */
export function registerBudgetQuery(
    app: App,
    _config: PublicRuntimeConfig,
    dependency: BudgetQuery = new BudgetHttpQuery(createHttpApiClient())
): void {
  app.provide(key, dependency)
}

/**
 * 現在の provider scope の Port を取得する。未登録は構成不備として通知する。
 */
export function useBudgetQuery(): BudgetQuery {
  const dependency = inject(key)
  if (dependency === undefined) throw new Error('BudgetQuery is not provided.')
  return dependency
}
