import { createError } from 'h3'
import type { H3Event } from 'h3'

import { Loggers } from '../../../../app/support/Logging/Loggers'
import { TraceId } from '../../../../app/support/Tracing/TraceId'

interface TracedHttpErrorOptions {

  readonly code: string

  readonly error: Error

  readonly publicMessage: string

  readonly statusCode: number

  readonly statusMessage: string

  readonly subject?: 'TravelPlan' | 'Place' | 'TravelPlanVisit' | 'CostEstimate' | 'Budgeting'
}

/**
 * TravelPlanner HTTP boundary で cause を trace とともに記録し、安全な H3 Error を返す。
 *
 * Context 固有の log label はここが所有する。cause / stack は process log に残し、
 * response には公開 message / code / traceId だけを載せる。Support の Logger 自体は
 * Context を知らず、Nitro でも利用できる technical utility のままとする。
 */
export function createTracedHttpError(
    event: H3Event,
    options: TracedHttpErrorOptions,
) {

  const traceId = TraceId.tryParse(event.context.traceId)
      ?? TraceId.parse('missing-trace-id')

  const logError = new Error(
      `[TravelPlanner/${options.subject ?? 'TravelPlan'}] ${options.code} (traceId: ${traceId})`,
      { cause: options.error },
  )

  Loggers.error(logError)

  return createError({
      cause:         options.error,
      data:          {
          code:    options.code,
          message: options.publicMessage,
          traceId,
      },
      statusCode:    options.statusCode,
      statusMessage: options.statusMessage,
  })
}
