import { TravelPlanRepositoryError, TravelPlanRepositoryErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 作成操作が公開する browser-safe な failure category。
 */
export const TravelPlanCreateUseCaseErrorCode = {
  InvalidInformation: 'INVALID_TRAVEL_PLAN_INFORMATION',
  InvalidData: 'INVALID_TRAVEL_PLAN_DATA',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
  InvalidTitle: 'INVALID_TITLE',
} as const

/**
 * 作成 failure category の literal union。
 */
export type TravelPlanCreateUseCaseErrorCode = typeof TravelPlanCreateUseCaseErrorCode[keyof typeof TravelPlanCreateUseCaseErrorCode]

/**
 * 作成の失敗を Application の意味と安全な文言へ変換し、元の cause / trace を保持する。
 */
export class TravelPlanCreateUseCaseError extends UseCaseError<TravelPlanCreateUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanCreateUseCaseErrorCode>) {
    super(options)
  }

  /**
   * Context の Repository / 入力エラーをこの操作の failure として解釈する。
   */
  public static from(error: unknown): TravelPlanCreateUseCaseError {

    if (error instanceof TravelPlanCreateUseCaseError) {
      return error
    }
    const traceId = Errors.extractTraceId(error)

    if (error instanceof RangeError) {
      return new TravelPlanCreateUseCaseError({
        cause: error,
        code: TravelPlanCreateUseCaseErrorCode.InvalidTitle,
        message: 'Invalid travel plan title.',
        userMessage: 'プラン名は1〜80文字で入力してください。',
      })
    }
    if (error instanceof TypeError || (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.InvalidRequest)) {
      return new TravelPlanCreateUseCaseError({
        cause: error,
        code: TravelPlanCreateUseCaseErrorCode.InvalidInformation,
        message: 'Invalid travel plan creation information.',
        traceId,
        userMessage: '行き先・日程・ハイライトの入力内容を確認してください。',
      })
    }

    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.InvalidResponse) {
      return new TravelPlanCreateUseCaseError({
        cause: error,
        code: TravelPlanCreateUseCaseErrorCode.InvalidData,
        message: 'Invalid travel plan response.',
        traceId,
        userMessage: '旅行プランのデータを正しく読み込めませんでした。',
      })
    }
    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.Unavailable) {
      return new TravelPlanCreateUseCaseError({
        cause: error,
        code: TravelPlanCreateUseCaseErrorCode.Unavailable,
        message: 'Travel plan service unavailable.',
        traceId,
        userMessage: '現在、旅行プランを作成できません。少し時間をおいてお試しください。',
      })
    }
    return new TravelPlanCreateUseCaseError({
      cause: error,
      code: TravelPlanCreateUseCaseErrorCode.Unexpected,
      message: 'Unexpected travel plan create failure.',
      traceId,
      userMessage: '旅行プランの作成に失敗しました。',
    })
  }
}
