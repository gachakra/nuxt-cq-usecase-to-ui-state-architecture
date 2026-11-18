import type { StoredRegionId } from './StoredRegionId'

/**
 * Prototype Server が所有する登録済みの場所。Client Domain / Brand は import しない。
 */
export interface StoredPlace {

  readonly id: string

  readonly name: string

  readonly locality: string

  readonly region_id: StoredRegionId
}
