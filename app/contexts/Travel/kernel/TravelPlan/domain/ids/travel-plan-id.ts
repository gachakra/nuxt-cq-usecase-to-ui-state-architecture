import { BaseAppError } from '~/support/Error/app-error'

declare const travelPlanIdBrand: unique symbol

export type TravelPlanId = string & {
  readonly [travelPlanIdBrand]: 'TravelPlanId'
}

export function createTravelPlanId(value: string): TravelPlanId {
  const normalized = value.trim()

  if (normalized.length === 0) {
    throw new InvalidTravelPlanIdError(value)
  }

  return normalized as TravelPlanId
}

export class InvalidTravelPlanIdError extends BaseAppError {
  readonly code = 'INVALID_TRAVEL_PLAN_ID'

  constructor(value: string) {
    super({
      message: `Travel plan id must not be empty (received: ${JSON.stringify(value)}).`,
    })
  }
}

