import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'

import { createTracedHttpError } from './createTracedHttpError'
import { TravelPlanHttpErrorCode } from './TravelPlanHttpErrorCode'
import { TravelPlanIdSchema } from './schemas/TravelPlanIdSchema'

/**
 * TravelPlan endpoint の単一 path segment を、元の request URL から一度だけ decode する。
 *
 * H3 1.x の router は path を先に decode するため、`%3F` を含む ID が query として
 * 切り落とされ得る。getRouterParam の値で別プランを取得・更新しないよう、encoded path を
 * 保持する getRequestURL を使い、一度 decode した ID を Server 所有の UUID v7 contract で検証する。
 */
export function getTravelPlanRouteId(event: H3Event): string {

  const path = getRequestURL(event).pathname
  const encodedId = /^\/api\/travel-plans\/([^/]+)\/?$/.exec(path)?.[1]

  try {
    // Router が `%3F` 以降を query と見なすと、実際には複数 segment の URL でも
    // この handler に到達し得る。元の URL 全体が endpoint の形であることを先に確認する。
    if (encodedId === undefined) {
      throw new Error('Expected a single TravelPlan ID path segment.')
    }
    return TravelPlanIdSchema.parse(decodeURIComponent(encodedId))
  }
  catch (error) {
    throw createTracedHttpError(event, {
        code:          TravelPlanHttpErrorCode.InvalidRouteId,
        error:         error instanceof Error ? error : new Error('Invalid encoded route ID'),
        publicMessage: 'The travel plan ID is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid travel plan ID',
    })
  }
}
