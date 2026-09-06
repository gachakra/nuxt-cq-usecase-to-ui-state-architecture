import { BaseAppError } from '~/support/Error/app-error'

export type UseCaseErrorOptions<Code extends string> = {
  cause?: unknown
  code: Code
  message: string
  metadata?: Readonly<Record<string, unknown>>
  traceId?: string
  userMessage: string
}

export abstract class UseCaseError<Code extends string = string> extends BaseAppError {
  readonly code: Code
  readonly metadata?: Readonly<Record<string, unknown>>
  readonly userMessage: string

  protected constructor(options: UseCaseErrorOptions<Code>) {
    super(options)
    this.code = options.code
    this.metadata = options.metadata
    this.userMessage = options.userMessage
  }
}

