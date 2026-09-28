import type { TraceId } from '~/support/Tracing/TraceId'

/**
 * Construction data shared by concrete application error base classes.
 */
export interface AppErrorOptions {

  readonly cause?: unknown

  readonly message: string

  readonly traceId?: TraceId
}
