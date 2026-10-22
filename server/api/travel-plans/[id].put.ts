import { z } from 'zod'
import { defineEventHandler, readBody } from 'h3'

import { TravelPlanUpdateRequestSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanUpdateRequestSchema'
import { TravelPlanHttpErrorCode } from '../../contexts/TravelPlanner/http/TravelPlanHttpErrorCode'
import { TravelPlanStore } from '../../contexts/TravelPlanner/persistence/TravelPlanStore'
import { createTracedHttpError } from '../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanRouteId } from '../../contexts/TravelPlanner/http/getTravelPlanRouteId'
import { TravelPlanResponseSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanResponseSchema'

export default defineEventHandler(async (event) => {
  try {
    const id = getTravelPlanRouteId(event)
    const request = TravelPlanUpdateRequestSchema.parse(await readBody(event))
    const plan = TravelPlanStore.replaceContent(id, request)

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
  }
  catch (error) {
    if (error instanceof z.ZodError) {
      throw createTracedHttpError(event, {
        code: TravelPlanHttpErrorCode.InvalidUpdateRequest,
        error,
        publicMessage: 'The request body is invalid.',
        statusCode: 422,
        statusMessage: 'Invalid request',
      })
    }

    throw error
  }
})
