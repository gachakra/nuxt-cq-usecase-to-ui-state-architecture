import { defineEventHandler, readBody } from 'h3'
import { getBudgetRouteId } from '../../../../contexts/TravelPlanner/http/getBudgetRouteId'
import { handleBudgetHttpError } from '../../../../contexts/TravelPlanner/http/handleBudgetHttpError'
import { BudgetSettingStore } from '../../../../contexts/TravelPlanner/persistence/BudgetSettingStore'
import { BudgetLimitRequestSchema } from '../../../../contexts/TravelPlanner/http/schemas/BudgetSchemas'

export default defineEventHandler(async event => {
  const id = getBudgetRouteId(event, 'limit')
  try {
    const request = BudgetLimitRequestSchema.parse(await readBody(event))
    return BudgetSettingStore.setLimit(id, request.limit)
  }
  catch (error) { return handleBudgetHttpError(event, error) }
})
