import { defineEventHandler } from 'h3'
import { getBudgetRouteId } from '../../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { BudgetOverviewProjection } from '../../../contexts/TravelPlanner/persistence/BudgetOverviewProjection'

export default defineEventHandler(event => {
  const id = getBudgetRouteId(event, 'budget')
  try { return BudgetOverviewProjection.find(id) }
  catch (error) { return handleBudgetHttpError(event, error) }
})
