import { AppError } from '~/framework/error/AppError'
import { Errors } from '~/support/Error/Errors'

/**
 * TravelPlanner Context の Repository 境界で共通する Error semantics。
 *
 * 下位 failure を cause に保持し、traceId を連鎖から引き継ぐ。
 * HTTP status・Schema violation の解釈、Repository 固有の code / 診断 message、
 * Application Meaning への変換はここへ集約しない。各 Concrete RepositoryError の
 * from() が下位 Error をそれぞれの Repository vocabulary へ翻訳する。
 *
 * Framework に Repository の概念を持ち込まず、Context shared に閉じる。
 */
export abstract class RepositoryError<Code extends string = string> extends AppError {

  public readonly code: Code

  protected constructor(
      code: Code,
      message: string,
      cause: unknown
  ) {
    super({
        message,
        cause,
        traceId: Errors.extractTraceId(cause),
    })
    this.code = code
  }
}
