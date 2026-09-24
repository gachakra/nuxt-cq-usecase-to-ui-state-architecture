import { BaseAppError } from '~/support/Error/BaseAppError'
import type { UseCaseErrorOptions } from '~/contexts/Shared/usecases/errors/UseCaseErrorOptions'

/**
 * Base error for failures whose meaning has been translated by a UseCase.
 *
 * Concrete errors own conversion from lower-level failures. This base class
 * intentionally does not provide a global semantic error converter.
 */
export abstract class UseCaseError<Code extends string = string> extends BaseAppError {
  public readonly code: Code
  public readonly metadata?: Readonly<Record<string, unknown>>
  public readonly userMessage: string

  protected constructor(options: UseCaseErrorOptions<Code>) {
    super(options)
    this.code = options.code
    this.metadata = options.metadata
    this.userMessage = options.userMessage
  }
}
