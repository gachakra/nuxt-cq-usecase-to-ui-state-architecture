/**
 * Server-side status values persisted by the in-memory prototype store.
 */
export const StoredTravelPlanStatus = {
    Draft: 'draft',
    Ready: 'ready',
} as const

/**
 * Literal values exposed by the StoredTravelPlanStatus runtime namespace.
 */
export type StoredTravelPlanStatus =
    typeof StoredTravelPlanStatus[
        keyof typeof StoredTravelPlanStatus
        ]
