/**
 * Application meanings exposed by TravelPlanRenameUseCase failures.
 */
export const enum TravelPlanRenameUseCaseErrorCode {
  Conflict = 'CONFLICT',
  InvalidTitle = 'INVALID_TITLE',
  NotFound = 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable = 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected = 'UNEXPECTED',
}
