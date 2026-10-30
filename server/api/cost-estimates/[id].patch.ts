import { defineEventHandler, readBody } from 'h3'
import { getBudgetRouteId } from '../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { CostEstimateStore } from '../../contexts/TravelPlanner/persistence/CostEstimateStore'
import { CostEstimateUpdateRequestSchema } from '../../contexts/TravelPlanner/http/schemas/CostEstimateSchemas'

export default defineEventHandler(async event => {
  const id = getBudgetRouteId(event, 'estimate')
  try {
    const request = CostEstimateUpdateRequestSchema.parse(await readBody(event))
    return CostEstimateStore.update(id, request)
  }
  catch (error) { return handleBudgetHttpError(event, error) }
})
