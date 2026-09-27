import { UseCaseError } from '~/framework/error/UseCaseError'

const unexpectedErrorMessage = '予期しないエラーが発生しました。'

/**
 * UI boundary で安全に表示できる Error。
 *
 * CQ Execution は raw UseCase Error を保持し、表示または watcher callback へ渡す直前に
 * `UiError.from()` を使用してこの型へ変換する。Context 固有の Error code を framework の
 * switch 文で解釈せず、UseCaseError が既に持つ UI-safe な `userMessage` を利用する。
 *
 * 予期しない Error / unknown には内部 message を露出せず generic message を使用する。
 * original error は `cause` として保持するため、UI representation と diagnostics の
 * traceability を両立できる。
 */
export class UiError extends Error {

  private constructor(
    message: string,
    cause?: unknown,
  ) {

    super(message, { cause })
    this.name = 'UiError'
  }

  /**
   * Application / runtime failure を安全な UI Error へ正規化する。
   *
   * - 既に UiError なら identity を保持する。
   * - UseCaseError なら、その Error が保証する `userMessage` を表示 message とする。
   * - その他の Error / unknown は内部情報を表示せず generic message へ fallback する。
   */
  public static from(error: unknown): UiError {

    if (error instanceof UiError) {
      return error
    }

    if (error instanceof UseCaseError) {
      return new UiError(error.userMessage, error)
    }

    return new UiError(unexpectedErrorMessage, error)
  }
}
