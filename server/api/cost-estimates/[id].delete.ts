import { defineEventHandler, setResponseStatus } from 'h3'
import { getBudgetRouteId } from '../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { CostEstimateStore } from '../../contexts/TravelPlanner/persistence/CostEstimateStore'

export default defineEventHandler(event => {
  const id = getBudgetRouteId(event, 'estimate')
  try {
    CostEstimateStore.remove(id)
    setResponseStatus(event, 204)
    return null
  }
  catch (error) { return handleBudgetHttpError(event, error) }
})
