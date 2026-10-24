import { AppError } from '~/framework/error/AppError'
import { Errors } from '~/support/Error/Errors'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

/**
 * read-only Place Repository の取得失敗。HTTP detail はここで閉じ込める。
 */
export const PlaceRepositoryErrorCode = {
  InvalidResponse: 'INVALID_PLACE_RESPONSE',
  Unavailable: 'PLACE_UNAVAILABLE',
  Unexpected: 'PLACE_REPOSITORY_UNEXPECTED',
} as const

export type PlaceRepositoryErrorCode = typeof PlaceRepositoryErrorCode[keyof typeof PlaceRepositoryErrorCode]

/**
 * 場所の取得失敗を保持し、Application で安全な意味へ変換できるよう cause / trace を残す。
 */
export class PlaceRepositoryError extends AppError {

  public readonly code: PlaceRepositoryErrorCode

  private constructor(code: PlaceRepositoryErrorCode, cause: unknown) {

    super({ message: `Place repository failure: ${code}`, cause, traceId: Errors.extractTraceId(cause) })
    this.code = code
  }

  public static from(error: unknown): PlaceRepositoryError {

    if (error instanceof PlaceRepositoryError) {
      return error
    }
    if (error instanceof ApiResponseSchemaContractError || error instanceof RangeError) {
      return new PlaceRepositoryError(PlaceRepositoryErrorCode.InvalidResponse, error)
    }
    if (error instanceof HttpApiError && error.status !== undefined && error.status >= 500) {
      return new PlaceRepositoryError(PlaceRepositoryErrorCode.Unavailable, error)
    }

    return new PlaceRepositoryError(PlaceRepositoryErrorCode.Unexpected, error)
  }
}
