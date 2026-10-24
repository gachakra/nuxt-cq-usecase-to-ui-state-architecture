import { PlaceStore } from './PlaceStore'
import { TravelPlanStore } from './TravelPlanStore'

const visits = new Map<string, Set<string>>()

/**
 * 同期保存の結果。HTTP status / Error object は HTTP boundary が所有する。
 */
export const TravelPlanVisitAddResult = {
  Added: 'added',
  PlanNotFound: 'plan-not-found',
  PlaceNotFound: 'place-not-found',
  Duplicate: 'duplicate',
} as const

export type TravelPlanVisitAddResult = typeof TravelPlanVisitAddResult[keyof typeof TravelPlanVisitAddResult]

/**
 * 削除後に関係が存在しないことを成功とする。未知の本体は関係の未登録と区別する。
 */
export const TravelPlanVisitRemoveResult = {
  Removed: 'removed',
  PlanNotFound: 'plan-not-found',
  PlaceNotFound: 'place-not-found',
} as const

export type TravelPlanVisitRemoveResult = typeof TravelPlanVisitRemoveResult[keyof typeof TravelPlanVisitRemoveResult]

/**
 * Plan と Place の一意な組だけを保存する process-local prototype persistence。
 * 両本体の Store へ back-reference を書かず、Content PUT / Rename と独立して保持する。
 * DB / 複数 process の transaction 保証ではない。再起動時に訪問予定は失われる。
 */
export const TravelPlanVisitStore = {
  /**
   * 既存 Plan の空一覧は []、未知 Plan は undefined。返却配列から保存値を変更できない。
   */
  list(planId: string): string[] | undefined {

    if (TravelPlanStore.findById(planId) === undefined) {
      return undefined
    }
    return [...(visits.get(planId) ?? [])]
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

    const placeIds = visits.get(planId)
    if (placeIds?.has(placeId)) {
      return TravelPlanVisitAddResult.Duplicate
    }

    if (placeIds === undefined) {
      visits.set(planId, new Set([placeId]))
    }
    else {
      placeIds.add(placeId)
    }
    return TravelPlanVisitAddResult.Added
  },

  /**
   * 存在確認から関係の削除までを同期的に行う。既に削除済みの関係も成功する。
   * 他 Plan の関係・Plan Content・Place 本体には書き込まない。
   */
  remove(planId: string, placeId: string): TravelPlanVisitRemoveResult {

    if (TravelPlanStore.findById(planId) === undefined) {
      return TravelPlanVisitRemoveResult.PlanNotFound
    }
    if (PlaceStore.findById(placeId) === undefined) {
      return TravelPlanVisitRemoveResult.PlaceNotFound
    }

    const placeIds = visits.get(planId)
    placeIds?.delete(placeId)
    if (placeIds?.size === 0) {
      visits.delete(planId)
    }
    return TravelPlanVisitRemoveResult.Removed
  },
} as const
