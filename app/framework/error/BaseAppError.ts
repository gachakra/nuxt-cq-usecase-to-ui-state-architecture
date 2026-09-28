import type { AppError } from '~/framework/error/AppError'
import type { AppErrorOptions } from '~/framework/error/AppErrorOptions'

/**
 * Base implementation that preserves native Error cause chains.
 *
 * Concrete layers add their own semantic error code while this class owns the
 * mechanics shared by every application-defined error.
 */
export abstract class BaseAppError extends Error implements AppError {

  public abstract readonly code: string

  public readonly traceId?: string

  protected constructor(options: AppErrorOptions) {

    super(options.message, { cause: options.cause })
    this.name = new.target.name
    this.traceId = options.traceId
  }
}
