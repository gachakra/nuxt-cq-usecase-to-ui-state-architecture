import { createTravelPlanTitle, type TravelPlanTitle } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import type { TravelPlan } from '~/contexts/Travel/kernel/TravelPlan/domain/entities/travel-plan'
import { createTravelPlanId } from '~/contexts/Travel/kernel/TravelPlan/domain/ids/travel-plan-id'
import {
  RenameTravelPlanRequestSchema,
  TravelPlanResponseSchema,
  type RenameTravelPlanRequest,
} from '~/contexts/Travel/kernel/TravelPlan/infrastructure/schemas/travel-plan-transport'

export const TravelPlanMapper = {
  toDomain(input: unknown): TravelPlan {
    const response = TravelPlanResponseSchema.parse(input)

    return {
      destination: response.destination,
      endDate: response.end_date,
      highlights: response.highlights,
      id: createTravelPlanId(response.id),
      startDate: response.start_date,
      status: response.status,
      title: createTravelPlanTitle(response.title),
    }
  },

  toRenameRequest(title: TravelPlanTitle): RenameTravelPlanRequest {
    return RenameTravelPlanRequestSchema.parse({
      plan_title: title,
    })
  },
}

