import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisitInput } from '../TravelPlanVisitInput'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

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
   * Content と訪問予定を一保存単位で作成する。Server が ID を発行する。帰着日未定でも保存できる。
   * Place ID は全値を渡し、Plan ID は入力に含めない。
   */
  create(content: TravelPlanContent, placeIdsToVisit: readonly PlaceId[]): Promise<TravelPlan>

  /**
   * 登録済み Visit の Place を必須で取得する。欠落した関連を空一覧へ変換しない。
   */
  find(id: TravelPlanId): Promise<TravelPlanWithPlaces>

  rename(id: TravelPlanId, title: TravelPlanTitle): Promise<TravelPlan>

  /**
   * 既存 Plan の全 Content と訪問予定を一保存単位で置換する。
   * visits は置換後の全値であり、既存 id は保持、新規は id なし、[] は全関係の削除を意味する。description の省略 / undefined はいずれも説明を消去する。
   * 一部項目だけを変更する操作ではなく、渡した Content を置換後の全値として扱う。ID は保持し、endDate の undefined は帰着日の消去を意味する。
   * 未知 ID は失敗し、Create / upsert は行わない。version 条件のない全体置換なので競合防止は保証しない。
   */
  update(
      id: TravelPlanId,
      content: TravelPlanContent,
      visits: readonly TravelPlanVisitInput[],
  ): Promise<TravelPlan>
}
