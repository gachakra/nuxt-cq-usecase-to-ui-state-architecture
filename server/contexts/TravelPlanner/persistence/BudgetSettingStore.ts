import { TravelPlanStore } from './TravelPlanStore'
import { CostEstimateStoreError } from './CostEstimateStore'
import { BudgetSettingResponseSchema } from '../http/schemas/BudgetSchemas'
import type { z } from 'zod'
import type { MoneySchema } from '../http/schemas/MoneySchema'

const settings = new Map<string, z.infer<typeof BudgetSettingResponseSchema>>()

/**
 * Plan ごとの任意上限だけを保存する。見積合計を別保存値にしない。
 * 設定が存在しない既存 Plan には limit:null のデフォルトを返す。
 */
export const BudgetSettingStore = {
    find(planId: string): z.infer<typeof BudgetSettingResponseSchema> {
      assertPlan(planId)
      return structuredClone(settings.get(planId) ?? { plan_id: planId, limit: null })
    },
    setLimit(planId: string, limit: z.infer<typeof MoneySchema> | null): z.infer<typeof BudgetSettingResponseSchema> {
      assertPlan(planId)
      const candidate = BudgetSettingResponseSchema.parse({ plan_id: planId, limit })
      const stored = structuredClone(candidate)
      const result = structuredClone(stored)
      settings.set(planId, stored)
      return result
    },
} as const

function assertPlan(planId: string): void {
  if (TravelPlanStore.findById(planId) === undefined) {
    throw new CostEstimateStoreError('plan-not-found', 'Travel plan was not found.')
  }
}
