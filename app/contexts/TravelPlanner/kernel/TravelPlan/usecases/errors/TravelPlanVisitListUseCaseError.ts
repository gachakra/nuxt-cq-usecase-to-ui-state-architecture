import { TravelPlanVisitRepositoryError, TravelPlanVisitRepositoryErrorCode } from '../../infrastructure/errors/TravelPlanVisitRepositoryError'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'

/**
 * 訪問予定一覧取得の Application failure category。
 */
export const TravelPlanVisitListUseCaseErrorCode = {
    NotFound:    'TRAVEL_PLAN_NOT_FOUND',
    InvalidData: 'INVALID_TRAVEL_PLAN_VISIT_DATA',
    Unavailable: 'TRAVEL_PLAN_VISIT_UNAVAILABLE',
    Unexpected:  'TRAVEL_PLAN_VISIT_LIST_UNEXPECTED',
} as const

export type TravelPlanVisitListUseCaseErrorCode = typeof TravelPlanVisitListUseCaseErrorCode[keyof typeof TravelPlanVisitListUseCaseErrorCode]

/**
 * 空の訪問予定と取得失敗を区別し、内部診断を browser-safe な文言へ漏らさない。
 */
export class TravelPlanVisitListUseCaseError extends UseCaseError<TravelPlanVisitListUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanVisitListUseCaseErrorCode>) {
    super(options)
  }

  public static from(error: unknown): TravelPlanVisitListUseCaseError {
    if (error instanceof TravelPlanVisitListUseCaseError) {
      return error
    }

    let code: TravelPlanVisitListUseCaseErrorCode = TravelPlanVisitListUseCaseErrorCode.Unexpected
    let userMessage = '訪問予定を読み込めませんでした。'
    if (error instanceof TravelPlanVisitRepositoryError) {
      switch (error.code) {
        case TravelPlanVisitRepositoryErrorCode.NotFound:
          code = TravelPlanVisitListUseCaseErrorCode.NotFound
          userMessage = '対象の旅行プランが見つかりません。'
          break
        case TravelPlanVisitRepositoryErrorCode.InvalidResponse:
          code = TravelPlanVisitListUseCaseErrorCode.InvalidData
          userMessage = '訪問予定のデータを正しく読み込めませんでした。'
          break
        case TravelPlanVisitRepositoryErrorCode.Unavailable:
          code = TravelPlanVisitListUseCaseErrorCode.Unavailable
          userMessage = '現在、訪問予定を読み込めません。少し時間をおいてお試しください。'
          break
      }
    }

    return new TravelPlanVisitListUseCaseError({
        code,
        userMessage,
        cause:   error,
        message: 'Failed to list travel plan visits.',
        traceId: Errors.extractTraceId(error),
    })
  }
}
