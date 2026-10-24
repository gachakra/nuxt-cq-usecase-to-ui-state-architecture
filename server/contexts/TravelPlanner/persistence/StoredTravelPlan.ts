import type { StoredTravelPlanStatus } from './StoredTravelPlanStatus'

/**
 * Prototype Server の保存・Response 表現。Client Domain とは独立した snake_case shape。
 * description は未提供なら own property を持たず、explicit no value は null として保存する。
 */
export interface StoredTravelPlan {

  readonly description?: string | null

  readonly destination: string
  readonly end_date: string
  readonly highlights: string[]
  readonly id: string
  readonly start_date: string
  readonly status: StoredTravelPlanStatus
  readonly title: string
  readonly visits: { readonly place_id: string }[]
}
