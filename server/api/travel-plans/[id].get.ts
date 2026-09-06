export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id') ?? ''
  const plan = findStoredTravelPlan(id)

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
})

