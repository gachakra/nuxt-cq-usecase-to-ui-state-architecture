import type { TravelPlanId } from '../../../../kernel/TravelPlan/domain/ids/TravelPlanId'
import type { BudgetOverview } from '../outputs/BudgetOverview'

/**
 * 予算管理の複合 read port。Domain Repository と独立し、Execution / Vue を知らない。
 */
export interface BudgetQuery {

  findOverview(planId: TravelPlanId): Promise<BudgetOverview>
}
