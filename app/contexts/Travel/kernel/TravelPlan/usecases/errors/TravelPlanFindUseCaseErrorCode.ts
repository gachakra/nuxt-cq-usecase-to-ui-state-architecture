/**
 * Application meanings exposed by TravelPlanFindUseCase failures.
 */
export const TravelPlanFindUseCaseErrorCode = {
  InvalidData: 'INVALID_TRAVEL_PLAN_DATA',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
} as const

/**
 * Literal values exposed by the TravelPlanFindUseCaseErrorCode namespace.
 */
export type TravelPlanFindUseCaseErrorCode = typeof TravelPlanFindUseCaseErrorCode[
  keyof typeof TravelPlanFindUseCaseErrorCode
]
