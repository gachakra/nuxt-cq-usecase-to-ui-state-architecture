import { UseCaseError } from '~/contexts/Shared/usecases/errors/UseCaseError'
import type { UseCaseErrorOptions } from '~/contexts/Shared/usecases/errors/UseCaseErrorOptions'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanRepositoryErrorCode } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryErrorCode'
import { TravelPlanGetUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanGetUseCaseErrorCode'
import { TraceId } from '~/support/Error/TraceId'

/**
 * Application-level failure produced by TravelPlanGetUseCase.
 *
 * This class owns the semantic conversion from repository failures so neither
 * infrastructure details nor a global error mapper leak into the UI layer.
 */
export class TravelPlanGetUseCaseError extends UseCaseError<TravelPlanGetUseCaseErrorCode> {
  private constructor(options: UseCaseErrorOptions<TravelPlanGetUseCaseErrorCode>) {
    super(options)
  }

  /**
   * Converts an unknown lower-level failure into the appropriate query
   * application meaning while preserving its cause and trace identifier.
   */
  public static from(error: unknown): TravelPlanGetUseCaseError {
    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanGetUseCaseError({
          cause: error,
          code: TravelPlanGetUseCaseErrorCode.NotFound,
          message: 'The requested travel plan does not exist.',
          traceId: error.traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.InvalidResponse) {
        return new TravelPlanGetUseCaseError({
          cause: error,
          code: TravelPlanGetUseCaseErrorCode.InvalidData,
          message: 'The travel plan data could not be read safely.',
          traceId: error.traceId,
          userMessage: '旅行プランのデータを正しく読み込めませんでした。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanGetUseCaseError({
          cause: error,
          code: TravelPlanGetUseCaseErrorCode.Unavailable,
          message: 'The travel plan service is unavailable.',
          traceId: error.traceId,
          userMessage: '現在、旅行プランを読み込めません。少し時間をおいてお試しください。',
        })
      }
    }

    return new TravelPlanGetUseCaseError({
      cause: error,
      code: TravelPlanGetUseCaseErrorCode.Unexpected,
      message: 'Unexpected failure while getting a travel plan.',
      traceId: TraceId.extract(error),
      userMessage: '旅行プランの読み込みに失敗しました。',
    })
  }
}
