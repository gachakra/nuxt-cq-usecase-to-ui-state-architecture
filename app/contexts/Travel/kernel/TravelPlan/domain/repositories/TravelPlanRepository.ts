import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * Domain-facing persistence boundary required by TravelPlan UseCases.
 *
 * Implementations must translate transport concerns before returning domain
 * values or throwing repository-level errors.
 */
export interface TravelPlanRepository {

  findById(id: TravelPlanId): Promise<TravelPlan>

  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>
}
