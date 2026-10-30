/**
 * 訪問予定 HTTP boundary の browser-safe failure vocabulary。
 */
export const TravelPlanVisitHttpErrorCode = {
    InvalidPath:    'INVALID_TRAVEL_PLAN_VISIT_PATH',
    InvalidRequest: 'INVALID_TRAVEL_PLAN_VISIT_REQUEST',
    PlanNotFound:   'TRAVEL_PLAN_NOT_FOUND',
    PlaceNotFound:  'PLACE_NOT_FOUND',
    Duplicate:      'TRAVEL_PLAN_VISIT_DUPLICATE',
} as const
