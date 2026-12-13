import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanUseCaseErrorDefinitions } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUseCaseErrorDefinitions'
import { Errors } from '~/support/Error/Errors'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'

/**
 * 共通定義から選ぶ、TravelPlanRenameUseCase が公開する Application failure category。
 */
export const TravelPlanRenameUseCaseErrorCode = {

  Conflict:     TravelPlanUseCaseErrorDefinitions.Conflict.code,
  InvalidTitle: TravelPlanUseCaseErrorDefinitions.InvalidTitle.code,
  NotFound:     TravelPlanUseCaseErrorDefinitions.NotFound.code,
  Unavailable:  TravelPlanUseCaseErrorDefinitions.SaveUnavailable.code,
  Unexpected:   TravelPlanUseCaseErrorDefinitions.RenameUnexpected.code,
} as const

/**
 * TravelPlanRenameUseCaseErrorCode が取り得る値。
 */
export type TravelPlanRenameUseCaseErrorCode =
    typeof TravelPlanRenameUseCaseErrorCode[
        keyof typeof TravelPlanRenameUseCaseErrorCode
        ]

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

    const traceId = Errors.extractTraceId(error)

    if (error instanceof TravelPlanInvariantError && error.code === TravelPlanInvariantErrorCode.InvalidTitleLength) {
      return new TravelPlanRenameUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.InvalidTitle,
        cause: error,
        traceId,
      })
    }

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanRenameUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.NotFound,
          cause: error,
          traceId,
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Conflict) {
        return new TravelPlanRenameUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.Conflict,
          cause: error,
          traceId,
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanRenameUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.SaveUnavailable,
          cause: error,
          traceId,
        })
      }
    }

    return new TravelPlanRenameUseCaseError({
      ...TravelPlanUseCaseErrorDefinitions.RenameUnexpected,
      cause: error,
      traceId,
    })
  }
}
