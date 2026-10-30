import { PlaceRepositoryError, PlaceRepositoryErrorCode } from '../../infrastructure/errors/PlaceRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * Place 一覧取得が公開する browser-safe な失敗カテゴリ。
 */
export const PlaceListUseCaseErrorCode = {
    InvalidData: 'INVALID_PLACE_DATA',
    Unavailable: 'PLACE_UNAVAILABLE',
    Unexpected:  'PLACE_LIST_UNEXPECTED',
} as const

export type PlaceListUseCaseErrorCode = typeof PlaceListUseCaseErrorCode[keyof typeof PlaceListUseCaseErrorCode]

/**
 * 取得失敗を UI に安全な Application meaning へ変換し、元の cause / trace を保持する。
 */
export class PlaceListUseCaseError extends UseCaseError<PlaceListUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<PlaceListUseCaseErrorCode>) {
    super(options)
  }

  public static from(error: unknown): PlaceListUseCaseError {
    if (error instanceof PlaceListUseCaseError) {
      return error
    }

    const code = error instanceof PlaceRepositoryError
    && error.code === PlaceRepositoryErrorCode.InvalidResponse
        ? PlaceListUseCaseErrorCode.InvalidData
        : error instanceof PlaceRepositoryError && error.code === PlaceRepositoryErrorCode.Unavailable
            ? PlaceListUseCaseErrorCode.Unavailable
            : PlaceListUseCaseErrorCode.Unexpected

    return new PlaceListUseCaseError({
        code,
        cause:       error,
        message:     'Failed to list places.',
        traceId:     Errors.extractTraceId(error),
        userMessage: code === PlaceListUseCaseErrorCode.InvalidData
                       ? '場所のデータを正しく読み込めませんでした。'
                       : '場所の一覧を読み込めませんでした。少し時間をおいてお試しください。',
    })
  }
}
