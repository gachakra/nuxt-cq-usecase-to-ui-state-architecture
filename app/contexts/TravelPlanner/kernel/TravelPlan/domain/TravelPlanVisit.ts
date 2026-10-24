import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanId } from './ids/TravelPlanId'

/**
 * Plan が Place を訪問予定に含む関係。identity は二つの ID の組であり、VisitId は持たない。
 * TravelPlan が所有し、Place の canonical representation へ逆参照や訪問状態を追加しない。
 * この PlaceId 参照は PR #44 で合意した限定的な Kernel 間の公開契約依存。
 */
export interface TravelPlanVisit {

  readonly travelPlanId: TravelPlanId

  readonly placeId: PlaceId
}
