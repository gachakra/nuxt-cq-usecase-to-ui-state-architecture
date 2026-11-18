import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'

import { createTracedHttpError } from './createTracedHttpError'
import { TravelPlanHttpErrorCode } from './TravelPlanHttpErrorCode'

/**
 * List / Create は collection の raw path にだけ接続する。
 * H3 が `%3F` 以降を切り捨て、別の raw path を collection として扱う alias を拒否する。
 * 通常の query string は pathname に含まれないため、この判定とは独立する。
 */
export function assertTravelPlanCollectionPath(event: H3Event): void {
  if (!/^\/api\/travel-plans\/?$/.test(getRequestURL(event).pathname)) {
    throw createTracedHttpError(event, {
        code:          TravelPlanHttpErrorCode.InvalidCollectionPath,
        error:         new Error('Unexpected raw TravelPlan collection path.'),
        publicMessage: 'The travel plan request path is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid request path',
    })
  }
}
