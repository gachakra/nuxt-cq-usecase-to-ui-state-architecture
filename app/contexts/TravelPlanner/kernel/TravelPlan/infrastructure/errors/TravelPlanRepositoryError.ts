import { RepositoryError } from '~/framework/error/RepositoryError'
import { HttpStatus } from '~/support/Http/HttpStatus'
import { ApiRequestSchemaContractError } from '~/support/Http/errors/ApiRequestSchemaContractError'
import { ApiResponseSchemaContractError } from '~/support/Http/errors/ApiResponseSchemaContractError'
import { ApiResponseMappingError } from '~/support/Http/errors/ApiResponseMappingError'
import { HttpApiError } from '~/support/Http/errors/HttpApiError'
import { Objects } from '~/support/Object/Objects'
import { DomainInvariantError } from '~/contexts/TravelPlanner/shared/errors/DomainInvariantError'
import { TravelPlanInvariantError, TravelPlanInvariantErrorCode } from '~/contexts/TravelPlanner/kernel/TravelPlan/domain/errors/TravelPlanInvariantError'

/**
 * TravelPlanRepository adapter が通知する infrastructure failure category。
 */
export const TravelPlanRepositoryErrorCode = {
  Conflict:        'TRAVEL_PLAN_CONFLICT',
  InvalidRequest:  'INVALID_TRAVEL_PLAN_REQUEST',
  InvalidResponse: 'INVALID_TRAVEL_PLAN_RESPONSE',
  NotFound:        'TRAVEL_PLAN_NOT_FOUND',
  PlaceNotFound:   'TRAVEL_PLAN_PLACE_NOT_FOUND',
  Unavailable:     'TRAVEL_PLAN_UNAVAILABLE',
  Unexpected:      'TRAVEL_PLAN_REPOSITORY_UNEXPECTED',
} as const

/**
 * TravelPlanRepositoryErrorCode が取り得る値。
 */
export type TravelPlanRepositoryErrorCode =
    typeof TravelPlanRepositoryErrorCode[
        keyof typeof TravelPlanRepositoryErrorCode
        ]

/**
 * TravelPlanRepository adapter の failure。HTTP / Schema の詳細をここで閉じ込め、
 * Concrete UseCase が Repository vocabulary に Application meaning を与える。
 */
export class TravelPlanRepositoryError extends RepositoryError<TravelPlanRepositoryErrorCode> {

  protected constructor(
      code: TravelPlanRepositoryErrorCode,
      message: string,
      cause: unknown,
  ) {
    super(
        code,
        message,
        cause
    )
  }

  /**
   * technical ApiError を TravelPlan Repository の意味へ変換する。
   *
   * 既に変換済みなら同じ instance を返す。その他は全て original failure を cause に
   * 保持し、HttpApiError の status と schema violation の方向を区別する。
   */
  public static from(error: unknown): TravelPlanRepositoryError {
    if (error instanceof TravelPlanRepositoryError) {
      return error
    }

    // Mapping 段階と既知の Domain invariant を識別する。未知の native Error や
    // nested cause を不正な応答と決めつけない。
    if (error instanceof ApiResponseMappingError) {
      const cause = error.cause
      if (cause instanceof TravelPlanInvariantError
          && (cause.code === TravelPlanInvariantErrorCode.InvalidTitleLength
              || cause.code === TravelPlanInvariantErrorCode.InvalidDestinationRegions
              || cause.code === TravelPlanInvariantErrorCode.InvalidVisitPlace
              || cause.code === TravelPlanInvariantErrorCode.VisitParentMismatch
              || cause.code === TravelPlanInvariantErrorCode.DuplicateVisit
              || cause.code === TravelPlanInvariantErrorCode.DuplicateVisitId
              || cause.code === TravelPlanInvariantErrorCode.VisitPlaceMismatch)) {
        return new TravelPlanRepositoryError(
            TravelPlanRepositoryErrorCode.InvalidResponse,
            'The travel plan response could not be reconstructed.',
            error,
        )
      }
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.Unexpected,
          'Unexpected failure in travel plan response mapping.',
          error,
      )
    }

    // Mapping wrapper 以外の既存 failure 分類はこの変更では維持する。
    // Response から Domain を復元できない failure は、入力由来の invariant 違反と区別する。
    // Domain Error を素通しすると、UseCase が不正な応答までユーザー入力の不備と解釈してしまう。
    if (error instanceof ApiResponseSchemaContractError
        || error instanceof RangeError
        || error instanceof DomainInvariantError) {
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.InvalidResponse,
          'The travel plan response did not match the transport contract.',
          error,
      )
    }

    if (error instanceof HttpApiError && error.status === HttpStatus.NotFound) {
      const response = Objects.isRecord(error.cause) ? error.cause.data : undefined
      const data = Objects.isRecord(response) ? response.data : undefined
      if (Objects.isRecord(data) && data.code === 'TRAVEL_PLAN_PLACE_NOT_FOUND') {
        return new TravelPlanRepositoryError(
            TravelPlanRepositoryErrorCode.PlaceNotFound,
            'A selected place was not found.',
            error,
        )
      }
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.NotFound,
          'The requested travel plan was not found.',
          error,
      )
    }

    if (error instanceof HttpApiError && error.status === HttpStatus.Conflict) {
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.Conflict,
          'The travel plan was changed by another operation.',
          error,
      )
    }

    if (error instanceof HttpApiError
        && error.status !== undefined
        && error.status >= 500) {
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.Unavailable,
          'The travel plan service is unavailable.',
          error,
      )
    }

    if (error instanceof ApiRequestSchemaContractError) {
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.InvalidRequest,
          'The travel plan request did not match the transport contract.',
          error,
      )
    }

    if (error instanceof HttpApiError && error.status === HttpStatus.UnprocessableEntity) {
      return new TravelPlanRepositoryError(
          TravelPlanRepositoryErrorCode.InvalidRequest,
          'The travel plan service rejected the requested information.',
          error,
      )
    }

    return new TravelPlanRepositoryError(
        TravelPlanRepositoryErrorCode.Unexpected,
        'Unexpected failure in the travel plan repository.',
        error,
    )
  }
}
