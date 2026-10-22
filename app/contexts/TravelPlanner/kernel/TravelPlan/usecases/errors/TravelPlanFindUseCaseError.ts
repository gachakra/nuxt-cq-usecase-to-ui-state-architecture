import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { Errors } from '~/support/Error/Errors'

/**
 * TravelPlanFindUseCase が公開する Application failure category。
 */
export const TravelPlanFindUseCaseErrorCode = {

  InvalidData: 'INVALID_TRAVEL_PLAN_DATA',
  NotFound: 'TRAVEL_PLAN_NOT_FOUND',
  Unavailable: 'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected: 'UNEXPECTED',
} as const

/**
 * TravelPlanFindUseCaseErrorCode が取り得る値。
 */
export type TravelPlanFindUseCaseErrorCode = typeof TravelPlanFindUseCaseErrorCode[
  keyof typeof TravelPlanFindUseCaseErrorCode
]

/**
 * Application-level failure produced by TravelPlanFindUseCase.
 *
 * This class owns the semantic conversion from repository failures so neither
 * infrastructure details nor a global error mapper leak into the UI layer.
 */
export class TravelPlanFindUseCaseError extends UseCaseError<TravelPlanFindUseCaseErrorCode> {

  private constructor(options: UseCaseErrorOptions<TravelPlanFindUseCaseErrorCode>) {
    super(options)
  }

  /**
   * Converts an unknown lower-level failure into the appropriate query
   * application meaning while preserving its cause and trace identifier.
   */
  public static from(error: unknown): TravelPlanFindUseCaseError {

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanFindUseCaseError({
          cause: error,
          code: TravelPlanFindUseCaseErrorCode.NotFound,
          message: 'The requested travel plan does not exist.',
          traceId: error.traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.InvalidResponse) {
        return new TravelPlanFindUseCaseError({
          cause: error,
          code: TravelPlanFindUseCaseErrorCode.InvalidData,
          message: 'The travel plan data could not be read safely.',
          traceId: error.traceId,
          userMessage: '旅行プランのデータを正しく読み込めませんでした。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanFindUseCaseError({
          cause: error,
          code: TravelPlanFindUseCaseErrorCode.Unavailable,
          message: 'The travel plan service is unavailable.',
          traceId: error.traceId,
          userMessage: '現在、旅行プランを読み込めません。少し時間をおいてお試しください。',
        })
      }
    }

    return new TravelPlanFindUseCaseError({
      cause: error,
      code: TravelPlanFindUseCaseErrorCode.Unexpected,
      message: 'Unexpected failure while getting a travel plan.',
      traceId: Errors.extractTraceId(error),
      userMessage: '旅行プランの読み込みに失敗しました。',
    })
  }
}
