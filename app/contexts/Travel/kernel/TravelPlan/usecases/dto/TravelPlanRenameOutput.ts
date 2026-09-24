import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'

/**
 * Application output returned after a TravelPlan title is renamed.
 */
export interface TravelPlanRenameOutput {
  readonly plan: TravelPlan
}
