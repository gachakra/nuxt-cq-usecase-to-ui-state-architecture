import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRenameRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import type { TravelPlanResponse } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import type { TravelPlanUpdateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import type { TravelPlanCreateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanCreateRequestSchema'
import type { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import { TravelPlanVisitMapper } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/mappers/TravelPlanVisitMapper'

/**
 * 検証済み transport DTO と TravelPlan Domain value の相互 mapping を所有する。
 *
 * Zod parse は HttpApiClient が通信 boundary で実行する。Domain 再構成時の
 * Value Object invariant は Domain 側の parse に委ねる。
 */
export const TravelPlanMapper = {

  /**
   * 基本情報と Place ID から、ID / status を持たない作成候補を transport へ写す。absence は保持し、値なしは null にする。
   */
  toCreateRequest(content: TravelPlanContent, placeIdsToVisit: readonly PlaceId[]): TravelPlanCreateRequest {
    return {
      ...(Object.hasOwn(content, 'description') ? { description: content.description ?? null } : {}),
      destination: content.destination,
      end_date: content.endDate,
      highlights: [...content.highlights],
      place_ids_to_visit: [...placeIdsToVisit],
      plan_title: content.title,
      start_date: content.startDate,
    }
  },

  /**
   * 検証済み response から TravelPlan を構成する。親 ID は外側の Plan ID から各 Visit へ補う。
   * description の own property があるときだけ生成し、null は内部の undefined に写す。
   */
  toDomain(response: TravelPlanResponse): TravelPlan {
    const id = TravelPlanId.parse(response.id)
    return TravelPlan.create({
      ...(Object.hasOwn(response, 'description')
        ? { description: response.description ?? undefined }
        : {}),
      destination: response.destination,
      endDate: response.end_date,
      highlights: response.highlights,
      id,
      visits: response.visits.map(visit => TravelPlanVisitMapper.toDomain(id, visit)),
      startDate: response.start_date,
      status: response.status,
      title: TravelPlanTitle.parse(response.title),
    })
  },

  /**
   * Domain title を request DTO 候補へ写す。実際の送信前に Client が parse する。
   */
  toRenameRequest(title: TravelPlanTitle): TravelPlanRenameRequest {
    return {
      plan_title: title,
    }
  },

  /**
   * 既存 Plan の全 Content / Visit 置換 request を作る。description の省略 / undefined は説明なしを意味する。
   * 必ず description を出力し、値なしは null に写す。JSON serialization で消去対象が落ちるのを防ぐ。
   */
  toUpdateRequest(content: TravelPlanContent, placeIdsToVisit: readonly PlaceId[]): TravelPlanUpdateRequest {
    return {
      description: content.description ?? null,
      destination: content.destination,
      end_date: content.endDate,
      highlights: [...content.highlights],
      place_ids_to_visit: [...placeIdsToVisit],
      plan_title: content.title,
      start_date: content.startDate,
    }
  },
} as const
