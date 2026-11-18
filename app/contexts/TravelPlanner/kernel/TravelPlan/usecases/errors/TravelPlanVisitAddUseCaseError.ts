import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '../../domain/errors/TravelPlanInvariantError'
import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '../../infrastructure/errors/TravelPlanVisitRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 訪問予定追加の Application failure。重複は成功扱いにせず、各 invocation に失敗を通知する。
 */
export const TravelPlanVisitAddUseCaseErrorCode = {
    Duplicate:    'TRAVEL_PLAN_VISIT_DUPLICATE',
    NotFound:     'TRAVEL_PLAN_VISIT_TARGET_NOT_FOUND',
    InvalidData:  'INVALID_TRAVEL_PLAN_VISIT_DATA',
    InvalidInput: 'INVALID_TRAVEL_PLAN_VISIT_INPUT',
    Unavailable:  'TRAVEL_PLAN_VISIT_UNAVAILABLE',
    Unexpected:   'TRAVEL_PLAN_VISIT_ADD_UNEXPECTED',
} as const

export type TravelPlanVisitAddUseCaseErrorCode = typeof TravelPlanVisitAddUseCaseErrorCode[keyof typeof TravelPlanVisitAddUseCaseErrorCode]

/**
 * 追加失敗の具体的な意味と browser-safe message を所有する。内部診断は cause に残す。
 */
export class TravelPlanVisitAddUseCaseError extends UseCaseError<TravelPlanVisitAddUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanVisitAddUseCaseErrorCode>) {
    super(options)
  }

  public static from(error: unknown): TravelPlanVisitAddUseCaseError {
    if (error instanceof TravelPlanVisitAddUseCaseError) {
      return error
    }

    let code: TravelPlanVisitAddUseCaseErrorCode = TravelPlanVisitAddUseCaseErrorCode.Unexpected
    let userMessage = '訪問予定の追加に失敗しました。'
    if (error instanceof TravelPlanInvariantError && error.code === TravelPlanInvariantErrorCode.InvalidVisitPlace) {
      code = TravelPlanVisitAddUseCaseErrorCode.InvalidInput
      userMessage = '追加する場所の指定が正しくありません。'
    }
    else if (error instanceof TravelPlanVisitRepositoryError) {
      switch (error.code) {
        case TravelPlanVisitRepositoryErrorCode.Duplicate:
          code = TravelPlanVisitAddUseCaseErrorCode.Duplicate
          userMessage = 'この場所はすでに訪問予定に追加されています。最新の状態を読み直してください。'
          break
        case TravelPlanVisitRepositoryErrorCode.NotFound:
          code = TravelPlanVisitAddUseCaseErrorCode.NotFound
          userMessage = '対象の旅行プランまたは場所が見つかりません。'
          break
        case TravelPlanVisitRepositoryErrorCode.InvalidRequest:
          code = TravelPlanVisitAddUseCaseErrorCode.InvalidInput
          userMessage = '追加する場所の指定が正しくありません。'
          break
        case TravelPlanVisitRepositoryErrorCode.InvalidResponse:
          code = TravelPlanVisitAddUseCaseErrorCode.InvalidData
          userMessage = '訪問予定のデータを正しく読み込めませんでした。最新の状態を読み直してください。'
          break
        case TravelPlanVisitRepositoryErrorCode.Unavailable:
          code = TravelPlanVisitAddUseCaseErrorCode.Unavailable
          userMessage = '現在、訪問予定を追加できません。少し時間をおいてお試しください。'
          break
      }
    }

    return new TravelPlanVisitAddUseCaseError({
        code,
        userMessage,
        cause:   error,
        message: 'Failed to add a travel plan visit.',
        traceId: Errors.extractTraceId(error),
    })
  }
}
