import { createError } from 'h3'
import type { H3Event } from 'h3'

interface TracedHttpErrorOptions {

  readonly code: string
  readonly error: unknown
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

  const traceId = String(event.context.traceId ?? 'missing-trace-id')

  console.error({
    cause: options.error,
    code: options.code,
    context: 'Travel',
    kernel: 'TravelPlan',
    traceId,
  })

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
