import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '../../infrastructure/errors/TravelPlanVisitRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 関係削除の Application failure。body を返さない成功と取得失敗を混同しない。
 */
export const TravelPlanVisitRemoveUseCaseErrorCode = {
    NotFound:     'TRAVEL_PLAN_VISIT_TARGET_NOT_FOUND',
    InvalidInput: 'INVALID_TRAVEL_PLAN_VISIT_INPUT',
    Unavailable:  'TRAVEL_PLAN_VISIT_UNAVAILABLE',
    Unexpected:   'TRAVEL_PLAN_VISIT_REMOVE_UNEXPECTED',
} as const

export type TravelPlanVisitRemoveUseCaseErrorCode = typeof TravelPlanVisitRemoveUseCaseErrorCode[keyof typeof TravelPlanVisitRemoveUseCaseErrorCode]

/**
 * 削除失敗を browser-safe message へ適応し、元の診断情報は cause / trace に残す。
 */
export class TravelPlanVisitRemoveUseCaseError extends UseCaseError<TravelPlanVisitRemoveUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanVisitRemoveUseCaseErrorCode>) {
    super(options)
  }

  public static from(error: unknown): TravelPlanVisitRemoveUseCaseError {
    if (error instanceof TravelPlanVisitRemoveUseCaseError) {
      return error
    }

    let code: TravelPlanVisitRemoveUseCaseErrorCode = TravelPlanVisitRemoveUseCaseErrorCode.Unexpected
    let userMessage = '訪問予定の削除に失敗しました。'
    if (error instanceof TravelPlanVisitRepositoryError) {
      switch (error.code) {
        case TravelPlanVisitRepositoryErrorCode.NotFound:
          code = TravelPlanVisitRemoveUseCaseErrorCode.NotFound
          userMessage = '対象の旅行プランまたは場所が見つかりません。'
          break
        case TravelPlanVisitRepositoryErrorCode.InvalidRequest:
          code = TravelPlanVisitRemoveUseCaseErrorCode.InvalidInput
          userMessage = '削除する訪問予定の指定が正しくありません。'
          break
        case TravelPlanVisitRepositoryErrorCode.Unavailable:
          code = TravelPlanVisitRemoveUseCaseErrorCode.Unavailable
          userMessage = '現在、訪問予定を削除できません。少し時間をおいてお試しください。'
          break
      }
    }

    return new TravelPlanVisitRemoveUseCaseError({
        code,
        userMessage,
        cause:   error,
        message: 'Failed to remove a travel plan visit.',
        traceId: Errors.extractTraceId(error),
    })
  }
}
