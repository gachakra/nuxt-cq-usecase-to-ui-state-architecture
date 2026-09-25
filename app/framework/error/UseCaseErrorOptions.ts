/**
 * Construction data for application-level UseCase errors.
 *
 * `message` is diagnostic, while `userMessage` is safe for presentation after
 * a presenter has chosen its UI shape.
 */
export interface UseCaseErrorOptions<Code extends string> {

  readonly cause?: unknown

  readonly code: Code

  readonly message: string

  readonly metadata?: Readonly<Record<string, unknown>>

  readonly traceId?: string

  readonly userMessage: string
}
