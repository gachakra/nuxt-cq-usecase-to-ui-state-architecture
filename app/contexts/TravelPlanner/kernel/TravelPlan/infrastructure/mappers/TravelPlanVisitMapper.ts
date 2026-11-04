import { TravelPlanVisitId } from '../../domain/ids/TravelPlanVisitId'
import { PlaceId } from '~/contexts/TravelPlanner/kernel/Place/domain/ids/PlaceId'
import type { TravelPlanVisit } from '../../domain/TravelPlanVisit'
import type { TravelPlanId } from '../../domain/ids/TravelPlanId'
import type { TravelPlanVisitResponse } from '../schemas/TravelPlanVisitResponseSchema'

/**
 * 検証済み DTO と呼出し context から関係を構成する。ID 形式の複製や cast は行わない。
 */
export const TravelPlanVisitMapper = {
    toDomain(planId: TravelPlanId, response: TravelPlanVisitResponse): TravelPlanVisit {
      return { id: TravelPlanVisitId.parse(response.id), travelPlanId: planId, placeId: PlaceId.parse(response.place_id) }
    },
} as const
