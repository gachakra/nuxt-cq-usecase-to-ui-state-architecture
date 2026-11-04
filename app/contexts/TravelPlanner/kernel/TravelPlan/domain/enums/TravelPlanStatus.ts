/**
 * Lifecycle state currently supported by the TravelPlan prototype.
 */
export const TravelPlanStatus = {
    Draft: 'draft',
    Ready: 'ready',
} as const

/**
 * Literal status values exposed by the TravelPlanStatus runtime namespace.
 */
export type TravelPlanStatus =
    typeof TravelPlanStatus[
        keyof typeof TravelPlanStatus
        ]
