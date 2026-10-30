import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'

import { createTracedHttpError } from './createTracedHttpError'
import { TravelPlanVisitHttpErrorCode } from './TravelPlanVisitHttpErrorCode'
import { PlaceIdSchema } from './schemas/PlaceIdSchema'
import { TravelPlanIdSchema } from './schemas/TravelPlanIdSchema'

/**
 * /api/travel-plans/<id>/visits/<placeId> 専用の raw pathname 検証。
 * collection 用 guard を緩めず、両 ID を一度だけ decode して形式を検証する。
 */
export function getTravelPlanVisitRouteIds(event: H3Event): { planId: string, placeId: string } {

  const match = /^\/api\/travel-plans\/([^/]+)\/visits\/([^/]+)\/?$/.exec(getRequestURL(event).pathname)

  try {
    if (match === null) {
      throw new Error('Expected the exact TravelPlan visit member endpoint path.')
    }
    return {
        planId:  TravelPlanIdSchema.parse(decodeURIComponent(match[1]!)),
        placeId: PlaceIdSchema.parse(decodeURIComponent(match[2]!)),
    }
  }
  catch (error) {
    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code:          TravelPlanVisitHttpErrorCode.InvalidPath,
        error:         error instanceof Error ? error : new Error('Invalid encoded visit member path'),
        publicMessage: 'The travel plan visit request path is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid travel plan visit path',
    })
  }
}
