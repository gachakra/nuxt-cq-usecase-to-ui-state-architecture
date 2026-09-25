import { InvalidTravelPlanTitleError } from '~/contexts/Travel/kernel/TravelPlan/domain/errors/InvalidTravelPlanTitleError'

declare const travelPlanTitleBrand: unique symbol

/**
 * Normalized title whose length satisfies the TravelPlan invariant.
 */
export type TravelPlanTitle = string & {
  readonly [travelPlanTitleBrand]: 'TravelPlanTitle'
}

/**
 * Concept namespace for constructing TravelPlanTitle values.
 */
export const TravelPlanTitle = {
  /**
   * Validates untrusted text, trims it, and constructs a TravelPlanTitle.
   *
   * @throws InvalidTravelPlanTitleError when the normalized length is outside
   * the inclusive range from 1 to 80 characters.
   */
  parse(value: string): TravelPlanTitle {

    const normalized = value.trim()

    if (normalized.length === 0 || normalized.length > 80) {
      throw new InvalidTravelPlanTitleError(value)
    }

    return normalized as TravelPlanTitle
  },
} as const
