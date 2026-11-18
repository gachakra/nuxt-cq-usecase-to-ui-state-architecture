import type { TravelPlanVisitInput } from '../../domain/TravelPlanVisitInput'
import type { TravelPlanWithPlaces } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanWithPlaces'
import type { TravelPlanFindResponse } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanFindResponseSchema'
import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanContent } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/TravelPlanContent'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRenameRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import type { TravelPlanResponse } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import type { TravelPlanUpdateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import type { TravelPlanCreateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanCreateRequestSchema'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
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
          plan_title:             content.title,
          destination_region_ids: [...content.destinationRegionIds],
          start_date:             content.startDate,
          end_date:               content.endDate,
          ...(Object.hasOwn(content, 'description') ? { description: content.description ?? null } : {}),
          highlights:             [...content.highlights],
          place_ids_to_visit:     [...placeIdsToVisit],
      }
    },

    /**
     * 検証済み response から TravelPlan を構成する。親 ID は外側の Plan ID から各 Visit へ補う。
     * description の own property があるときだけ生成し、null は内部の undefined に写す。
     */
    toDomain(response: TravelPlanResponse): TravelPlan {

      const id = TravelPlanId.parse(response.id)
      return TravelPlan.create({
          id,
          status:               response.status,
          title:                TravelPlanTitle.parse(response.title),
          destinationRegionIds: response.destination_region_ids,
          startDate:            response.start_date,
          endDate:              response.end_date,
          ...(Object.hasOwn(response, 'description')
          ? { description: response.description ?? undefined }
          : {}),
          highlights:           response.highlights,
          visits:               response.visits.map(visit => TravelPlanVisitMapper.toDomain(id, visit)),
      })
    },

    /**
     * Find 専用応答から Place を伴う Plan を構築する。別 Kernel の Infrastructure は利用しない。
     * 基本項目の presence と既存 Invariant を維持し、nested Place ID 一致は Domain に委ねる。
     */
    toWithPlaces(response: TravelPlanFindResponse): TravelPlanWithPlaces {

      const plan = TravelPlanMapper.toDomain(response)
      return TravelPlan.createWithPlaces({
          ...plan,
          visits: response.visits.map(visit => ({
              ...TravelPlanVisitMapper.toDomain(plan.id, visit),
              place: {
                  id:       PlaceId.parse(visit.place.id),
                  name:     visit.place.name,
                  locality: visit.place.locality,
                  regionId: visit.place.region_id,
              },
          })),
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
    toUpdateRequest(content: TravelPlanContent, visits: readonly TravelPlanVisitInput[]): TravelPlanUpdateRequest {
      return {
          plan_title:             content.title,
          destination_region_ids: [...content.destinationRegionIds],
          start_date:             content.startDate,
          end_date:               content.endDate,
          description:            content.description ?? null,
          highlights:             [...content.highlights],
          visits:                 visits.map(visit => ({ ...(visit.id === undefined ? {} : { id: visit.id }), place_id: visit.placeId })),
      }
    },
} as const
