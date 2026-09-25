/**
 * Reads a trace identifier from common transport and cause-chain shapes.
 *
 * The utility deliberately knows only structural error shapes. It does not
 * assign application meaning to the failure it inspects.
 */
export const TraceId = {
  extract(error: unknown): string | undefined {

    if (!isRecord(error)) {
      return undefined
    }

    if (typeof error.traceId === 'string') {
      return error.traceId
    }

    if (isRecord(error.data) && typeof error.data.traceId === 'string') {
      return error.data.traceId
    }

    return isRecord(error.cause)
      ? TraceId.extract(error.cause)
      : undefined
  },
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
