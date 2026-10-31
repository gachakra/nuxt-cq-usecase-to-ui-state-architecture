import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'

/**
 * TravelPlanner Context で共有する、成立済み旅行プランの canonical representation。
 * 6基本項目の Content、必須の identity / status、Visit を持つ。HTTP DTO / Form とは別の意味を所有する。
 */
export type TravelPlan = TravelPlanContent & {
    readonly id:     TravelPlanId
    readonly status: TravelPlanStatus
    readonly visits: readonly TravelPlanVisit[]
}

/**
 * TravelPlan の値構築を所有する。UUID 発行や Repository I/O は行わない。
 */
export const TravelPlan = {

    /**
     * Boundary で検証済みの値から新しい Domain object を構築する。
     * 全 Visit の親 ID 一致と現在の identity による重複禁止を検証する。
     * highlights / visits / 各 Visit object を defensive copy し、description の presence は保持する。
     * Server Create や全 Content の runtime validation を意味しない。
     */
    create(plan: TravelPlan): TravelPlan {

      if (plan
          .visits
          .some(visit => visit.travelPlanId !== plan.id)) {

        throw new TravelPlanInvariantError(
            TravelPlanInvariantErrorCode.VisitParentMismatch)
      }

      TravelPlan.assertUniquePlaces(
          plan
              .visits
              .map(visit => visit.placeId))

      if (new Set(plan.visits.map(visit => visit.id)).size !== plan.visits.length) {
        throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.DuplicateVisitId)
      }


      return {
          ...plan,
          highlights: [...plan.highlights],
          visits:     plan
              .visits
              .map(visit => ({ ...visit })),
      }
    },

    /**
     * Place を伴う値を構築する。既存の親 ID / 重複規則に加えて参照先 ID の一致を検査する。
     * Place の補完や I/O は行わず、各 nested Place も独立して copy する。
     */
    createWithPlaces(plans: TravelPlanWithPlaces): TravelPlanWithPlaces {

      const plan = TravelPlan.create(plans)
      if (plans.visits.some(visit => visit.placeId !== visit.place.id)) {
        throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.VisitPlaceMismatch)
      }

      return {
          ...plan,
          visits: plans.visits.map(visit => ({ ...visit, place: { ...visit.place } })),
      }
    },

    /**
     * Visit ID とは別の現行制約として、同一 Plan 内の Place の重複を禁止する。
     * Create 前の入力にも適用できる。将来の複数回訪問・日時導入時に再評価する。
     */
    assertUniquePlaces(placeIds: readonly PlaceId[]): void {

      if (new Set(placeIds).size !== placeIds.length) {

        throw new TravelPlanInvariantError(
            TravelPlanInvariantErrorCode.DuplicateVisit)
      }
    },
} as const
