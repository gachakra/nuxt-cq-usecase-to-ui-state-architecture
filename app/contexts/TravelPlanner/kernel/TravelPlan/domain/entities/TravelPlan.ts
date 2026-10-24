import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import type { TravelPlanStatus } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/enums/TravelPlanStatus'
import type { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanVisit } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanVisit'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'

/**
 * この Domain が所有する不変条件の識別子。親不一致と現在の Visit identity による重複を区別する。
 */
export const TravelPlanInvariantCode = {
  VisitParentMismatch: 'TRAVEL_PLAN_VISIT_PARENT_MISMATCH',
  DuplicateVisit: 'DUPLICATE_TRAVEL_PLAN_VISIT',
} as const

/**
 * TravelPlanner Context で共有する、成立済み旅行プランの canonical representation。
 * 6基本項目の Content、必須の identity / status、Visit を持つ。HTTP DTO / Form とは別の意味を所有する。
 */
export type TravelPlan = TravelPlanContent & {
  readonly id: TravelPlanId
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

      throw new DomainInvariantError(
          TravelPlanInvariantCode.VisitParentMismatch,
          'A visit must belong to its parent plan.')
    }

    TravelPlan.assertUniquePlaces(
        plan
            .visits
            .map(visit => visit.placeId))

    return {
      ...plan,
      highlights: [...plan.highlights],
      visits: plan
          .visits
          .map(visit => ({ ...visit })),
    }
  },

  /**
   * 現在の (travelPlanId, placeId) identity に限り、同一 Place の重複を禁止する。
   * Create 前の入力にも適用できる。将来 VisitId / 日時を導入した場合は再評価する。
   */
  assertUniquePlaces(placeIds: readonly PlaceId[]): void {

    if (new Set(placeIds).size !== placeIds.length) {

      throw new DomainInvariantError(
          TravelPlanInvariantCode.DuplicateVisit,
          'A place must occur only once in the current visit model.')
    }
  },
} as const
