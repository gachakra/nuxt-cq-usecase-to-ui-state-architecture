import { defineEventHandler } from 'h3'

import { createTracedHttpError } from '../../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanVisitRouteId } from '../../../contexts/TravelPlanner/http/getTravelPlanVisitRouteId'
import { TravelPlanVisitHttpErrorCode } from '../../../contexts/TravelPlanner/http/TravelPlanVisitHttpErrorCode'
import { TravelPlanVisitResponseSchema } from '../../../contexts/TravelPlanner/http/schemas/TravelPlanVisitResponseSchema'
import { TravelPlanVisitStore } from '../../../contexts/TravelPlanner/persistence/TravelPlanVisitStore'

/**
 * Plan の訪問予定を取得する薄い entrypoint。未知 Plan を空一覧として返さない。
 */
export default defineEventHandler((event) => {
  const planId = getTravelPlanVisitRouteId(event)
  const visits = TravelPlanVisitStore.listVisits(planId)
  if (visits === undefined) {
    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code:          TravelPlanVisitHttpErrorCode.PlanNotFound,
        error:         new Error(`Travel plan ${JSON.stringify(planId)} was not found.`),
        publicMessage: 'The requested travel plan was not found.',
        statusCode:    404,
        statusMessage: 'Travel plan not found',
    })
  }
  return TravelPlanVisitResponseSchema
      .array()
      .parse(visits)
})
