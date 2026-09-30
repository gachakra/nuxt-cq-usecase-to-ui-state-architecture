import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlanNewInput } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlanNewInput'
import type { TravelPlanPatch } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlanPatch'
import type { TravelPlanStatus } from '~/contexts/Travel/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * Core travel plan domain value used by application UseCases.
 */
export interface TravelPlan {

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly id: TravelPlanId

  readonly startDate: string

  readonly status: TravelPlanStatus

  readonly title: TravelPlanTitle
}

/**
 * Domain-owned construction and immutable-copy operations for TravelPlan.
 */
export const TravelPlan = {

  /**
   * Creates a TravelPlan from values already validated at their boundaries.
   */
  new(input: TravelPlanNewInput): TravelPlan {
    return {
      ...input,
      highlights: [...input.highlights],
    }
  },

  /**
   * Derives a modified TravelPlan without mutating the source object.
   */
  copy(source: TravelPlan, patch: TravelPlanPatch): TravelPlan {
    return TravelPlan.new({
      ...source,
      ...patch,
    })
  },
} as const
