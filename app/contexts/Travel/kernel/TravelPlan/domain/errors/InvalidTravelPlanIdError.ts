import { BaseAppError } from '~/framework/error/BaseAppError'

/**
 * Indicates that raw input cannot represent a TravelPlanId.
 */
export class InvalidTravelPlanIdError extends BaseAppError {

  public readonly code = 'INVALID_TRAVEL_PLAN_ID'

  public constructor(value: string) {
    super({
      message: `Travel plan id must not be empty (received: ${JSON.stringify(value)}).`,
    })
  }
}
