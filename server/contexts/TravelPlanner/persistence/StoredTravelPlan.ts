import type { StoredRegionId } from './StoredRegionId'
import type { StoredTravelPlanStatus } from './StoredTravelPlanStatus'

/**
 * Prototype Server の保存・Response 表現。Client Domain とは独立した snake_case shape。
 * description は未提供なら own property を持たず、explicit no value は null として保存する。
 */
export interface StoredTravelPlan {

  readonly id: string
  readonly status: StoredTravelPlanStatus
  readonly title: string
  readonly destination_region_ids: StoredRegionId[]
  readonly start_date: string
  readonly end_date: string
  readonly description?: string | null
  readonly highlights: string[]
  readonly visits: { readonly id: string, readonly place_id: string }[]
}
