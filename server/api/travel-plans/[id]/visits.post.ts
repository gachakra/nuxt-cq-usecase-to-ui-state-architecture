import { defineEventHandler, readBody, setResponseStatus } from 'h3'

import { createTracedHttpError } from '../../../contexts/TravelPlanner/http/createTracedHttpError'
import { getTravelPlanVisitRouteId } from '../../../contexts/TravelPlanner/http/getTravelPlanVisitRouteId'
import { TravelPlanVisitHttpErrorCode } from '../../../contexts/TravelPlanner/http/TravelPlanVisitHttpErrorCode'
import { TravelPlanVisitAddRequestSchema } from '../../../contexts/TravelPlanner/http/schemas/TravelPlanVisitAddRequestSchema'
import { TravelPlanVisitResponseSchema } from '../../../contexts/TravelPlanner/http/schemas/TravelPlanVisitResponseSchema'
import { TravelPlanVisitAddResult, TravelPlanVisitStore } from '../../../contexts/TravelPlanner/persistence/TravelPlanVisitStore'

/**
 * 追加は既存 Content API と独立。await は body 読取だけで、保存単位の途中には置かない。
 */
export default defineEventHandler(async (event) => {
  const planId = getTravelPlanVisitRouteId(event)
  const body = await readBody(event)
  const parsed = TravelPlanVisitAddRequestSchema.safeParse(body)
  if (!parsed.success) {
    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code:          TravelPlanVisitHttpErrorCode.InvalidRequest,
        error:         parsed.error,
        publicMessage: 'The visit request body is invalid.',
        statusCode:    422,
        statusMessage: 'Invalid visit request',
    })
  }

  const { place_id } = parsed.data
  const result = TravelPlanVisitStore.add(planId, place_id)
  if (result !== TravelPlanVisitAddResult.Added) {
    const duplicate = result === TravelPlanVisitAddResult.Duplicate
    const code = duplicate
        ? TravelPlanVisitHttpErrorCode.Duplicate
        : result === TravelPlanVisitAddResult.PlanNotFound
            ? TravelPlanVisitHttpErrorCode.PlanNotFound
            : TravelPlanVisitHttpErrorCode.PlaceNotFound

    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code,
        error:         new Error(`Visit could not be added: ${result}.`),
        publicMessage: duplicate ? 'The place is already included in this plan.' : 'The requested plan or place was not found.',
        statusCode:    duplicate ? 409 : 404,
        statusMessage: duplicate ? 'Duplicate travel plan visit' : 'Visit target not found',
    })
  }

  setResponseStatus(event, 201)
  return TravelPlanVisitResponseSchema.parse(TravelPlanVisitStore.listVisits(planId)!.find(visit => visit.place_id === place_id))
})
