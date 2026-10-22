import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 基本情報保存が公開する browser-safe な Application failure category。
 */
export const TravelPlanUpdateUseCaseErrorCode = {
  Conflict: 'CONFLICT',
  InvalidInformation: 'INVALID_TRAVEL_PLAN_INFORMATION',
  InvalidTitle: 'INVALID_TITLE',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
} as const

/**
 * 基本情報保存の failure category の literal union。
 */
export type TravelPlanUpdateUseCaseErrorCode = typeof TravelPlanUpdateUseCaseErrorCode[
  keyof typeof TravelPlanUpdateUseCaseErrorCode
]

/**
 * 基本情報保存固有の Application Error。元の cause chain を保持し、UI 用の安全な文言を与える。
 */
export class TravelPlanUpdateUseCaseError extends UseCaseError<TravelPlanUpdateUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanUpdateUseCaseErrorCode>) {
    super(options)
  }

  /**
   * title validation / Repository failure を保存操作の意味へ変換する。
   */
  public static from(error: unknown): TravelPlanUpdateUseCaseError {

    const traceId = Errors.extractTraceId(error)

    if (error instanceof RangeError) {
      return new TravelPlanUpdateUseCaseError({
        cause: error,
        code: TravelPlanUpdateUseCaseErrorCode.InvalidTitle,
        message: 'The requested travel plan title is invalid.',
        userMessage: 'プラン名は1〜80文字で入力してください。',
      })
    }

    if (error instanceof TypeError) {
      return new TravelPlanUpdateUseCaseError({
        cause: error,
        code: TravelPlanUpdateUseCaseErrorCode.InvalidInformation,
        message: 'The requested travel plan input is incomplete.',
        userMessage: '旅行プランの入力内容を確認してください。',
      })
    }

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.InvalidRequest) {
        return new TravelPlanUpdateUseCaseError({
          cause: error,
          code: TravelPlanUpdateUseCaseErrorCode.InvalidInformation,
          message: 'The requested travel plan information is invalid.',
          traceId,
          userMessage: '行き先・日程・ハイライトの入力内容を確認してください。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanUpdateUseCaseError({
          cause: error,
          code: TravelPlanUpdateUseCaseErrorCode.NotFound,
          message: 'The travel plan to update no longer exists.',
          traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Conflict) {
        return new TravelPlanUpdateUseCaseError({
          cause: error,
          code: TravelPlanUpdateUseCaseErrorCode.Conflict,
          message: 'The travel plan was changed by another operation.',
          traceId,
          userMessage: '他の操作によってプランが更新されています。最新の状態を読み直してください。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanUpdateUseCaseError({
          cause: error,
          code: TravelPlanUpdateUseCaseErrorCode.Unavailable,
          message: 'The travel plan service is unavailable.',
          traceId,
          userMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
        })
      }
    }

    return new TravelPlanUpdateUseCaseError({
      cause: error,
      code: TravelPlanUpdateUseCaseErrorCode.Unexpected,
      message: 'Unexpected failure while updating a travel plan.',
      traceId,
      userMessage: '旅行プランの保存に失敗しました。',
    })
  }
}
