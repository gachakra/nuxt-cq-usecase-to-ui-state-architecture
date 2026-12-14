import { RepositoryError } from '~/framework/error/RepositoryError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'

/**
 * read-only Place Repository の取得失敗。HTTP detail はここで閉じ込める。
 */
export const PlaceRepositoryErrorCode = {
  InvalidResponse: 'INVALID_PLACE_RESPONSE',
  Unavailable:     'PLACE_UNAVAILABLE',
  Unexpected:      'PLACE_REPOSITORY_UNEXPECTED',
} as const

export type PlaceRepositoryErrorCode = typeof PlaceRepositoryErrorCode[keyof typeof PlaceRepositoryErrorCode]

/**
 * 場所の取得失敗を保持し、Application で安全な意味へ変換できるよう cause / trace を残す。
 */
export class PlaceRepositoryError extends RepositoryError<PlaceRepositoryErrorCode> {

  private constructor(code: PlaceRepositoryErrorCode, cause: unknown) {
    super(
        code,
        `Place repository failure: ${code}`,
        cause
    )
  }

  public static from(error: unknown): PlaceRepositoryError {
    if (error instanceof PlaceRepositoryError) {
      return error
    }
    // ID 形式・Region 等は Schema で検証済み。未知の mapping failure を
    // 任意の RangeError から応答不正と推定しない。
    if (error instanceof ApiResponseMappingError) {
      return new PlaceRepositoryError(PlaceRepositoryErrorCode.Unexpected, error)
    }
    if (error instanceof ApiResponseSchemaContractError || error instanceof RangeError) {
      return new PlaceRepositoryError(PlaceRepositoryErrorCode.InvalidResponse, error)
    }
    if (error instanceof HttpApiError
        && error.status !== undefined
        && error.status >= 500) {
      return new PlaceRepositoryError(PlaceRepositoryErrorCode.Unavailable, error)
    }

    return new PlaceRepositoryError(PlaceRepositoryErrorCode.Unexpected, error)
  }
}
