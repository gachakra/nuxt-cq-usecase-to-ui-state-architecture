import type { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanVisitWithPlace } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisitWithPlace'

/**
 * 各登録済み Visit の Place 情報が揃った Plan の snapshot。
 * TravelPlan と構造的に互換だが、List / 作成 / 更新の結果へ Place 取得を強制しない。
 * 構築と nested copy は TravelPlan.createWithPlaces が所有する。
 */
export type TravelPlanWithPlaces = Omit<TravelPlan, 'visits'> & {
    readonly visits: readonly TravelPlanVisitWithPlace[]
}
