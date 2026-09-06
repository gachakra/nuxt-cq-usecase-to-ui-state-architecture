import { z } from 'zod'

const RenameTravelPlanServerRequestSchema = z.object({
  plan_title: z.string().trim().min(1).max(80),
}).strict()

export default defineEventHandler(async (event) => {
  try {
    const id = getRouterParam(event, 'id') ?? ''
    const request = RenameTravelPlanServerRequestSchema.parse(await readBody(event))
    const plan = renameStoredTravelPlan(id, request.plan_title)

    if (plan === undefined) {
      throw createTracedHttpError(event, {
        code: 'TRAVEL_PLAN_NOT_FOUND',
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
        code: 'INVALID_RENAME_TRAVEL_PLAN_REQUEST',
        error,
        publicMessage: 'The request body is invalid.',
        statusCode: 422,
        statusMessage: 'Invalid request',
      })
    }

    throw error
  }
})

