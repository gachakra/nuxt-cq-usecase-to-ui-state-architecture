import type { TraceId } from '~/support/Tracing/TraceId'

/**
 * Common contract for errors defined by the application.
 *
 * Application errors keep a machine-readable code and may retain both the
 * original cause and the trace identifier used to correlate failures across
 * the HTTP boundary.
 */
export interface AppError extends Error {

  readonly cause?: unknown

  readonly code: string

  readonly traceId?: TraceId
}
