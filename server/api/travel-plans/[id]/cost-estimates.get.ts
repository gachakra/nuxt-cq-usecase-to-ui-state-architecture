import { defineEventHandler } from 'h3'
import { getBudgetRouteId } from '../../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { CostEstimateStore } from '../../../contexts/TravelPlanner/persistence/CostEstimateStore'

export default defineEventHandler(event => {
  const id = getBudgetRouteId(event, 'estimates')
  try { return CostEstimateStore.list(id) }
  catch (error) { return handleBudgetHttpError(event, error) }
})
