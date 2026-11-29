import type { StoredRegionId } from './StoredRegionId'

/**
 * Prototype Server の保存・Response 表現。Client Domain とは独立した snake_case shape。
 * 帰着日未定は end_date の null として保存する。
 * description は未提供なら own property を持たず、explicit no value は null として保存する。
 */
export interface StoredTravelPlan {

  readonly id: string
  readonly title: string
  readonly destination_region_ids: StoredRegionId[]
  readonly start_date: string
  readonly end_date: string | null
  readonly description?: string | null
  readonly highlights: string[]
  readonly visits: { readonly id: string, readonly place_id: string }[]
}
