import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * TravelPlanFindUseCase が検索対象を特定するための query。
 */
export interface TravelPlanFindQuery {

  readonly planId: TravelPlanId
}
