import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'

/**
 * Application output returned when a TravelPlan query succeeds.
 */
export interface TravelPlanGetOutput {
  readonly plan: TravelPlan
}
