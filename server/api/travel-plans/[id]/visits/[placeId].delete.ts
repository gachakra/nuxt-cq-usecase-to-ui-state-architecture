import { defineEventHandler, sendNoContent } from 'h3'

import { createTracedHttpError } from '../../../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanVisitRouteIds } from '../../../../contexts/TravelPlanner/http/getTravelPlanVisitRouteIds'
import { TravelPlanVisitHttpErrorCode } from '../../../../contexts/TravelPlanner/http/TravelPlanVisitHttpErrorCode'
import { TravelPlanVisitRemoveResult, TravelPlanVisitStore } from '../../../../contexts/TravelPlanner/persistence/TravelPlanVisitStore'

/**
 * 訪問予定との関係だけを削除する。未登録 / 削除済みの関係も204とし、再試行を許す。
 * 未知の Plan / Place は404で区別し、どちらの本体も変更しない。
 */
export default defineEventHandler((event) => {
  const { planId, placeId } = getTravelPlanVisitRouteIds(event)
  const result = TravelPlanVisitStore.remove(planId, placeId)
  if (result !== TravelPlanVisitRemoveResult.Removed) {
    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code:          result === TravelPlanVisitRemoveResult.PlanNotFound
                         ? TravelPlanVisitHttpErrorCode.PlanNotFound
                         : TravelPlanVisitHttpErrorCode.PlaceNotFound,
        error:         new Error(`Visit could not be removed: ${result}.`),
        publicMessage: 'The requested plan or place was not found.',
        statusCode:    404,
        statusMessage: 'Visit target not found',
    })
  }
  return sendNoContent(event)
})
