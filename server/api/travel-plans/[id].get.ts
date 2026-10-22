import { defineEventHandler } from 'h3'

import { TravelPlanStore } from '../../contexts/TravelPlanner/persistence/TravelPlanStore'
import { TravelPlanHttpErrorCode } from '../../contexts/TravelPlanner/http/TravelPlanHttpErrorCode'
import { createTracedHttpError } from '../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanRouteId } from '../../contexts/TravelPlanner/http/getTravelPlanRouteId'
import { TravelPlanResponseSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanResponseSchema'

export default defineEventHandler((event) => {
  const id = getTravelPlanRouteId(event)
  const plan = TravelPlanStore.findById(id)

  if (plan === undefined) {
    throw createTracedHttpError(event, {
      code: TravelPlanHttpErrorCode.NotFound,
      error: new Error(`Travel plan ${JSON.stringify(id)} was not found.`),
      publicMessage: 'The requested travel plan was not found.',
      statusCode: 404,
      statusMessage: 'Travel plan not found',
    })
  }

  return TravelPlanResponseSchema.parse(plan)
})
