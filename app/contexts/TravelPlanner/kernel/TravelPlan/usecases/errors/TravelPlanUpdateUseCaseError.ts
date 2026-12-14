import {
  TravelPlanRepositoryError,
  TravelPlanRepositoryErrorCode,
} from '~/contexts/TravelPlanner/kernel/TravelPlan/infrastructure/errors/TravelPlanRepositoryError'
import { TravelPlanUseCaseErrorDefinitions } from '~/contexts/TravelPlanner/kernel/TravelPlan/usecases/errors/TravelPlanUseCaseErrorDefinitions'
import { UseCaseError } from '~/framework/error/UseCaseError'
import type { UseCaseErrorOptions } from '~/framework/error/UseCaseErrorOptions'
import { Errors } from '~/support/Error/Errors'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'

/**
 * 共通定義から選ぶ、基本情報と訪問予定の保存が公開する browser-safe な Application failure category。
 */
export const TravelPlanUpdateUseCaseErrorCode = {
  Conflict:           TravelPlanUseCaseErrorDefinitions.Conflict.code,
  InvalidInformation: TravelPlanUseCaseErrorDefinitions.InvalidInformation.code,
  InvalidTitle:       TravelPlanUseCaseErrorDefinitions.InvalidTitle.code,
  NotFound:           TravelPlanUseCaseErrorDefinitions.NotFound.code,
  PlaceNotFound:      TravelPlanUseCaseErrorDefinitions.PlaceNotFound.code,
  Unavailable:        TravelPlanUseCaseErrorDefinitions.SaveUnavailable.code,
  Unexpected:         TravelPlanUseCaseErrorDefinitions.UpdateUnexpected.code,
} as const

/**
 * 基本情報と訪問予定の保存の failure category の literal union。
 */
export type TravelPlanUpdateUseCaseErrorCode =
    typeof TravelPlanUpdateUseCaseErrorCode[
        keyof typeof TravelPlanUpdateUseCaseErrorCode
        ]

/**
 * 基本情報と訪問予定の保存固有の Application Error。元の cause chain を保持し、UI 用の安全な文言を与える。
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

    if (error instanceof TravelPlanInvariantError && error.code === TravelPlanInvariantErrorCode.DuplicateVisit) {
      return new TravelPlanUpdateUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.DuplicateVisitInput,
        cause: error,
        traceId,
      })
    }
    if (
        error instanceof TravelPlanInvariantError
        && (error.code === TravelPlanInvariantErrorCode.InvalidDestinationRegions
            || error.code === TravelPlanInvariantErrorCode.InvalidVisitPlace)
    ) {
      return new TravelPlanUpdateUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.InvalidInformation,
        cause: error,
        traceId,
      })
    }
    if (error instanceof TravelPlanRepositoryError && error.code === TravelPlanRepositoryErrorCode.PlaceNotFound) {
      return new TravelPlanUpdateUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.PlaceNotFound,
        cause: error,
        traceId,
      })
    }

    if (error instanceof TravelPlanInvariantError && error.code === TravelPlanInvariantErrorCode.InvalidTitleLength) {
      return new TravelPlanUpdateUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.InvalidTitle,
        cause: error,
        traceId,
      })
    }

    if (error instanceof TypeError) {
      return new TravelPlanUpdateUseCaseError({
        ...TravelPlanUseCaseErrorDefinitions.IncompleteInformation,
        cause: error,
        traceId,
      })
    }

    if (error instanceof TravelPlanRepositoryError) {
      if (error.code === TravelPlanRepositoryErrorCode.InvalidRequest) {
        return new TravelPlanUpdateUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.InvalidInformation,
          cause: error,
          traceId,
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.NotFound) {
        return new TravelPlanUpdateUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.NotFound,
          cause: error,
          traceId,
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Conflict) {
        return new TravelPlanUpdateUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.Conflict,
          cause: error,
          traceId,
        })
      }

      if (error.code === TravelPlanRepositoryErrorCode.Unavailable) {
        return new TravelPlanUpdateUseCaseError({
          ...TravelPlanUseCaseErrorDefinitions.SaveUnavailable,
          cause: error,
          traceId,
        })
      }
    }

    return new TravelPlanUpdateUseCaseError({
      ...TravelPlanUseCaseErrorDefinitions.UpdateUnexpected,
      cause: error,
      traceId,
    })
  }
}
