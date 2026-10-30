import { v7 } from 'uuid'
import type { StoredTravelPlan } from './StoredTravelPlan'
import { PlaceStore } from './PlaceStore'
import { TravelPlanStore } from './TravelPlanStore'

/**
 * 同期保存の結果。HTTP status / Error object は HTTP boundary が所有する。
 */
export const TravelPlanVisitAddResult = {
    Added:         'added',
    PlanNotFound:  'plan-not-found',
    PlaceNotFound: 'place-not-found',
    Duplicate:     'duplicate',
} as const

export type TravelPlanVisitAddResult = typeof TravelPlanVisitAddResult[keyof typeof TravelPlanVisitAddResult]

/**
 * 削除後に関係が存在しないことを成功とする。未知 Plan は関係の未登録と区別する。
 */
export const TravelPlanVisitRemoveResult = {
    Removed:       'removed',
    PlanNotFound:  'plan-not-found',
} as const

export type TravelPlanVisitRemoveResult = typeof TravelPlanVisitRemoveResult[keyof typeof TravelPlanVisitRemoveResult]

/**
 * TravelPlanStore の同じ保存レコードへ個別 Visit 操作を提供する facade。
 * 独立した Relation Map は持たず、全体 PUT と個別 POST / DELETE の読取・書込先を統一する。
 * Plan Content / Place 本体は変更しない。process restart で保存値は失われる。
 */
export const TravelPlanVisitStore = {
    /**
     * 既存 Plan の空一覧は []、未知 Plan は undefined。返却配列から保存値を変更できない。
     */
    list(planId: string): string[] | undefined {

      const plan = TravelPlanStore.findById(planId)
      if (plan === undefined) {
        return undefined
      }
      return plan.visits.map(visit => visit.place_id)
    },

    /**
     * 安定した ID を含む保存 Visit を取得する。従来の Place 射影 list とは区別する。
     */
    listVisits(planId: string): StoredTravelPlan['visits'] | undefined {
      return TravelPlanStore.findById(planId)?.visits
    },

    /**
     * ingress で検証済み ID を受け、存在確認・重複確認・一箇所の保存を同期的に完結する。
     * await を挟まないため同一 process の並行 request が途中の状態へ割り込まない。
     * 全ての失敗は visits / Plan / Place を変更しない。
     */
    add(planId: string, placeId: string): TravelPlanVisitAddResult {
      if (TravelPlanStore.findById(planId) === undefined) {
        return TravelPlanVisitAddResult.PlanNotFound
      }
      if (PlaceStore.findById(placeId) === undefined) {
        return TravelPlanVisitAddResult.PlaceNotFound
      }

      const placeIds = TravelPlanVisitStore.list(planId)!
      if (placeIds.includes(placeId)) {
        return TravelPlanVisitAddResult.Duplicate
      }

      TravelPlanStore.replaceVisits(planId, [...TravelPlanVisitStore.listVisits(planId)!, { id: v7(), place_id: placeId }])
      return TravelPlanVisitAddResult.Added
    },

    /**
     * 存在確認から関係の削除までを同期的に行う。既に削除済みの関係も成功する。
     * 他 Plan の関係・Plan Content・Place 本体には書き込まない。
     */
    remove(planId: string, visitId: string): TravelPlanVisitRemoveResult {

      const visits = TravelPlanVisitStore.listVisits(planId)
      if (visits === undefined) {
        return TravelPlanVisitRemoveResult.PlanNotFound
      }
      // 削除済み ID への再試行は成功する。同じ Place に再追加された別 Visit は変更しない。
      TravelPlanStore.replaceVisits(planId, visits.filter(visit => visit.id !== visitId))
      return TravelPlanVisitRemoveResult.Removed
    },
} as const
