import type { UiErrorSeverity } from '~/framework/error/UiErrorSeverity'

/**
 * Safe, UI-oriented projection of a traceable application failure.
 */
export interface UiError {

  readonly fieldErrors?: Readonly<Record<string, string>>

  readonly message: string

  readonly retryable: boolean

  readonly severity: UiErrorSeverity
}
