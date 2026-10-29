import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'

import { createTracedHttpError } from './createTracedHttpError'
import { TravelPlanVisitHttpErrorCode } from './TravelPlanVisitHttpErrorCode'
import { TravelPlanIdSchema } from './schemas/TravelPlanIdSchema'

/**
 * /api/travel-plans/<id>/visits 専用の raw pathname 全体検証。
 * H3 の早期 decode 後の router params を信用せず、ID segment を一度だけ decode する。
 * 既存 Plan endpoint の完全一致 guard を緩めず、汎用 Router abstraction も追加しない。
 */
export function getTravelPlanVisitRouteId(event: H3Event): string {

  const path = getRequestURL(event).pathname
  const encodedId = /^\/api\/travel-plans\/([^/]+)\/visits\/?$/.exec(path)?.[1]

  try {
    if (encodedId === undefined) {
      throw new Error('Expected the exact TravelPlan visits endpoint path.')
    }
    return TravelPlanIdSchema.parse(decodeURIComponent(encodedId))
  }
  catch (error) {
    throw createTracedHttpError(event, {
        subject:       'TravelPlanVisit',
        code:          TravelPlanVisitHttpErrorCode.InvalidPath,
        error:         error instanceof Error ? error : new Error('Invalid encoded visit path'),
        publicMessage: 'The travel plan visit request path is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid travel plan visit path',
    })
  }
}
