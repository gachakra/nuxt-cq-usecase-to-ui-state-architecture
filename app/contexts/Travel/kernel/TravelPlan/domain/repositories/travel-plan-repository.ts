import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'

export interface TravelPlanRepository {
  findById(id: TravelPlanId): Promise<TravelPlan>
  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>
}

