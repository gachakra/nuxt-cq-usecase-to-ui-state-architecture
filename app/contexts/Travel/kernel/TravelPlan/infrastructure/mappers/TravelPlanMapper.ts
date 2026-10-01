import { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/value-objects/TravelPlanTitle'
import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import type { TravelPlanRenameRequest } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import type { TravelPlanResponse } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'

/**
 * 検証済み transport DTO と TravelPlan Domain value の相互 mapping を所有する。
 *
 * Zod parse は HttpApiClient が通信 boundary で実行する。Domain 再構成時の
 * Value Object invariant は Domain 側の parse に委ねる。
 */
export const TravelPlanMapper = {

  /**
   * 検証済み response から TravelPlan を構成する。
   */
  toDomain(response: TravelPlanResponse): TravelPlan {
    return TravelPlan.new({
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
} as const
