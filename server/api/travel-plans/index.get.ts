import { defineEventHandler } from 'h3'

import { TravelPlanServerResponseSchema } from '../../schemas/TravelPlanServerResponseSchema'
import { TravelPlanStore } from '../../utils/TravelPlanStore'
import { assertTravelPlanCollectionPath } from '../../utils/assertTravelPlanCollectionPath'

/**
 * 全プランを Store の決定的な日程順で返す。pagination / filter / cache は導入しない。
 */
export default defineEventHandler((event) => {
  assertTravelPlanCollectionPath(event)
  return TravelPlanServerResponseSchema.array().parse(TravelPlanStore.list())
})
