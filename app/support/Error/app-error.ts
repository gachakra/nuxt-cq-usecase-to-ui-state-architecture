export interface AppError extends Error {
  readonly cause?: unknown
  readonly code: string
  readonly traceId?: string
}

export type AppErrorOptions = {
  cause?: unknown
  message: string
  traceId?: string
}

export abstract class BaseAppError extends Error implements AppError {
  abstract readonly code: string
  readonly traceId?: string

  protected constructor(options: AppErrorOptions) {
    super(options.message, { cause: options.cause })
    this.name = new.target.name
    this.traceId = options.traceId
  }
}

