import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 一覧取得操作が公開する browser-safe な failure category。
 */
export const TravelPlanListUseCaseErrorCode = {
  InvalidData: 'INVALID_TRAVEL_PLAN_DATA',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
} as const

/**
 * 一覧取得 failure category の literal union。
 */
export type TravelPlanListUseCaseErrorCode = typeof TravelPlanListUseCaseErrorCode[keyof typeof TravelPlanListUseCaseErrorCode]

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
        cause: error,
        code: TravelPlanListUseCaseErrorCode.InvalidData,
        message: 'Invalid travel plan response.',
        traceId,
        userMessage: '旅行プランのデータを正しく読み込めませんでした。',
      })
    }
    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.Unavailable) {
      return new TravelPlanListUseCaseError({
        cause: error,
        code: TravelPlanListUseCaseErrorCode.Unavailable,
        message: 'Travel plan service unavailable.',
        traceId,
        userMessage: '現在、一覧を読み込めません。少し時間をおいてお試しください。',
      })
    }
    return new TravelPlanListUseCaseError({
      cause: error,
      code: TravelPlanListUseCaseErrorCode.Unexpected,
      message: 'Unexpected travel plan list failure.',
      traceId,
      userMessage: '旅行プランの一覧取得に失敗しました。',
    })
  }
}
