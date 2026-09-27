/**
 * UI-oriented read model rendered by the TravelPlan card.
 *
 * It intentionally contains display-ready strings rather than transport or
 * Domain representations.
 */
export interface TravelPlanOverview {

  readonly dateRange: string

  readonly destination: string

  readonly durationLabel: string

  readonly highlights: readonly string[]

  readonly id: string

  readonly statusLabel: string

  readonly title: string
}
