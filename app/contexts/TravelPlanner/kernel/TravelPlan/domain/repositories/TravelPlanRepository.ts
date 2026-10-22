import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanContentReplacement } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/repositories/TravelPlanContentReplacement'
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
  create(content: TravelPlanContent): Promise<TravelPlan>

  findById(id: TravelPlanId): Promise<TravelPlan>

  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>

  /**
   * 既存 Plan の全 Content を置換する。description は値なしも明示する。ID / status は保持する。
   * 未知 ID は失敗し、Create / upsert は行わない。version 条件のない全体置換なので競合防止は保証しない。
   */
  update(id: TravelPlanId, content: TravelPlanContentReplacement): Promise<TravelPlan>
}
