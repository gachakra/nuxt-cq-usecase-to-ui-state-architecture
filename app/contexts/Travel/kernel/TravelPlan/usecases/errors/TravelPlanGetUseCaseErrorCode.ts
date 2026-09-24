/**
 * Application meanings exposed by TravelPlanGetUseCase failures.
 */
export const enum TravelPlanGetUseCaseErrorCode {
  InvalidData = 'INVALID_TRAVEL_PLAN_DATA',
  NotFound = 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable = 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected = 'UNEXPECTED',
}
