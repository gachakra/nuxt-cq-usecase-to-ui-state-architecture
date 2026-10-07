import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanBasicInformation } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlanBasicInformation'
import type { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * UseCase と Infrastructure の間にある Domain vocabulary の保存・取得契約。
 * Transport DTO / Schema / HTTP Error は implementation 側で閉じ込める。
 */
export interface TravelPlanRepository {

  findById(id: TravelPlanId): Promise<TravelPlan>

  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>

  /**
   * 基本情報を保存する。description の property presence を更新対象として保持する。
   */
  update(id: TravelPlanId, information: TravelPlanBasicInformation): Promise<TravelPlan>
}
