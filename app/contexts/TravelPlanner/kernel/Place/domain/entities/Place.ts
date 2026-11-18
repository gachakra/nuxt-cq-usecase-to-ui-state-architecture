import type { PlaceId } from '../ids/PlaceId'
import type { RegionId } from '../ids/RegionId'

/**
 * Plan から独立して共有する、訪問可能な Spot の canonical representation。
 * 訪問日・訪問予定・transport field・UI selection はこの概念に含めない。
 */
export interface Place {

  readonly id: PlaceId

  readonly name: string

  readonly locality: string

  readonly regionId: RegionId
}
