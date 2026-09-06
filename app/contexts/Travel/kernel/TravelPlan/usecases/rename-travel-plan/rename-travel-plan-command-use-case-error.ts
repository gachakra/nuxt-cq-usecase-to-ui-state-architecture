import { UseCaseError, type UseCaseErrorOptions } from '~/contexts/Shared/errors/use-case-error'
import { InvalidTravelPlanTitleError } from '~/contexts/Travel/kernel/TravelPlan/domain/constraints/travel-plan-title'
import { TravelPlanRepositoryError, extractTraceId } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/travel-plan-repository-error'

type RenameTravelPlanErrorCode =
  | 'INVALID_TITLE'
  | 'TRAVEL_PLAN_NOT_FOUND'
  | 'CONFLICT'
  | 'TRAVEL_PLAN_UNAVAILABLE'
  | 'UNEXPECTED'

export class RenameTravelPlanCommandUseCaseError extends UseCaseError<RenameTravelPlanErrorCode> {
  private constructor(options: UseCaseErrorOptions<RenameTravelPlanErrorCode>) {
    super(options)
  }

  static from(error: unknown): RenameTravelPlanCommandUseCaseError {
    if (error instanceof InvalidTravelPlanTitleError) {
      return new RenameTravelPlanCommandUseCaseError({
        cause: error,
        code: 'INVALID_TITLE',
        message: 'The requested travel plan title is invalid.',
        userMessage: 'プラン名は1〜80文字で入力してください。',
      })
    }

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === 'TRAVEL_PLAN_NOT_FOUND') {
        return new RenameTravelPlanCommandUseCaseError({
          cause: error,
          code: 'TRAVEL_PLAN_NOT_FOUND',
          message: 'The travel plan to rename no longer exists.',
          traceId: error.traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === 'TRAVEL_PLAN_CONFLICT') {
        return new RenameTravelPlanCommandUseCaseError({
          cause: error,
          code: 'CONFLICT',
          message: 'The travel plan was changed by another operation.',
          traceId: error.traceId,
          userMessage: '他の操作によってプランが更新されています。最新の状態を読み直してください。',
        })
      }

      if (error.code === 'TRAVEL_PLAN_UNAVAILABLE') {
        return new RenameTravelPlanCommandUseCaseError({
          cause: error,
          code: 'TRAVEL_PLAN_UNAVAILABLE',
          message: 'The travel plan service is unavailable.',
          traceId: error.traceId,
          userMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
        })
      }
    }

    return new RenameTravelPlanCommandUseCaseError({
      cause: error,
      code: 'UNEXPECTED',
      message: 'Unexpected failure while renaming a travel plan.',
      traceId: extractTraceId(error),
      userMessage: 'プラン名の保存に失敗しました。',
    })
  }
}
