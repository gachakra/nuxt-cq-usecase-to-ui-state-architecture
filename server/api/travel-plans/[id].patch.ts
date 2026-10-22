import { z } from 'zod'
import { defineEventHandler, readBody } from 'h3'

import { TravelPlanPatchServerRequestSchema } from '../../schemas/TravelPlanPatchServerRequestSchema'
import { TravelPlanHttpErrorCode } from '../../utils/TravelPlanHttpErrorCode'
import { TravelPlanStore } from '../../utils/TravelPlanStore'
import { createTracedHttpError } from '../../utils/createTracedHttpError'
import { getTravelPlanRouteId } from '../../utils/getTravelPlanRouteId'
import { TravelPlanServerResponseSchema } from '../../schemas/TravelPlanServerResponseSchema'

export default defineEventHandler(async (event) => {
  try {
    const id = getTravelPlanRouteId(event)
    const request = TravelPlanPatchServerRequestSchema.parse(await readBody(event))
    const plan = TravelPlanStore.update(id, request)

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
  }
  catch (error) {
    if (error instanceof z.ZodError) {
      throw createTracedHttpError(event, {
        code: TravelPlanHttpErrorCode.InvalidPatchRequest,
        error,
        publicMessage: 'The request body is invalid.',
        statusCode: 422,
        statusMessage: 'Invalid request',
      })
    }

    throw error
  }
})
