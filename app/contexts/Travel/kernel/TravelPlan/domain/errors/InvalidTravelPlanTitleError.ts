import { BaseAppError } from '~/framework/error/BaseAppError'

/**
 * Indicates that raw input violates the TravelPlan title constraint.
 */
export class InvalidTravelPlanTitleError extends BaseAppError {

  public readonly code = 'INVALID_TRAVEL_PLAN_TITLE'

  public constructor(value: string) {
    super({
      message: `Travel plan title must contain between 1 and 80 characters (received length: ${value.trim().length}).`,
    })
  }
}
