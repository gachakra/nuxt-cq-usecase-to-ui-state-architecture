import type { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * Create の Application 入力。生の title を持ち、Domain / Form / DTO ではない。
 * 出発日は必須。帰着日を決めていない場合は endDate に undefined を渡す。
 * description は任意。全 Content 保存では省略 / undefined のどちらも置換後に説明がないことを意味する。
 * HTTP の表現は Infrastructure が所有し、Input に null や PUT の required nullable を持ち込まない。
 * placeIdsToVisit は置換後の全 Place ID。Create 前は Plan ID を持たず、[] は訪問予定なしを表す。
 * 既存 Visit ID を保持する Update は TravelPlanUpdateInput を使い、Create と入力契約を分ける。
 */
export interface TravelPlanInput {

  readonly title: string

  readonly destinationRegionIds: readonly RegionId[]

  readonly startDate: string

  readonly endDate: string | undefined

  readonly description?: string | undefined

  readonly highlights: readonly string[]

  readonly placeIdsToVisit: readonly PlaceId[]
}
