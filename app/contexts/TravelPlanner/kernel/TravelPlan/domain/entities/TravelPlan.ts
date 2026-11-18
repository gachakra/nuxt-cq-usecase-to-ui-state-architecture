import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import { RegionId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/RegionId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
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
     * 行き先 Region と、全 Visit の親 ID 一致・Spot ID・重複禁止を検証する。
     * 行き先 / highlights / visits / 各 Visit object を defensive copy し、description の presence は保持する。
     * Server Create や全 Content の runtime validation を意味しない。
     */
    create(plan: TravelPlan): TravelPlan {

      TravelPlan.assertValidDestinationRegions(plan.destinationRegionIds)

      if (plan.visits
          .some(visit => visit.travelPlanId !== plan.id)) {

        throw new TravelPlanInvariantError(
            TravelPlanInvariantErrorCode.VisitParentMismatch)
      }

      TravelPlan.assertValidVisitPlaces(
          plan.visits
              .map(visit => visit.placeId))

      if (new Set(plan.visits.map(visit => visit.id)).size !== plan.visits.length) {
        throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.DuplicateVisitId)
      }


      return {
          ...plan,
          destinationRegionIds: [...plan.destinationRegionIds],
          highlights:           [...plan.highlights],
          visits:               plan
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
     * 行き先の順序を保ちつつ、既知の Region を一つ以上求める。Spot の所在地はこの検証の条件にしない。
     */
    assertValidDestinationRegions(regionIds: readonly RegionId[]): void {

      if (
          !Array.isArray(regionIds)
          || regionIds.length < 1
          || regionIds.length > RegionId.all.length
          || !Array.from(regionIds).every(RegionId.isValid)
          || new Set(regionIds).size !== regionIds.length
      ) {
        throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidDestinationRegions)
      }
    },

    /**
     * Visit は Spot の ID を使い、同一 Plan で同じ Spot を重複させない。
     * 保存済みかどうかは Server が確認する。複数回訪問・日時導入時に重複の規則を再評価する。
     */
    assertValidVisitPlaces(placeIds: readonly PlaceId[]): void {

      if (!Array.from(placeIds).every(PlaceId.isValid)) {
        throw new TravelPlanInvariantError(TravelPlanInvariantErrorCode.InvalidVisitPlace)
      }

      if (new Set(placeIds).size !== placeIds.length) {

        throw new TravelPlanInvariantError(
            TravelPlanInvariantErrorCode.DuplicateVisit)
      }
    },
} as const
