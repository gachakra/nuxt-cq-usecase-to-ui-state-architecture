import { TravelPlanTitle } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlan } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlan'
import type { TravelPlanBasicInformation } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/entities/TravelPlanBasicInformation'
import { TravelPlanId } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRenameRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import type { TravelPlanResponse } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'
import type { TravelPlanUpdateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanUpdateRequestSchema'
import type { TravelPlanCreateRequest } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/schemas/TravelPlanCreateRequestSchema'

/**
 * 検証済み transport DTO と TravelPlan Domain value の相互 mapping を所有する。
 *
 * Zod parse は HttpApiClient が通信 boundary で実行する。Domain 再構成時の
 * Value Object invariant は Domain 側の parse に委ねる。
 */
export const TravelPlanMapper = {

  /**
   * ID / status を持たない作成候補を transport へ写す。absence は保持し、値なしは null にする。
   */
  toCreateRequest(information: TravelPlanBasicInformation): TravelPlanCreateRequest {
    return {
      ...(Object.hasOwn(information, 'description') ? { description: information.description ?? null } : {}),
      destination: information.destination,
      end_date: information.endDate,
      highlights: [...information.highlights],
      plan_title: information.title,
      start_date: information.startDate,
    }
  },

  /**
   * 検証済み response から TravelPlan を構成する。
   * description の own property があるときだけ生成し、null は内部の undefined に写す。
   */
  toDomain(response: TravelPlanResponse): TravelPlan {
    return TravelPlan.new({
      ...(Object.hasOwn(response, 'description')
        ? { description: response.description ?? undefined }
        : {}),
      destination: response.destination,
      endDate: response.end_date,
      highlights: response.highlights,
      id: TravelPlanId.parse(response.id),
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
   * 更新対象の presence を保持した request 候補を作る。
   * present + undefined を null に写し、JSON serialization で対象項目が消えるのを防ぐ。
   */
  toUpdateRequest(information: TravelPlanBasicInformation): TravelPlanUpdateRequest {
    return {
      ...(Object.hasOwn(information, 'description')
        ? { description: information.description ?? null }
        : {}),
      destination: information.destination,
      end_date: information.endDate,
      highlights: [...information.highlights],
      plan_title: information.title,
      start_date: information.startDate,
    }
  },
} as const
