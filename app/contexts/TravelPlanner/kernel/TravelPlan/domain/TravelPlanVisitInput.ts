import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanVisitId } from './ids/TravelPlanVisitId'

/**
 * Plan 全体置換の訪問予定候補。既存 Visit は id + placeId、新規 Visit は placeId のみを渡す。
 * id のない同じ Place を既存 Visit と照合しない。ID の発行・所属検証は Server が所有する。
 */
export interface TravelPlanVisitInput {

  readonly id?: TravelPlanVisitId

  readonly placeId: PlaceId
}
