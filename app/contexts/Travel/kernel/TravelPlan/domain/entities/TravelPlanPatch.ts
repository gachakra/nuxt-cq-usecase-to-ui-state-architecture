import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'

/**
 * Mutable fields accepted when deriving an immutable TravelPlan copy.
 */
export interface TravelPlanPatch {

  readonly destination?: string

  readonly endDate?: string

  readonly highlights?: readonly string[]

  readonly startDate?: string

  readonly status?: TravelPlanStatus

  readonly title?: TravelPlanTitle
}
