import type { StoredTravelPlanStatus } from './StoredTravelPlanStatus'

/**
 * Persistence representation returned by the prototype server API.
 *
 * Its snake_case shape is deliberately independent from the client Domain
 * entity and is validated again at the client transport boundary.
 */
export interface StoredTravelPlan {

  readonly destination: string
  readonly end_date: string
  readonly highlights: string[]
  readonly id: string
  readonly start_date: string
  readonly status: StoredTravelPlanStatus
  readonly title: string
}
