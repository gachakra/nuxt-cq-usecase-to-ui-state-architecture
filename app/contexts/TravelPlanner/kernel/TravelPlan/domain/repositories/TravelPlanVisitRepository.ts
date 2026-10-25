import type { TravelPlanVisit } from '../TravelPlanVisit'
import type { TravelPlanId } from '../ids/TravelPlanId'

/**
 * 同じ TravelPlan の Visit を個別に操作・射影取得する port。別の Domain 保存値を意味しない。
 * Detail の Add / Remove が利用し、全体置換は TravelPlanRepository.update が所有する。
 * 既存 Plan の空一覧は []、未知 Plan / Place と重複追加は失敗にする。
 * 存在確認・重複防止は Server が保証し、Client 側の事前確認に依存しない。
 * remove は関係だけを削除し、既存 Plan / Place の未登録関係に対しても成功する。
 */
export interface TravelPlanVisitRepository {

  list(planId: TravelPlanId): Promise<readonly TravelPlanVisit[]>

  add(planId: TravelPlanId, placeId: TravelPlanVisit['placeId']): Promise<TravelPlanVisit>

  remove(planId: TravelPlanId, placeId: TravelPlanVisit['placeId']): Promise<void>
}
