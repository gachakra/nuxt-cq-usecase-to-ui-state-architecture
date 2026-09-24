import { UseCaseError } from '~/contexts/Shared/usecases/errors/UseCaseError'
import type { UseCaseErrorOptions } from '~/contexts/Shared/usecases/errors/UseCaseErrorOptions'
import { InvalidTravelPlanTitleError } from '~/contexts/Travel/kernel/TravelPlan/domain/errors/InvalidTravelPlanTitleError'
import { TravelPlanRepositoryError } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanRepositoryErrorCode } from '~/contexts/Travel/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryErrorCode'
import { TravelPlanRenameUseCaseErrorCode } from '~/contexts/Travel/kernel/TravelPlan/usecases/errors/TravelPlanRenameUseCaseErrorCode'
import { TraceId } from '~/support/Error/TraceId'

/**
 * Application-level failure produced by TravelPlanRenameUseCase.
 *
 * A transport 404 or 409 is translated into the meaning of the rename
 * operation rather than exposed as a protocol-level error.
 */
export class TravelPlanRenameUseCaseError extends UseCaseError<TravelPlanRenameUseCaseErrorCode> {
  private constructor(options: UseCaseErrorOptions<TravelPlanRenameUseCaseErrorCode>) {
    super(options)
  }

  /**
   * Converts validation or repository failures into rename-specific
   * application meanings while retaining the original cause chain.
   */
  public static from(error: unknown): TravelPlanRenameUseCaseError {
    if (error instanceof InvalidTravelPlanTitleError) {
      return new TravelPlanRenameUseCaseError({
        cause: error,
        code: TravelPlanRenameUseCaseErrorCode.InvalidTitle,
        message: 'The requested travel plan title is invalid.',
        userMessage: 'プラン名は1〜80文字で入力してください。',
      })
    }

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanRenameUseCaseError({
          cause: error,
          code: TravelPlanRenameUseCaseErrorCode.NotFound,
          message: 'The travel plan to rename no longer exists.',
          traceId: error.traceId,
          userMessage: '対象の旅行プランが見つかりません。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Conflict) {
        return new TravelPlanRenameUseCaseError({
          cause: error,
          code: TravelPlanRenameUseCaseErrorCode.Conflict,
          message: 'The travel plan was changed by another operation.',
          traceId: error.traceId,
          userMessage: '他の操作によってプランが更新されています。最新の状態を読み直してください。',
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanRenameUseCaseError({
          cause: error,
          code: TravelPlanRenameUseCaseErrorCode.Unavailable,
          message: 'The travel plan service is unavailable.',
          traceId: error.traceId,
          userMessage: '現在、プランを保存できません。少し時間をおいてお試しください。',
        })
      }
    }

    return new TravelPlanRenameUseCaseError({
      cause: error,
      code: TravelPlanRenameUseCaseErrorCode.Unexpected,
      message: 'Unexpected failure while renaming a travel plan.',
      traceId: TraceId.extract(error),
      userMessage: 'プラン名の保存に失敗しました。',
    })
  }
}
