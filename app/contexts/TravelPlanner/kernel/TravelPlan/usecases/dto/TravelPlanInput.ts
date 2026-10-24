import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'

/**
 * Create / Plan 全体保存で共有する Application 入力。生の title を持ち、Domain / Form / DTO ではない。
 * description は任意。全 Content 保存では省略 / undefined のどちらも置換後に説明がないことを意味する。
 * HTTP の表現は Infrastructure が所有し、Input に null や PUT の required nullable を持ち込まない。
 * placeIdsToVisit は置換後の全 Place ID。Create 前は Plan ID を持たず、[] は訪問予定なしを表す。
 * 共通の型を使っても UseCase / Error / Execution / Page の lifetime は別々に所有する。
 */
export interface TravelPlanInput {

  readonly description?: string | undefined

  readonly destination: string

  readonly endDate: string

  readonly highlights: readonly string[]

  readonly placeIdsToVisit: readonly PlaceId[]

  readonly startDate: string

  readonly title: string
}
