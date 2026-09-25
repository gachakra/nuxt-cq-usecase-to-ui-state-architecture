import { InvalidTravelPlanIdError } from '~/contexts/Travel/kernel/TravelPlan/domain/errors/InvalidTravelPlanIdError'

declare const travelPlanIdBrand: unique symbol

/**
 * Validated identifier for a TravelPlan aggregate.
 */
export type TravelPlanId = string & {
  readonly [travelPlanIdBrand]: 'TravelPlanId'
}

/**
 * Concept namespace for constructing TravelPlanId values.
 */
export const TravelPlanId = {
  /**
   * Validates untrusted text and constructs a normalized TravelPlanId.
   *
   * @throws InvalidTravelPlanIdError when the normalized value is empty.
   */
  parse(value: string): TravelPlanId {

    const normalized = value.trim()

    if (normalized.length === 0) {
      throw new InvalidTravelPlanIdError(value)
    }

    return normalized as TravelPlanId
  },
} as const
