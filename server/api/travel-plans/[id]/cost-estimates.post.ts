import { defineEventHandler, readBody, setResponseStatus } from 'h3'
import { getBudgetRouteId } from '../../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { CostEstimateStore } from '../../../contexts/TravelPlanner/persistence/CostEstimateStore'
import { CostEstimateCreateRequestSchema } from '../../../contexts/TravelPlanner/http/schemas/CostEstimateSchemas'

export default defineEventHandler(async event => {
  const id = getBudgetRouteId(event, 'estimates')
  try {
    const request = CostEstimateCreateRequestSchema.parse(await readBody(event))
    const estimate = CostEstimateStore.create(id, request)
    setResponseStatus(event, 201)
    return estimate
  }
  catch (error) { return handleBudgetHttpError(event, error) }
})
