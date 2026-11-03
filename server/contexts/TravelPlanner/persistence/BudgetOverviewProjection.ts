import { TravelPlanStore } from './TravelPlanStore'
import { PlaceStore } from './PlaceStore'
import { CostEstimateStore, CostEstimateStoreError } from './CostEstimateStore'
import { BudgetSettingStore } from './BudgetSettingStore'
import { BudgetOverviewResponseSchema } from '../http/schemas/BudgetSchemas'

/**
 * 同じ同期 operation の中で Plan / Visits / Places / 見積 / 上限を読む。
 * await を挟まない single-process prototype snapshot であり、DB transaction 保証ではない。
 */
export const BudgetOverviewProjection = {
    find(planId: string) {
      const plan = TravelPlanStore.findById(planId)
      if (plan === undefined) {
        throw new CostEstimateStoreError('plan-not-found', 'Travel plan was not found.')
      }
      const visits = plan.visits.map(visit => {
        const place = PlaceStore.findById(visit.place_id)
        if (place === undefined) {
          throw new CostEstimateStoreError('inconsistent', 'An active visit references an unavailable place.')
        }
        return { ...visit, place }
      })
      const estimates = CostEstimateStore.list(planId)
      const setting = BudgetSettingStore.find(planId)
      const total = estimates.reduce((sum, estimate) => sum + estimate.amount.value, 0)
      if (!Number.isSafeInteger(total)) {
        throw new CostEstimateStoreError('inconsistent', 'Stored estimate total exceeds the safe integer range.')
      }
      const historicalIds = new Set(estimates.flatMap(estimate => estimate.visit === null
          ? []
          : [estimate.visit.place_id]))
      const historicalPlaces = [...historicalIds].flatMap(id => {
        const place = PlaceStore.findById(id)
        // 過去参照の欠落は active Visit の参照整合性不良と区別する。欠落自体が lookup 結果になる。
        return place === undefined ? [] : [place]
      })
      const parsed = BudgetOverviewResponseSchema.safeParse({
          plan:              { ...plan, visits },
          setting,
          estimates,
          estimated_total:   { value: total, currency: 'JPY' },
          remaining:         setting.limit === null
              ? null
              : { value: setting.limit.value - total, currency: 'JPY' },
          is_over_budget:    setting.limit === null
              ? null
              : total > setting.limit.value,
          historical_places: historicalPlaces,
      })
      if (!parsed.success) {
        throw new CostEstimateStoreError(
            'inconsistent',
            'Stored budget snapshot violates the egress contract.',
            parsed.error
        )
      }
      return parsed.data
    },
} as const
