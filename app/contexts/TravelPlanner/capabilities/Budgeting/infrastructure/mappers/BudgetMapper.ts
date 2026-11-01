import type { z } from 'zod'
import type { BudgetSetting } from '../../domain/BudgetSetting'
import type { BudgetOverview } from '../../usecases/outputs/BudgetOverview'
import { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import { TravelPlanMapper } from '../../../../kernel/TravelPlan/infrastructure/mappers/TravelPlanMapper'
import { CostEstimateMapper } from '../../../../kernel/CostEstimate/infrastructure/mappers/CostEstimateMapper'
import { PlaceMapper } from '../../../../kernel/Place/infrastructure/mappers/PlaceMapper'
import { Money } from '../../../../shared/domain/Money'
import { DomainInvariantError } from '../../../../shared/errors/DomainInvariantError'
import type { BudgetOverviewResponseSchema, BudgetSettingResponseSchema } from '../schemas/BudgetSchemas'

/**
 * Domain と Application Output を復元する。transport の集計値も constituent と照合する。
 */
export const BudgetMapper = {

    toSetting(response: z.infer<typeof BudgetSettingResponseSchema>): BudgetSetting {
      return {
          planId: TravelPlanId.parse(response.plan_id),
          ...(response.limit === null
              ? {}
              : { limit: Money.create(response.limit.value, response.limit.currency) }),
      }
    },

    toOverview(response: z.infer<typeof BudgetOverviewResponseSchema>): BudgetOverview {

      const plan = TravelPlanMapper.toWithPlaces(response.plan)
      const setting = BudgetMapper.toSetting(response.setting)
      const estimates = response.estimates.map(CostEstimateMapper.toDomain)
      const estimatedTotal = Money.sum(estimates.map(estimate => estimate.amount))

      const remaining = setting.limit === undefined
          ? undefined
          : {
              amount: setting.limit.amount - estimatedTotal.amount,
              currency: estimatedTotal.currency,
            }

      const isOverBudget = remaining === undefined
          ? undefined
          : remaining.amount < 0

      // Transport Schema が保証しない所属・集合・集計の snapshot 整合性を確認する。
      const settingBelongsToPlan = setting.planId === plan.id
      const allEstimatesBelongToPlan = estimates.every(estimate => estimate.planId === plan.id)
      const estimateIdsAreUnique = new Set(estimates.map(estimate => estimate.id)).size === estimates.length

      const estimatedTotalMatches = estimatedTotal.amount === response.estimated_total.value
      const remainingMatches = (remaining?.amount ?? null) === (response.remaining?.value ?? null)
      const overBudgetMatches = (isOverBudget ?? null) === response.is_over_budget

      const isConsistentSnapshot = settingBelongsToPlan
          && allEstimatesBelongToPlan
          && estimateIdsAreUnique
          && estimatedTotalMatches
          && remainingMatches
          && overBudgetMatches

      if (!isConsistentSnapshot) {

        throw new DomainInvariantError(
            'inconsistent-budget-response',
            'Budget response does not describe one consistent plan snapshot.')
      }

      return {
          plan,
          setting,
          estimates,
          estimatedTotal,
          ...(remaining === undefined
              ? {}
              : { remaining, isOverBudget }),
          historicalPlaces: response.historical_places.map(PlaceMapper.toDomain),
      }
    },
} as const
