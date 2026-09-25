import { z } from 'zod'
import { defineEventHandler, getRouterParam, readBody } from 'h3'

import { TravelPlanRenameServerRequestSchema } from '../../schemas/TravelPlanRenameServerRequestSchema'
import { TravelPlanHttpErrorCode } from '../../utils/TravelPlanHttpErrorCode'
import { TravelPlanStore } from '../../utils/TravelPlanStore'
import { createTracedHttpError } from '../../utils/createTracedHttpError'

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'id') ?? ''
    const request = TravelPlanRenameServerRequestSchema.parse(await readBody(event))
    const plan = TravelPlanStore.rename(id, request.plan_title)

    if (plan === undefined) {
      throw createTracedHttpError(event, {
        code: TravelPlanHttpErrorCode.NotFound,
        error: new Error(`Travel plan ${JSON.stringify(id)} was not found.`),
        publicMessage: 'The requested travel plan was not found.',
        statusCode: 404,
        statusMessage: 'Travel plan not found',
      })
    }

    return plan
  }
  catch (error) {
    if (error instanceof z.ZodError) {
      throw createTracedHttpError(event, {
        code: TravelPlanHttpErrorCode.InvalidRenameRequest,
        error,
        publicMessage: 'The request body is invalid.',
        statusCode: 422,
        statusMessage: 'Invalid request',
      })
    }

    throw error
  }
})
