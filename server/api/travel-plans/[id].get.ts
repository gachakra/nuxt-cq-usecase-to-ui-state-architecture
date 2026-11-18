import { defineEventHandler } from 'h3'

import { TravelPlanStore } from '../../contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanHttpErrorCode } from '../../contexts/TravelPlanner/http/TravelPlanHttpErrorCode'
import { createTracedHttpError } from '../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanRouteId } from '../../contexts/TravelPlanner/http/getTravelPlanRouteId'
import { TravelPlanFindResponseSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanFindResponseSchema'
import { PlaceStore } from '../../contexts/TravelPlanner/persistence/PlaceStore'

export default defineEventHandler((event) => {
  const id = getTravelPlanRouteId(event)
  const plan = TravelPlanStore.findById(id)

  if (plan === undefined) {
    throw createTracedHttpError(event, {
        code:          TravelPlanHttpErrorCode.NotFound,
        error:         new Error(`Travel plan ${JSON.stringify(id)} was not found.`),
        publicMessage: 'The requested travel plan was not found.',
        statusCode:    404,
        statusMessage: 'Travel plan not found',
    })
  }

  // 保存済み関係の欠落は「Plan が存在しない404」と区別する Server 側の整合性 failure。
  // 成功配列から filter せず、安全な code / trace だけを返して内部の ID は log cause に残す。
  const visits = plan.visits.map((visit) => {
    const place = PlaceStore.findById(visit.place_id)
    if (place === undefined) {
      throw createTracedHttpError(event, {
          code:          TravelPlanHttpErrorCode.VisitPlaceMissing,
          error:         new Error(`Travel plan ${JSON.stringify(id)} references missing place ${JSON.stringify(visit.place_id)}.`),
          publicMessage: 'The travel plan details could not be loaded.',
          statusCode:    500,
          statusMessage: 'Travel plan details unavailable',
      })
    }
    return { ...visit, place }
  })

  return TravelPlanFindResponseSchema.parse({ ...plan, visits })
})
