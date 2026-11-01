import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanVisitId } from './ids/TravelPlanVisitId'
import type { TravelPlanId } from './ids/TravelPlanId'

/**
 * Plan が所有する一つの訪問予定。Server 発行の安定した ID は削除後も再利用しない。
 * TravelPlan が所有し、Place の canonical representation へ逆参照や訪問状態を追加しない。
 * この PlaceId 参照は PR #44 で合意した限定的な Kernel 間の公開契約依存。
 */
export interface TravelPlanVisit {

  readonly id: TravelPlanVisitId

  readonly travelPlanId: TravelPlanId

  readonly placeId: PlaceId
}
