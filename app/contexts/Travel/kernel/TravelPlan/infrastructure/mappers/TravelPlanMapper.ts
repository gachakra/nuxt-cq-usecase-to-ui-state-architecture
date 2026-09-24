import type { TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/TravelPlanTitle'
import { TravelPlanTitle as TravelPlanTitleValue } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/TravelPlanTitle'
import { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/TravelPlan'
import { TravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/TravelPlanId'
import {
  TravelPlanRenameRequestSchema,
  type TravelPlanRenameRequest,
} from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanRenameRequestSchema'
import { TravelPlanResponseSchema } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/TravelPlanResponseSchema'

/**
 * Converts between external transport data and TravelPlan domain values.
 *
 * Both directions validate at the boundary; transport shapes are never reused
 * as domain entities or presentation models.
 */
export const TravelPlanMapper = {
  /**
   * Validates an unknown response and constructs a TravelPlan domain value.
   */
  toDomain(input: unknown): TravelPlan {
    const response = TravelPlanResponseSchema.parse(input)

    return TravelPlan.new({
      destination: response.destination,
      endDate: response.end_date,
      highlights: response.highlights,
      id: TravelPlanId.parse(response.id),
      startDate: response.start_date,
      status: response.status,
      title: TravelPlanTitleValue.parse(response.title),
    })
  },

  /**
   * Maps a validated Domain title to the API request contract.
   */
  toRenameRequest(title: TravelPlanTitle): TravelPlanRenameRequest {
    return TravelPlanRenameRequestSchema.parse({
      plan_title: title,
    })
  },
} as const
