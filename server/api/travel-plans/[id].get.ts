import { defineEventHandler } from 'h3'

import { TravelPlanStore } from '../../utils/TravelPlanStore'
import { TravelPlanHttpErrorCode } from '../../utils/TravelPlanHttpErrorCode'
import { createTracedHttpError } from '../../utils/createTracedHttpError'
import { getTravelPlanRouteId } from '../../utils/getTravelPlanRouteId'
import { TravelPlanServerResponseSchema } from '../../schemas/TravelPlanServerResponseSchema'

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

  return TravelPlanServerResponseSchema.parse(plan)
})
