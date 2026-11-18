import { defineEventHandler } from 'h3'

import { TravelPlanResponseSchema } from '../../contexts/TravelPlanner/http/schemas/TravelPlanResponseSchema'
import { TravelPlanStore } from '../../contexts/TravelPlanner/persistence/TravelPlanStore'
import { assertTravelPlanCollectionPath } from '../../contexts/TravelPlanner/http/assertTravelPlanCollectionPath'

/**
 * 全プランを Store の決定的な日程順で返す。pagination / filter / cache は導入しない。
 */
export default defineEventHandler((event) => {
  assertTravelPlanCollectionPath(event)
  return TravelPlanResponseSchema
      .array()
      .parse(TravelPlanStore.list())
})
