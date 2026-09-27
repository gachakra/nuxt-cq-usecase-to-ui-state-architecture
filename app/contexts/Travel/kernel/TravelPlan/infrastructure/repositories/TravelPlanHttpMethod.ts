/**
 * HTTP methods required by the TravelPlan repository adapter.
 */
export const TravelPlanHttpMethod = {
  Find: 'GET',
  Rename: 'PATCH',
} as const

/**
 * Literal values exposed by the TravelPlanHttpMethod runtime namespace.
 */
export type TravelPlanHttpMethod = typeof TravelPlanHttpMethod[
  keyof typeof TravelPlanHttpMethod
]
