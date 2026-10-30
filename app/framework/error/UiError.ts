import { AppError } from '~/framework/error/AppError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import { UseCaseErrorPayload } from '~/framework/error/UseCaseErrorPayload'
import { Objects } from '~/support/Object/Objects'
import type { TraceId } from '~/support/Tracing/TraceId'

const unexpectedErrorMessage = '予期しないエラーが発生しました。'

/**
 * UI boundary で安全に表示できる AppError。
 *
 * CommandExecution のように original UseCaseError が同一 runtime に存在する場合と、
 * QueryExecution のように Nuxt/H3 Error へ正規化され hydration を跨ぐ場合の両方を
 * `UiError.from()` で吸収する。
 *
 * Query の normalized Error では `error.data` に格納された UseCaseErrorPayload を読み、
 * browser-safe な userMessage / code / traceId を復元する。予期しない Error の technical
 * message / stack は UI に公開せず generic message へ fallback する。
 */
export class UiError extends AppError {

  public readonly code?: string

  public readonly userMessage: string

  private constructor(
      userMessage: string,
      options: {
          readonly cause?: unknown
          readonly code?: string
          readonly traceId?: TraceId
      } = {},
  ) {
    super({
        cause:   options.cause,
        message: userMessage,
        traceId: options.traceId,
    })
    this.code = options.code
    this.userMessage = userMessage
  }

  /**
   * Application / runtime failure を安全な UI Error へ正規化する。
   *
   * - UiError はそのまま返す。
   * - direct UseCaseError は自身の UI-safe userMessage を利用する。
   * - Nuxt/H3 normalized Error は data 内の UseCaseErrorPayload を利用する。
   * - その他の Error / unknown は内部情報を表示せず generic message へ fallback する。
   */
  public static from(error: unknown): UiError {
    if (error instanceof UiError) {
      return error
    }

    if (error instanceof UseCaseError) {
      return new UiError(
          error.userMessage,
          {
              cause:   error,
              code:    error.code,
              traceId: error.traceId,
          },
      )
    }

    const payload = UseCaseErrorPayload.parse(errorDataOf(error))

    if (payload !== undefined) {
      return new UiError(
          payload.userMessage,
          {
              cause:   error,
              code:    payload.code,
              traceId: payload.traceId,
          },
      )
    }

    return new UiError(
        unexpectedErrorMessage,
        { cause: error },
    )
  }
}

function errorDataOf(error: unknown): unknown {
  if (!Objects.isRecord(error)) {
    return undefined
  }

  return error.data
}
