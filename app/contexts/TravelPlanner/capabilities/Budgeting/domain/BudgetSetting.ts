import type { TravelPlanId } from '../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import type { Money } from '../../../shared/domain/Money'

/**
 * PlanId を identity とする任意の上限。未設定はゼロ円と区別する。
 */
export interface BudgetSetting {

  readonly planId: TravelPlanId

  readonly limit?: Money
}
