/**
 * TravelPlan API が HTTP boundary で公開する Error vocabulary。
 * POST / PUT / PATCH の ingress failure を operation ごとに区別する。
 */
export const TravelPlanHttpErrorCode = {
    InvalidCollectionPath: 'INVALID_TRAVEL_PLAN_COLLECTION_PATH',
    InvalidRouteId:        'INVALID_TRAVEL_PLAN_ROUTE_ID',
    InvalidUpdateRequest:  'INVALID_TRAVEL_PLAN_UPDATE_REQUEST',
    InvalidPatchRequest:   'INVALID_TRAVEL_PLAN_PATCH_REQUEST',
    InvalidCreateRequest:  'INVALID_TRAVEL_PLAN_CREATE_REQUEST',
    NotFound:              'TRAVEL_PLAN_NOT_FOUND',
    VisitPlaceMissing:     'TRAVEL_PLAN_VISIT_PLACE_MISSING',
    PlaceNotFound:         'TRAVEL_PLAN_PLACE_NOT_FOUND',
} as const

/**
 * TravelPlanHttpErrorCode が公開する literal value の集合。
 */
export type TravelPlanHttpErrorCode =
    typeof TravelPlanHttpErrorCode[
        keyof typeof TravelPlanHttpErrorCode
        ]
