/**
 * TravelPlan API が HTTP boundary で公開する Error vocabulary。
 * PATCH の検証失敗は title-only Rename を含む endpoint 全体を表し、個別 UseCase に限定しない。
 */
export const TravelPlanHttpErrorCode = {
  InvalidCollectionPath: 'INVALID_TRAVEL_PLAN_COLLECTION_PATH',
  InvalidRouteId: 'INVALID_TRAVEL_PLAN_ROUTE_ID',
  InvalidPatchRequest: 'INVALID_TRAVEL_PLAN_PATCH_REQUEST',
  InvalidCreateRequest: 'INVALID_TRAVEL_PLAN_CREATE_REQUEST',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
} as const

/**
 * TravelPlanHttpErrorCode が公開する literal value の集合。
 */
export type TravelPlanHttpErrorCode = typeof TravelPlanHttpErrorCode[
  keyof typeof TravelPlanHttpErrorCode
]
