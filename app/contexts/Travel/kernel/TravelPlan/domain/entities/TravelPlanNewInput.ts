import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * Validated values required to construct a new TravelPlan domain object.
 */
export interface TravelPlanNewInput {

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly id: TravelPlanId

  readonly startDate: string

  readonly status: TravelPlanStatus

  readonly title: TravelPlanTitle
}
