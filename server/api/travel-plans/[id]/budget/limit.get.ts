import { defineEventHandler } from 'h3'
import { getBudgetRouteId } from '../../../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { BudgetSettingStore } from '../../../../contexts/TravelPlanner/persistence/BudgetSettingStore'

export default defineEventHandler(event => {
  const id = getBudgetRouteId(event, 'limit')
  try { return BudgetSettingStore.find(id) }
  catch (error) { return handleBudgetHttpError(event, error) }
})
