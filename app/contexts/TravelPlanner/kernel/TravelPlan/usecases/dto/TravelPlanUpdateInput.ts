import type { TravelPlanInput } from './TravelPlanInput'
import type { TravelPlanVisitInput } from '../../domain/TravelPlanVisitInput'

/**
 * 既存 Visit の identity を明示して引き継ぐ全体更新入力。基本情報と全 Visit を一回で保存する。
 * endDate が undefined なら保存済みの帰着日を消去する。
 * visits の [] は全削除、id なしは新規作成。Create の Place 選択入力とは異なる Application contract。
 */
export type TravelPlanUpdateInput = Omit<TravelPlanInput, 'placeIdsToVisit'> & {
  readonly visits: readonly TravelPlanVisitInput[]
}
