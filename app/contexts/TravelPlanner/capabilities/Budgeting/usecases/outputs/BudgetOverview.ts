import type { TravelPlanWithPlaces } from '../../../../kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { CostEstimate } from '../../../../kernel/CostEstimate/domain/entities/CostEstimate'
import type { Place } from '../../../../kernel/Place/domain/entities/Place'
import type { BudgetSetting } from '../../domain/BudgetSetting'
import type { Money } from '../../../../shared/domain/Money'
import type { BudgetBalance } from './BudgetBalance'

/**
 * 予算管理用途に同時取得した Application snapshot。文言・HTML 表現は含まない。
 * historicalPlaces にない過去の Place は取得不能であり、削除済みとは断定しない。
 */
export interface BudgetOverview {

  readonly plan: TravelPlanWithPlaces

  readonly setting: BudgetSetting

  readonly estimates: readonly CostEstimate[]

  readonly estimatedTotal: Money

  readonly remaining?: BudgetBalance

  readonly isOverBudget?: boolean

  readonly historicalPlaces: readonly Place[]
}
