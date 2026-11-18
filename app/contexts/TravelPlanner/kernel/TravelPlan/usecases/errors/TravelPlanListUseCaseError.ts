import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanUseCaseErrorDefinitions } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUseCaseErrorDefinitions'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 共通定義から選ぶ、一覧取得操作が公開する browser-safe な failure category。
 */
export const TravelPlanListUseCaseErrorCode = {
    InvalidData: TravelPlanUseCaseErrorDefinitions.InvalidData.code,
    Unavailable: TravelPlanUseCaseErrorDefinitions.ListUnavailable.code,
    Unexpected:  TravelPlanUseCaseErrorDefinitions.ListUnexpected.code,
} as const

/**
 * 一覧取得 failure category の literal union。
 */
export type TravelPlanListUseCaseErrorCode =
    typeof TravelPlanListUseCaseErrorCode[
        keyof typeof TravelPlanListUseCaseErrorCode
        ]

/**
 * 一覧取得の失敗を Application の意味と安全な文言へ変換し、元の cause / trace を保持する。
 */
export class TravelPlanListUseCaseError extends UseCaseError<TravelPlanListUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanListUseCaseErrorCode>) {
    super(options)
  }

  /**
   * Context の Repository / 入力エラーをこの操作の failure として解釈する。
   */
  public static from(error: unknown): TravelPlanListUseCaseError {
    if (error instanceof TravelPlanListUseCaseError) {
      return error
    }
    const traceId = Errors.extractTraceId(error)

    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.InvalidResponse) {
      return new TravelPlanListUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.InvalidData,
          cause: error,
          traceId,
      })
    }
    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.Unavailable) {
      return new TravelPlanListUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.ListUnavailable,
          cause: error,
          traceId,
      })
    }
    return new TravelPlanListUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.ListUnexpected,
        cause: error,
        traceId,
    })
  }
}
