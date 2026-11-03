import type { TravelPlanId } from '../../TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisitId } from '../../TravelPlan/domain/ids/TravelPlanVisitId'
import type { Money } from '../../../shared/domain/Money'

/**
 * 新規見積の保存値。関連 snapshot の PlaceId と新規 ID は Server が確定する。
 * UseCase / Repository が共有する許可入力であり HTTP DTO ではない。
 */
export interface CostEstimateInput {

  readonly planId: TravelPlanId

  readonly name: string

  readonly amount: Money

  readonly visitId?: TravelPlanVisitId
}
