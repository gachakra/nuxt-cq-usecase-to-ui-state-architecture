import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanBasicInformation } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanBasicInformation'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'

/**
 * UseCase と Infrastructure の間にある Domain vocabulary の保存・取得契約。
 * Transport DTO / Schema / HTTP Error は implementation 側で閉じ込める。
 */
export interface TravelPlanRepository {

  /**
   * 日程順（同日は ID 順）で全プランを取得する。取得した値は transport shape を公開しない。
   */
  list(): Promise<readonly TravelPlan[]>

  /**
   * ID / 初期 status を Server が決める新規作成。入力には identity を含めない。
   */
  create(information: TravelPlanBasicInformation): Promise<TravelPlan>

  findById(id: TravelPlanId): Promise<TravelPlan>

  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>

  /**
   * 基本情報を保存する。description の property presence を更新対象として保持する。
   */
  update(id: TravelPlanId, information: TravelPlanBasicInformation): Promise<TravelPlan>
}
