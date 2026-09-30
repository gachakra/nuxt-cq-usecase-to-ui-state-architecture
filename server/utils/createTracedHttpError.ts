import { createError } from 'h3'
import type { H3Event } from 'h3'

import { Loggers } from '../../app/support/Logging/Loggers'
import { TraceId } from '../../app/support/Tracing/TraceId'

interface TracedHttpErrorOptions {

  readonly code: string

  readonly error: Error

  readonly publicMessage: string

  readonly statusCode: number

  readonly statusMessage: string
}

/**
 * Logs a server-side cause with its trace id and returns a sanitized H3 error.
 *
 * Internal causes and stacks stay in the process log; the HTTP response only
 * exposes a public message, stable code, and correlation identifier.
 */
export function createTracedHttpError(
  event: H3Event,
  options: TracedHttpErrorOptions,
) {

  const traceId = TraceId.tryParse(event.context.traceId)
    ?? TraceId.parse('missing-trace-id')

  const logError = new Error(
    `[Travel/TravelPlan] ${options.code} (traceId: ${traceId})`,
    { cause: options.error },
  )

  Loggers.error(logError)

  return createError({
    cause: options.error,
    data: {
      code: options.code,
      message: options.publicMessage,
      traceId,
    },
    statusCode: options.statusCode,
    statusMessage: options.statusMessage,
  })
}
