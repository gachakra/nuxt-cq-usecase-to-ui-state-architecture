import { UseCaseError, type UseCaseErrorOptions } from '~/contexts/Shared/errors/use-case-error'
import { TravelPlanRepositoryError, extractTraceId } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/travel-plan-repository-error'

type GetTravelPlanErrorCode =
  | 'TRAVEL_PLAN_NOT_FOUND'
  | 'INVALID_TRAVEL_PLAN_DATA'
  | 'TRAVEL_PLAN_UNAVAILABLE'
  | 'UNEXPECTED'

export class GetTravelPlanQueryUseCaseError extends UseCaseError<GetTravelPlanErrorCode> {
  private constructor(options: UseCaseErrorOptions<GetTravelPlanErrorCode>) {
    super(options)
  }

  static from(error: unknown): GetTravelPlanQueryUseCaseError {
    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === 'TRAVEL_PLAN_NOT_FOUND') {
        return new GetTravelPlanQueryUseCaseError({
          cause: error,
          code: 'TRAVEL_PLAN_NOT_FOUND',
          message: 'The requested travel plan does not exist.',
          traceId: error.traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === 'INVALID_TRAVEL_PLAN_RESPONSE') {
        return new GetTravelPlanQueryUseCaseError({
          cause: error,
          code: 'INVALID_TRAVEL_PLAN_DATA',
          message: 'The travel plan data could not be read safely.',
          traceId: error.traceId,
          userMessage: '旅行プランのデータを正しく読み込めませんでした。',
        })
      }

      if (error.code === 'TRAVEL_PLAN_UNAVAILABLE') {
        return new GetTravelPlanQueryUseCaseError({
          cause: error,
          code: 'TRAVEL_PLAN_UNAVAILABLE',
          message: 'The travel plan service is unavailable.',
          traceId: error.traceId,
          userMessage: '現在、旅行プランを読み込めません。少し時間をおいてお試しください。',
        })
      }
    }

    return new GetTravelPlanQueryUseCaseError({
      cause: error,
      code: 'UNEXPECTED',
      message: 'Unexpected failure while getting a travel plan.',
      traceId: extractTraceId(error),
      userMessage: '旅行プランの読み込みに失敗しました。',
    })
  }
}
