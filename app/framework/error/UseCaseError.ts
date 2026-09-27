import { BaseAppError } from '~/framework/error/BaseAppError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'

/**
 * UseCase が lower-level failure を Application Meaning へ翻訳した Error の基底型。
 *
 * Concrete UseCaseError が Domain / Infrastructure Error を解釈し、この base class は
 * architecture-wide に共通する Application Error contract を保持する。
 *
 * UseCaseError は UI / browser boundary へ公開され得る Application-level Error であるため、
 * `code`、`userMessage`、`traceId` は browser-safe であることを invariant とする。
 * 一方、native `message`、`cause`、`metadata` は diagnostics / internal information として
 * browser-safe を前提にせず、SSR payload へ自動的に公開しない。
 *
 * `UiError.from()` は concrete code を再解釈せず `userMessage` を利用するため、
 * Application semantics を generic converter へ集約しない。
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
