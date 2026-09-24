/**
 * Application meanings exposed by TravelPlanRenameUseCase failures.
 */
export const TravelPlanRenameUseCaseErrorCode = {
  Conflict: 'CONFLICT',
  InvalidTitle: 'INVALID_TITLE',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
} as const

/**
 * Literal values exposed by the TravelPlanRenameUseCaseErrorCode namespace.
 */
export type TravelPlanRenameUseCaseErrorCode = typeof TravelPlanRenameUseCaseErrorCode[
  keyof typeof TravelPlanRenameUseCaseErrorCode
]
