import { BaseAppError } from '~/support/Error/app-error'

declare const travelPlanTitleBrand: unique symbol

export type TravelPlanTitle = string & {
  readonly [travelPlanTitleBrand]: 'TravelPlanTitle'
}

export function createTravelPlanTitle(value: string): TravelPlanTitle {
  const normalized = value.trim()

  if (normalized.length === 0 || normalized.length > 80) {
    throw new InvalidTravelPlanTitleError(value)
  }

  return normalized as TravelPlanTitle
}

export class InvalidTravelPlanTitleError extends BaseAppError {
  readonly code = 'INVALID_TRAVEL_PLAN_TITLE'

  constructor(value: string) {
    super({
      message: `Travel plan title must contain between 1 and 80 characters (received length: ${value.trim().length}).`,
    })
  }
}

