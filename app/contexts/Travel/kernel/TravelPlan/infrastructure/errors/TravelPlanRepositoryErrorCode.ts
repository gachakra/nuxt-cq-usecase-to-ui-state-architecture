/**
 * Infrastructure failure categories emitted by TravelPlanRepository adapters.
 */
export const enum TravelPlanRepositoryErrorCode {
  Conflict = 'TRAVEL_PLAN_CONFLICT',
  InvalidResponse = 'INVALID_TRAVEL_PLAN_RESPONSE',
  NotFound = 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable = 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected = 'TRAVEL_PLAN_REPOSITORY_UNEXPECTED',
}
