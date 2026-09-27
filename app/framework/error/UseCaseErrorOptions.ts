/**
 * Application-level UseCase Error を構築するための共通情報。
 *
 * `message` は diagnostics 用であり browser UI へ直接表示しない。
 * `userMessage` は UseCase Error 自身が保証する UI-safe な message で、
 * UI boundary では `UiError.from()` がこの値を利用する。
 *
 * `cause` / `traceId` は lower-level failure までの traceability を維持するために保持する。
 */
export interface UseCaseErrorOptions<Code extends string> {

  readonly cause?: unknown

  readonly code: Code

  readonly message: string

  readonly metadata?: Readonly<Record<string, unknown>>

  readonly traceId?: string

  readonly userMessage: string
}
