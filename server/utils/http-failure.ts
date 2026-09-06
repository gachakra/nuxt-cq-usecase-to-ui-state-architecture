import type { H3Event } from 'h3'

type HttpFailureOptions = {
  code: string
  error: unknown
  publicMessage: string
  statusCode: number
  statusMessage: string
}

export function createTracedHttpError(
  event: H3Event,
  options: HttpFailureOptions,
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

