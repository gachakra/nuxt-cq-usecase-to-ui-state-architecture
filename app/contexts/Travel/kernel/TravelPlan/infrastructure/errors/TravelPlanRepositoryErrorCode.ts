/**
 * Infrastructure failure categories emitted by TravelPlanRepository adapters.
 */
export const TravelPlanRepositoryErrorCode = {
  Conflict: 'TRAVEL_PLAN_CONFLICT',
  InvalidResponse: 'INVALID_TRAVEL_PLAN_RESPONSE',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'TRAVEL_PLAN_REPOSITORY_UNEXPECTED',
} as const

/**
 * Literal values exposed by the TravelPlanRepositoryErrorCode namespace.
 */
export type TravelPlanRepositoryErrorCode = typeof TravelPlanRepositoryErrorCode[
  keyof typeof TravelPlanRepositoryErrorCode
]
