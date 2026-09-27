/**
 * Public error codes returned by the TravelPlan prototype API.
 */
export const TravelPlanHttpErrorCode = {
  InvalidRenameRequest: 'INVALID_RENAME_TRAVEL_PLAN_REQUEST',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
} as const

/**
 * Literal values exposed by the TravelPlanHttpErrorCode namespace.
 */
export type TravelPlanHttpErrorCode = typeof TravelPlanHttpErrorCode[
  keyof typeof TravelPlanHttpErrorCode
]
