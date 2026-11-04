import { getRequestURL } from 'h3'
import type { H3Event } from 'h3'
import { TravelPlanIdSchema } from './schemas/TravelPlanIdSchema'
import { createTracedHttpError } from './createTracedHttpError'

/**
 * Budget / Estimate endpoint の raw pathname を形ごと検証し、一度だけ decode する。
 * Router による先行 decode で別 ID へ切り落とされることを防ぐ。
 */
export function getBudgetRouteId(event: H3Event, endpoint: 'budget' | 'limit' | 'estimates' | 'estimate'): string {
  const patterns = {
      budget:    /^\/api\/travel-plans\/([^/]+)\/budget\/?$/,
      limit:     /^\/api\/travel-plans\/([^/]+)\/budget\/limit\/?$/,
      estimates: /^\/api\/travel-plans\/([^/]+)\/cost-estimates\/?$/,
      estimate:  /^\/api\/cost-estimates\/([^/]+)\/?$/,
  }
  try {
    const encoded = patterns[endpoint].exec(getRequestURL(event).pathname)?.[1]
    if (encoded === undefined) {
      throw new Error('Expected one canonical UUID path segment.')
    }
    return TravelPlanIdSchema.parse(decodeURIComponent(encoded))
  }
  catch (error) {
    throw createTracedHttpError(event, {
        code:          'INVALID_BUDGET_ROUTE_ID',
        error:         error instanceof Error ? error : new Error('Invalid route ID'),
        publicMessage: 'The requested identifier is invalid.',
        statusCode:    400,
        statusMessage: 'Invalid identifier',
        subject:       'Budgeting',
    })
  }
}
